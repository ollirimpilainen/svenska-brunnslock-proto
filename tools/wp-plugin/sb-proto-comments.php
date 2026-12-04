<?php
/**
 * Plugin Name: Svenska Brunnslock proto comments
 * Description: Sailo Svenska Brunnslockin prototyypin kommenteille (proto/comments.js). Proto pyorii muualla (GitHub Pages), tama vain ottaa kommentit vastaan ja palauttaa ne. Ohje: proto/docs/kommentit-wp.md.
 * Version: 1.3
 * Author: Genero
 * Requires PHP: 7.4
 * Pohja: Finmatecin finmatec-proto-comments.php 1.2 (sama REST-sopimus, oma etuliite ja reitti).
 *
 * 1.3 (4.12.2026): Kinstan Vulnerability protection (Patchstack) haki jokaisessa pyynnossa
 * saantoja osoitteesta api.patchstack.com, joka ei vastannut: jokainen pyynto odotti 20 s. Haulle
 * 3 s aikaraja, ja epaonnistumisen jalkeen haku ohitetaan tunnin ajan. Kun palvelu toimii, mikaan ei muutu.
 *
 * 1.2 (4.12.2026): hallinta yhtenaistetty Finmatecin kanssa (valikko "Proton kommentit", samat
 * sarakkeet ja tekstin pituus). Asennus samalla kaavalla: oma tyhja WP-sivusto Kinstassa vain tata varten.
 *
 * 1.1 (4.12.2026, testattu oikeaa WordPressia vasten):
 * - Kommentin data tallentuu metaan (sbc_data), ei post_contentiin. WordPressin kses-suodatin
 *   muutti post_contentissa & -> &amp; ja poisti kaiken < -merkin jalkeen.
 * - Teksteja ei enaa ajeta sanitize_text_fieldin lapi (se poisti < ja %20-tyyppiset kohdat).
 *   Proto nayttaa tekstin aina textContentina ja hallinta esc_html:lla, joten raakateksti on turvallinen.
 * - Haku sivuavaimella metasta, ei otsikosta: sivuavaimet, joissa on &, eivat enaa katoa.
 * - GET-vastaukseen no-store, ettei valimuisti nayta vanhoja kommentteja.
 * - Vauhtirajoitin saadettavissa (SBC_RATE_LIMIT), oletus 300 kirjoitusta tunnissa per IP.
 * - CORS-otsakkeet vain taman lisaosan reitille, muu WP:n REST ennallaan.
 */

if (!defined('ABSPATH')) exit;

/* Sallitut osoitteet, joista proto saa lahettaa. Ylikirjoita wp-config.php:ssa: define('SBC_ORIGINS', '...'); */
if (!defined('SBC_ORIGINS')) define('SBC_ORIGINS', 'https://ollirimpilainen.github.io,http://localhost:4377');
/* Kirjoituksia tunnissa per IP. Yhteinen toimiston IP jakaa saman kiintion. */
if (!defined('SBC_RATE_LIMIT')) define('SBC_RATE_LIMIT', 300);
/* Valinnainen jaettu tunnus: define('SBC_TOKEN', 'jokin-pitka-merkkijono'); wp-config.php:ssa. */

/* Kinstan Vulnerability protection (Patchstack, mu-plugin, ei kytkettavissa pois) hakee saantoja
 * WordPressin kaynnistyksessa. 4.12.2026 api.patchstack.com vastasi vasta 20 s jalkeen virheella 504,
 * joten jokainen kommenttipyynto kesti 20 s. Tama ei ohita suojausta: haulla on lyhyt aikaraja, ja
 * kun haku on epaonnistunut, sita ei yriteta uudelleen tunnin aikana. Kun palvelu toimii, mikaan ei muutu. */
if (!defined('SBC_PATCHSTACK_TIMEOUT')) define('SBC_PATCHSTACK_TIMEOUT', 3);
if (!defined('SBC_PATCHSTACK_BACKOFF')) define('SBC_PATCHSTACK_BACKOFF', HOUR_IN_SECONDS);
function sbc_is_patchstack($url) {
    $host = strtolower((string) parse_url((string) $url, PHP_URL_HOST));
    return $host === 'patchstack.com' || substr($host, -15) === '.patchstack.com';
}
add_filter('http_request_args', function ($args, $url) {
    if (sbc_is_patchstack($url)) $args['timeout'] = min((float) (isset($args['timeout']) ? $args['timeout'] : 5), (float) SBC_PATCHSTACK_TIMEOUT);
    return $args;
}, 10, 2);
add_filter('pre_http_request', function ($pre, $args, $url) {
    if ($pre !== false || !sbc_is_patchstack($url) || !get_transient('sbc_patchstack_down')) return $pre;
    return new WP_Error('sbc_patchstack_down', 'api.patchstack.com did not respond recently, retrying later.');
}, 1, 3);
add_action('http_api_debug', function ($response, $context, $class, $args, $url) {
    if (!sbc_is_patchstack($url)) return;
    $code = is_wp_error($response) ? 0 : (int) wp_remote_retrieve_response_code($response);
    if ($code === 0 || $code >= 500) set_transient('sbc_patchstack_down', 1, (int) SBC_PATCHSTACK_BACKOFF);
}, 10, 5);

