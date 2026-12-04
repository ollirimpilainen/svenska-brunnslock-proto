<?php
/**
 * Plugin Name: Svenska Brunnslock proto comments
 * Description: Sailo Svenska Brunnslockin prototyypin kommenteille (proto/comments.js). Proto pyorii muualla (GitHub Pages tai Kinsta), tama vain ottaa kommentit vastaan ja palauttaa ne.
 * Version: 1.0
 * Author: Genero
 * Pohja: Finmatecin finmatec-proto-comments.php 1.2 (sama REST-sopimus, oma etuliite ja reitti).
 */

if (!defined('ABSPATH')) exit;

/* Sallitut osoitteet, joista proto saa lahettaa. Lisaa tahan proton osoite. */
if (!defined('SBC_ORIGINS')) define('SBC_ORIGINS', 'https://ollirimpilainen.github.io,http://localhost:4377');
/* Valinnainen jaettu tunnus: define('SBC_TOKEN', 'jokin-pitka-merkkijono'); wp-config.php:ssa. */

add_action('init', function () {
    register_post_type('sbc_comment', array(
        'public' => false, 'show_ui' => true, 'show_in_menu' => true,
        'label' => 'SB-proton kommentit', 'supports' => array('title', 'editor'),
        'capability_type' => 'post', 'menu_icon' => 'dashicons-admin-comments',
    ));
});

function sbc_origin_ok() {
    $o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    $list = array_map('trim', explode(',', SBC_ORIGINS));
    return in_array($o, $list, true) ? $o : '';
}

function sbc_cors($res) {
    $o = sbc_origin_ok();
    if ($o) {
        header('Access-Control-Allow-Origin: ' . $o);
        header('Vary: Origin');
    }
    return $res;
}

function sbc_token_ok($body) {
    if (!defined('SBC_TOKEN')) return true;
    return isset($body['token']) && hash_equals(SBC_TOKEN, (string) $body['token']);
}

/* Kevyt vauhtirajoitin: 60 kirjoitusta tunnissa per IP. */
function sbc_rate_ok() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
    $k = 'sbc_rate_' . md5($ip);
    $n = (int) get_transient($k);
    if ($n >= 60) return false;
    set_transient($k, $n + 1, HOUR_IN_SECONDS);
    return true;
}

function sbc_clean_text($s) { return mb_substr(sanitize_textarea_field((string) $s), 0, 4000); }
/* Pinnin ankkuri sisaltoelementtiin: tagi, tekstiavain ja monesko samanlainen. */
function sbc_clean_el($el) {
    if (!is_array($el) || empty($el['t']) || !isset($el['k'])) return null;
    return array(
        't' => mb_substr(sanitize_text_field($el['t']), 0, 20),
        'k' => mb_substr(sanitize_text_field($el['k']), 0, 80),
        'i' => max(0, (int) (isset($el['i']) ? $el['i'] : 0)),
    );
}
function sbc_clean_name($s) { return mb_substr(sanitize_text_field((string) $s), 0, 80); }

function sbc_find($project, $page, $id) {
    $q = new WP_Query(array('post_type' => 'sbc_comment', 'posts_per_page' => 1, 'post_status' => 'any',
        'title' => $project . '|' . $page . '|' . $id, 'no_found_rows' => true));
    return $q->posts ? $q->posts[0] : null;
}

function sbc_rows($project, $page) {
    $q = new WP_Query(array('post_type' => 'sbc_comment', 'posts_per_page' => 500, 'post_status' => 'any',
        'orderby' => 'date', 'order' => 'ASC', 'no_found_rows' => true,
        's' => '', 'meta_query' => array(
            array('key' => 'sbc_project', 'value' => $project),
            array('key' => 'sbc_page', 'value' => $page),
        )));
    $out = array();
    foreach ($q->posts as $p) {
        $c = json_decode($p->post_content, true);
        if (is_array($c)) $out[] = $c;
    }
    return $out;
}

function sbc_save($project, $page, $c) {
    $post = sbc_find($project, $page, $c['id']);
    $args = array('post_type' => 'sbc_comment', 'post_status' => 'publish',
        'post_title' => $project . '|' . $page . '|' . $c['id'],
        'post_content' => wp_slash(json_encode($c, JSON_UNESCAPED_UNICODE)));
    if ($post) { $args['ID'] = $post->ID; $id = wp_update_post($args); }
    else { $id = wp_insert_post($args); }
    if ($id && !is_wp_error($id)) {
        update_post_meta($id, 'sbc_project', $project);
        update_post_meta($id, 'sbc_page', $page);
    }
    return $c;
}

/* Hallintanakyma: luettavat sarakkeet taulukon sijaan. */
add_filter('manage_sbc_comment_posts_columns', function ($cols) {
    return array('cb' => isset($cols['cb']) ? $cols['cb'] : '', 'sbc_page' => 'Sivu', 'sbc_author' => 'Kirjoittaja',
        'sbc_text' => 'Kommentti', 'sbc_replies' => 'Vastauksia', 'sbc_state' => 'Tila', 'sbc_time' => 'Aika');
});