add_action('init', function () {
    register_post_type('sbc_comment', array(
        'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'show_in_rest' => false,
        /* Sama valikkonimi ja sarakkeet kuin Finmatecin finmatec-proto-sivustolla. */
        'label' => 'Proton kommentit',
        'labels' => array('name' => 'Proton kommentit', 'singular_name' => 'Kommentti', 'all_items' => 'Proton kommentit'),
        'supports' => array('title'),
        'capability_type' => 'post', 'map_meta_cap' => true,
        /* Kommentit tulevat vain protosta: hallinnasta ei voi luoda tyhjia. */
        'capabilities' => array('create_posts' => 'do_not_allow'),
        'menu_icon' => 'dashicons-admin-comments',
    ));
});

function sbc_origin_ok() {
    $o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    $list = array_filter(array_map('trim', explode(',', SBC_ORIGINS)));
    return in_array($o, $list, true) ? $o : '';
}

function sbc_is_own_route($request) {
    return $request instanceof WP_REST_Request && strpos($request->get_route(), '/sbc/v1') === 0;
}

function sbc_json($data, $status = 200) {
    $res = new WP_REST_Response($data, $status);
    $res->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    return $res;
}

function sbc_token_ok($body) {
    if (!defined('SBC_TOKEN') || SBC_TOKEN === '') return true;
    return isset($body['token']) && hash_equals((string) SBC_TOKEN, (string) $body['token']);
}

/* Kevyt vauhtirajoitin: SBC_RATE_LIMIT kirjoitusta tunnissa per IP (kiintea tunnin ikkuna). */
function sbc_rate_ok() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
    $k = 'sbc_rate_' . md5($ip . '|' . floor(time() / HOUR_IN_SECONDS));
    $n = (int) get_transient($k);
    if ($n >= (int) SBC_RATE_LIMIT) return false;
    set_transient($k, $n + 1, HOUR_IN_SECONDS);
    return true;
}

/* Raakateksti: kelvollinen UTF-8, ei ohjausmerkkeja (rivinvaihto ja sarkain sallittu), pituusraja.
   Ei HTML-suodatusta: proto nayttaa tekstin textContentina ja hallinta esc_html:lla. */
function sbc_clean_text($s, $max = 4000, $multiline = true) {
    $s = wp_check_invalid_utf8((string) $s, true);
    $s = str_replace(array("\r\n", "\r"), "\n", $s);
    $s = preg_replace($multiline ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u' : '/[\x00-\x1F\x7F]/u', '', $s);
    return mb_substr(trim($s), 0, $max);
}
function sbc_clean_line($s, $max) { return sbc_clean_text($s, $max, false); }
function sbc_clean_name($s) { return sbc_clean_line($s, 80); }
function sbc_clean_id($s) { return substr(preg_replace('/[^a-z0-9]/i', '', (string) $s), 0, 40); }
/* Pinnin ankkuri sisaltoelementtiin: tagi, tekstiavain ja monesko samanlainen. */
function sbc_clean_el($el) {
    if (!is_array($el) || empty($el['t']) || !isset($el['k'])) return null;
    return array(
        't' => sbc_clean_line($el['t'], 20),
        'k' => sbc_clean_line($el['k'], 80),
        'i' => max(0, (int) (isset($el['i']) ? $el['i'] : 0)),
    );
}
function sbc_num($v) { return is_numeric($v) ? (float) $v : null; }

function sbc_meta_query($project, $page, $id = null) {
    $q = array(
        array('key' => 'sbc_project', 'value' => $project),
        array('key' => 'sbc_page', 'value' => $page),
    );
    if ($id !== null) $q[] = array('key' => 'sbc_id', 'value' => $id);
    return $q;
}

function sbc_find($project, $page, $id) {
    $q = new WP_Query(array('post_type' => 'sbc_comment', 'posts_per_page' => 1, 'post_status' => 'any',
        'no_found_rows' => true, 'meta_query' => sbc_meta_query($project, $page, $id)));
    return $q->posts ? $q->posts[0] : null;
}

function sbc_data($post) {
    $raw = get_post_meta($post->ID, 'sbc_data', true);
    if ($raw === '' || $raw === false) $raw = $post->post_content; /* 1.0:n rivit */
    $c = json_decode((string) $raw, true);
    return is_array($c) ? $c : null;
}

function sbc_rows($project, $page) {
    $q = new WP_Query(array('post_type' => 'sbc_comment', 'posts_per_page' => 500, 'post_status' => 'any',
        'orderby' => array('date' => 'ASC', 'ID' => 'ASC'), 'no_found_rows' => true,
        'meta_query' => sbc_meta_query($project, $page)));
    $out = array();
    foreach ($q->posts as $p) {
        $c = sbc_data($p);
        if ($c) $out[] = $c;
    }
    return $out;
}

function sbc_save($project, $page, $c, $post = null) {
    if (!$post) $post = sbc_find($project, $page, $c['id']);
    $title = mb_substr($page . ' | ' . ($c['author'] !== '' ? $c['author'] . ': ' : '') . $c['text'], 0, 120);
    $args = array('post_type' => 'sbc_comment', 'post_status' => 'publish', 'post_title' => wp_slash($title));
    if ($post) { $args['ID'] = $post->ID; $id = wp_update_post($args, true); }
    else { $id = wp_insert_post($args, true); }
    if (!$id || is_wp_error($id)) return null;
    /* update_post_meta poistaa kenoviivat, joten wp_slash ennen tallennusta. */
    update_post_meta($id, 'sbc_data', wp_slash(wp_json_encode($c, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)));
    update_post_meta($id, 'sbc_project', wp_slash($project));
    update_post_meta($id, 'sbc_page', wp_slash($page));
    update_post_meta($id, 'sbc_id', $c['id']);
    return $c;
}

/* Hallintanakyma: luettavat sarakkeet taulukon sijaan. */
add_filter('manage_sbc_comment_posts_columns', function ($cols) {
    return array('cb' => isset($cols['cb']) ? $cols['cb'] : '', 'sbc_page' => 'Sivu', 'sbc_author' => 'Kirjoittaja',
        'sbc_text' => 'Kommentti', 'sbc_replies' => 'Vastauksia', 'sbc_state' => 'Tila', 'sbc_time' => 'Aika');
});

add_action('manage_sbc_comment_posts_custom_column', function ($col, $post_id) {
    $c = sbc_data(get_post($post_id));
    if (!is_array($c)) { echo '-'; return; }
    if ($col === 'sbc_page') { echo esc_html(isset($c['page']) ? $c['page'] : '-'); }
    if ($col === 'sbc_author') { echo esc_html(isset($c['author']) ? $c['author'] : '-'); }
    if ($col === 'sbc_text') {
        echo esc_html(mb_substr(isset($c['text']) ? $c['text'] : '', 0, 160));
        if (!empty($c['replies'])) {
            foreach ($c['replies'] as $r) {
                echo '<div style="margin-top:6px;padding-left:10px;border-left:3px solid #ddd;color:#555">'
                    . esc_html(isset($r['author']) ? $r['author'] : '') . ': '
                    . esc_html(mb_substr(isset($r['text']) ? $r['text'] : '', 0, 160)) . '</div>';
            }
        }
    }
    if ($col === 'sbc_replies') { echo (int) (empty($c['replies']) ? 0 : count($c['replies'])); }
    if ($col === 'sbc_state') { echo empty($c['resolved']) ? 'Auki' : 'Ratkaistu'; }
    if ($col === 'sbc_time') {
        $t = isset($c['created']) ? (int) round($c['created'] / 1000) : 0;
        echo $t ? esc_html(wp_date('j.n.Y H:i', $t)) : '-';
    }
}, 10, 2);

add_filter('manage_edit-sbc_comment_sortable_columns', function ($c) { $c['sbc_time'] = 'date'; return $c; });

add_action('rest_api_init', function () {
    register_rest_route('sbc/v1', '/comments', array(
        array('methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => function ($req) {
            $project = sbc_clean_line($req->get_param('project'), 80);
            $page = sbc_clean_line($req->get_param('page'), 200);
            return sbc_json(array('ok' => true, 'comments' => sbc_rows($project, $page)));
        }),
        array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function ($req) {
            $body = json_decode($req->get_body(), true);
            if (!is_array($body)) return sbc_json(array('ok' => false, 'error' => 'body'), 400);
            if (!sbc_token_ok($body)) return sbc_json(array('ok' => false, 'error' => 'token'), 403);
            if (!sbc_rate_ok()) return sbc_json(array('ok' => false, 'error' => 'rate'), 429);
            $project = sbc_clean_line(isset($body['project']) ? $body['project'] : '', 80);
            $page = sbc_clean_line(isset($body['page']) ? $body['page'] : '', 200);
            $action = isset($body['action']) ? $body['action'] : '';
            if ($project === '') return sbc_json(array('ok' => false, 'error' => 'project'), 400);

            if ($action === 'add') {
                $c = isset($body['comment']) && is_array($body['comment']) ? $body['comment'] : array();
                $id = sbc_clean_id(isset($c['id']) ? $c['id'] : '');
                $row = array(
                    'id' => $id !== '' ? $id : uniqid('c'),
                    'page' => $page,
                    'anchor' => sbc_clean_line(isset($c['anchor']) ? $c['anchor'] : '', 200),
                    'sx' => (float) (isset($c['sx']) ? $c['sx'] : 0),
                    'sy' => (float) (isset($c['sy']) ? $c['sy'] : 0),
                    'mode' => sbc_clean_line(isset($c['mode']) ? $c['mode'] : '', 20),
                    'el' => sbc_clean_el(isset($c['el']) ? $c['el'] : null),
                    'ex' => isset($c['ex']) ? sbc_num($c['ex']) : null,
                    'ey' => isset($c['ey']) ? sbc_num($c['ey']) : null,
                    'author' => sbc_clean_name(isset($c['author']) ? $c['author'] : ''),
                    'text' => sbc_clean_text(isset($c['text']) ? $c['text'] : ''),
                    'created' => (int) (isset($c['created']) && is_numeric($c['created']) ? $c['created'] : time() * 1000),
                    'resolved' => false, 'replies' => array(),
                );
                if ($row['text'] === '') return sbc_json(array('ok' => false, 'error' => 'empty'), 400);
                $existing = sbc_find($project, $page, $row['id']);
                if ($existing) {
                    /* Sama kommentti lahetettiin uudelleen (esim. verkkovirheen jalkeen): palautetaan tallessa oleva. */
                    $old = sbc_data($existing);
                    if ($old) return sbc_json(array('ok' => true, 'comment' => $old));
                }
                $saved = sbc_save($project, $page, $row, $existing);
                if (!$saved) return sbc_json(array('ok' => false, 'error' => 'save'), 500);
                return sbc_json(array('ok' => true, 'comment' => $saved));
            }

            $id = sbc_clean_id(isset($body['id']) ? $body['id'] : '');
            $post = $id !== '' ? sbc_find($project, $page, $id) : null;
            if (!$post) return sbc_json(array('ok' => false, 'error' => 'missing'), 404);
            $row = sbc_data($post);
            if (!is_array($row)) return sbc_json(array('ok' => false, 'error' => 'broken'), 500);
            if (!isset($row['replies']) || !is_array($row['replies'])) $row['replies'] = array();

            if ($action === 'reply') {
                $r = isset($body['reply']) && is_array($body['reply']) ? $body['reply'] : array();
                $text = sbc_clean_text(isset($r['text']) ? $r['text'] : '');
                if ($text === '') return sbc_json(array('ok' => false, 'error' => 'empty'), 400);
                $row['replies'][] = array(
                    'id' => 'r' . time() . wp_rand(100, 999),
                    'author' => sbc_clean_name(isset($r['author']) ? $r['author'] : ''),
                    'text' => $text,
                    'created' => (int) (isset($r['created']) && is_numeric($r['created']) ? $r['created'] : time() * 1000),
                );
            } elseif ($action === 'resolve') {
                $row['resolved'] = !empty($body['resolved']);
            } else {
                return sbc_json(array('ok' => false, 'error' => 'action'), 400);
            }
            $saved = sbc_save($project, $page, $row, $post);
            if (!$saved) return sbc_json(array('ok' => false, 'error' => 'save'), 500);
            return sbc_json(array('ok' => true, 'comment' => $saved));
        }),
    ));
});

/* CORS vain taman lisaosan reitille: sallituille osoitteille, ilman evasteita.
   Muiden reittien kohdalla WordPressin oma kasittely jatkuu ennallaan. */
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    if (!sbc_is_own_route($request)) return $served;
    remove_filter('rest_pre_serve_request', 'rest_send_cors_headers');
    header_remove('Access-Control-Allow-Origin');
    header_remove('Access-Control-Allow-Credentials');
    $o = sbc_origin_ok();
    if ($o) {
        header('Access-Control-Allow-Origin: ' . $o);
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Max-Age: 600');
    }
    header('Vary: Origin', false);
    return $served;
}, 5, 3);