add_action('manage_sbc_comment_posts_custom_column', function ($col, $post_id) {
    $c = json_decode(get_post_field('post_content', $post_id), true);
    if (!is_array($c)) { echo '-'; return; }
    if ($col === 'sbc_page') { echo esc_html(isset($c['page']) ? $c['page'] : '-'); }
    if ($col === 'sbc_author') { echo esc_html(isset($c['author']) ? $c['author'] : '-'); }
    if ($col === 'sbc_text') {
        echo esc_html(mb_substr(isset($c['text']) ? $c['text'] : '', 0, 160));
        if (!empty($c['replies'])) {
            foreach ($c['replies'] as $r) {
                echo '<div style="margin-top:6px;padding-left:10px;border-left:3px solid #ddd;color:#555">'
                    . esc_html($r['author']) . ': ' . esc_html(mb_substr($r['text'], 0, 160)) . '</div>';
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
            $project = sanitize_text_field($req->get_param('project'));
            $page = sanitize_text_field($req->get_param('page'));
            return sbc_cors(new WP_REST_Response(array('ok' => true, 'comments' => sbc_rows($project, $page))));
        }),
        array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function ($req) {
            $body = json_decode($req->get_body(), true);
            if (!is_array($body)) return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'body'), 400));
            if (!sbc_token_ok($body)) return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'token'), 403));
            if (!sbc_rate_ok()) return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'rate'), 429));
            $project = sanitize_text_field(isset($body['project']) ? $body['project'] : '');
            $page = sanitize_text_field(isset($body['page']) ? $body['page'] : '');
            $action = isset($body['action']) ? $body['action'] : '';

            if ($action === 'add') {
                $c = isset($body['comment']) && is_array($body['comment']) ? $body['comment'] : array();
                $row = array(
                    'id' => preg_replace('/[^a-z0-9]/i', '', (string) (isset($c['id']) ? $c['id'] : uniqid('c'))),
                    'page' => $page,
                    'anchor' => sanitize_text_field(isset($c['anchor']) ? $c['anchor'] : ''),
                    'sx' => (float) (isset($c['sx']) ? $c['sx'] : 0),
                    'sy' => (float) (isset($c['sy']) ? $c['sy'] : 0),
                    'mode' => sanitize_text_field(isset($c['mode']) ? $c['mode'] : ''),
                    'el' => sbc_clean_el(isset($c['el']) ? $c['el'] : null),
                    'ex' => isset($c['ex']) && $c['ex'] !== null ? (float) $c['ex'] : null,
                    'ey' => isset($c['ey']) && $c['ey'] !== null ? (float) $c['ey'] : null,
                    'author' => sbc_clean_name(isset($c['author']) ? $c['author'] : ''),
                    'text' => sbc_clean_text(isset($c['text']) ? $c['text'] : ''),
                    'created' => (int) (isset($c['created']) ? $c['created'] : time() * 1000),
                    'resolved' => false, 'replies' => array(),
                );
                if ($row['text'] === '') return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'empty'), 400));
                return sbc_cors(new WP_REST_Response(array('ok' => true, 'comment' => sbc_save($project, $page, $row))));
            }

            $id = preg_replace('/[^a-z0-9]/i', '', (string) (isset($body['id']) ? $body['id'] : ''));
            $post = $id ? sbc_find($project, $page, $id) : null;
            if (!$post) return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'missing'), 404));
            $row = json_decode($post->post_content, true);
            if (!is_array($row)) return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'broken'), 500));

            if ($action === 'reply') {
                $r = isset($body['reply']) && is_array($body['reply']) ? $body['reply'] : array();
                $text = sbc_clean_text(isset($r['text']) ? $r['text'] : '');
                if ($text === '') return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'empty'), 400));
                $row['replies'][] = array(
                    'id' => 'r' . time() . wp_rand(100, 999),
                    'author' => sbc_clean_name(isset($r['author']) ? $r['author'] : ''),
                    'text' => $text,
                    'created' => (int) (isset($r['created']) ? $r['created'] : time() * 1000),
                );
            } elseif ($action === 'resolve') {
                $row['resolved'] = !empty($body['resolved']);
            } else {
                return sbc_cors(new WP_REST_Response(array('ok' => false, 'error' => 'action'), 400));
            }
            return sbc_cors(new WP_REST_Response(array('ok' => true, 'comment' => sbc_save($project, $page, $row))));
        }),
    ));
});

/* Selaimen esikysely (OPTIONS) kuntoon samoille osoitteille. */
add_action('rest_api_init', function () {
    remove_filter('rest_pre_serve_request', 'rest_send_cors_headers');
    add_filter('rest_pre_serve_request', function ($value) {
        $o = sbc_origin_ok();
        if ($o) {
            header('Access-Control-Allow-Origin: ' . $o);
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type');
            header('Vary: Origin');
        }
        return $value;
    });
}, 15);
