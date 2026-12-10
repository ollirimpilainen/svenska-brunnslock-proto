<?php
namespace SB\Datablad;

/**
 * Admin, in Swedish for SB:
 *   product edit page: Datablad box (edition, missing fields, preview, PDF, make again, hide)
 *   product list: Datablad column and the filter "Saknar fält"
 *   WooCommerce > Datablad: company details, design tokens (draft, preview, publish, reset), make all again
 *   ACF fields: data group, extra rows, the two document uploads (off with SB_DATABLAD_ACF = false)
 */
final class Admin
{
    public static function boot(): void
    {
        add_action('add_meta_boxes_product', [self::class, 'box']);
        add_action('save_post_product', [self::class, 'saveBox'], 10, 1);
        add_action('admin_post_sb_datablad_make', [self::class, 'make']);
        add_filter('manage_edit-product_columns', [self::class, 'column']);
        add_action('manage_product_posts_custom_column', [self::class, 'cell'], 10, 2);
        add_action('restrict_manage_posts', [self::class, 'filter']);
        add_action('pre_get_posts', [self::class, 'applyFilter']);
        add_action('admin_menu', [self::class, 'menu']);
        add_action('admin_post_sb_datablad_tokens', [self::class, 'saveTokens']);
        add_action('admin_post_sb_datablad_company', [self::class, 'saveCompany']);
        add_action('acf/init', [self::class, 'acf']);
        add_action('admin_notices', function () {
            $m = get_transient('sb_datablad_msg_' . get_current_user_id());
            if ($m && (($_GET['page'] ?? '') !== 'sb-datablad')) {
                delete_transient('sb_datablad_msg_' . get_current_user_id());
                echo '<div class="notice notice-info is-dismissible"><p>' . esc_html($m) . '</p></div>';
            }
        });
    }

    private static function e($s): string
    {
        return esc_html((string) $s);
    }

    // ---------- product edit page ----------

    public static function box(): void
    {
        add_meta_box('sb-datablad', 'Datablad', [self::class, 'renderBox'], 'product', 'side', 'default');
    }

    public static function renderBox(\WP_Post $post): void
    {
        $id = $post->ID;
        $ed = (int) get_post_meta($id, '_sb_datablad_edition', true);
        $miss = (array) get_post_meta($id, '_sb_datablad_missing', true);
        $over = (float) get_post_meta($id, '_sb_datablad_over', true);
        $hide = (bool) get_post_meta($id, 'sb_datablad_hide', true);
        $base = trailingslashit(get_permalink($id)) . 'datablad/';
        wp_nonce_field('sb_datablad_box', 'sb_datablad_nonce');

        echo '<p>' . ($ed ? 'Utgåva ' . $ed . ' · ' . self::e(get_post_meta($id, '_sb_datablad_date', true)) : 'Inget datablad ännu.') . '</p>';
        if ($miss) {
            echo '<p style="color:#8a6d00"><strong>Saknar fält:</strong> ' . self::e(implode(', ', $miss)) . '</p>';
        }
        if ($over > 0) {
            echo '<p style="color:#b3261e">Teknisk data är för lång för en sida. Korta eller ta bort övriga rader.</p>';
        }
        if (!Pdf::available()) {
            echo '<p style="color:#b3261e">mPDF saknas. Kör composer install i pluginmappen.</p>';
        }
        echo '<p><a class="button" target="_blank" href="' . esc_url(add_query_arg('html', 1, $base)) . '">Förhandsgranska</a> ';
        if ($ed && !$hide) echo '<a class="button" target="_blank" href="' . esc_url(Plugin::url($id) ?: $base) . '">Öppna PDF</a>';
        echo '</p><p><a href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=sb_datablad_make&id=' . $id), 'sb_datablad_make_' . $id)) . '">Skapa om nu</a></p>';
        echo '<p class="description">Förhandsgranskningen visar sparade värden. Spara produkten först. PDF:en skapas i bakgrunden efter att du sparat.</p>';
        echo '<p><label><input type="checkbox" name="sb_datablad_hide" value="1"' . checked($hide, true, false) . '> Dölj datablad för den här produkten</label></p>';
    }

    public static function saveBox(int $id): void
    {
        if (!isset($_POST['sb_datablad_nonce']) || !wp_verify_nonce($_POST['sb_datablad_nonce'], 'sb_datablad_box')) return;
        if (!current_user_can('edit_post', $id) || (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE)) return;
        if (!empty($_POST['sb_datablad_hide'])) update_post_meta($id, 'sb_datablad_hide', 1);
        else delete_post_meta($id, 'sb_datablad_hide');
    }

    public static function make(): void
    {
        $id = (int) ($_GET['id'] ?? 0);
        check_admin_referer('sb_datablad_make_' . $id);
        if (!current_user_can('edit_post', $id)) wp_die('Ingen behörighet.');
        $res = Plugin::generate($id, true);
        $msg = isset($res['error']) ? 'Datablad: ' . $res['error'] : 'Datablad skapat.';
        set_transient('sb_datablad_msg_' . get_current_user_id(), $msg, 60);
        wp_safe_redirect(get_edit_post_link($id, 'raw'));
        exit;
    }

    // ---------- product list ----------

    public static function column(array $cols): array
    {
        $cols['sb_datablad'] = 'Datablad';
        return $cols;
    }

    public static function cell(string $col, int $id): void
    {
        if ($col !== 'sb_datablad') return;
        if (get_post_meta($id, 'sb_datablad_hide', true)) { echo 'Dold'; return; }
        $n = (int) get_post_meta($id, '_sb_datablad_missing_count', true);
        $ed = (int) get_post_meta($id, '_sb_datablad_edition', true);
        echo $n ? '<span style="color:#8a6d00">Saknar ' . $n . '</span>' : ($ed ? 'Utgåva ' . $ed : 'Inget ännu');
    }

    public static function filter(string $type): void
    {
        if ($type !== 'product') return;
        $v = $_GET['sb_datablad'] ?? '';
        echo '<select name="sb_datablad"><option value="">Datablad: alla</option>'
            . '<option value="missing"' . selected($v, 'missing', false) . '>Saknar fält</option>'
            . '<option value="over"' . selected($v, 'over', false) . '>För långt för en sida</option></select>';
        $g = $_GET['sb_data_group'] ?? '';
        echo '<select name="sb_data_group"><option value="">Produktgrupp: alla</option>';
        foreach (require Plugin::$dir . '/config/families.php' as $k => $f) {
            if ($k === 'artikel') continue;
            echo '<option value="' . esc_attr($k) . '"' . selected($g, $k, false) . '>' . self::e($f['label']) . '</option>';
        }
        echo '</select>';
    }

    public static function applyFilter(\WP_Query $q): void
    {
        if (!is_admin() || !$q->is_main_query() || $q->get('post_type') !== 'product') return;
        $mq = (array) $q->get('meta_query');
        $v = $_GET['sb_datablad'] ?? '';
        if ($v === 'missing') $mq[] = ['key' => '_sb_datablad_missing_count', 'value' => 0, 'compare' => '>', 'type' => 'NUMERIC'];
        if ($v === 'over') $mq[] = ['key' => '_sb_datablad_over', 'value' => 0, 'compare' => '>', 'type' => 'DECIMAL'];
        if (!empty($_GET['sb_data_group'])) $mq[] = ['key' => 'sb_data_group', 'value' => sanitize_key($_GET['sb_data_group'])];
        if (count($mq) > 0) $q->set('meta_query', $mq);
    }

    // ---------- settings page ----------

    public static function menu(): void
    {
        add_submenu_page('woocommerce', 'Datablad', 'Datablad', 'manage_woocommerce', 'sb-datablad', [self::class, 'page']);
    }

    public static function page(): void
    {
        $c = Plugin::company();
        $live = (string) get_option(Plugin::OPT_TOKENS, '');
        $draft = (string) get_option(Plugin::OPT_TOKENS_DRAFT, '');
        $test = (int) get_option('sb_datablad_test_product', 0);
        $msg = get_transient('sb_datablad_msg_' . get_current_user_id());
        delete_transient('sb_datablad_msg_' . get_current_user_id());

        echo '<div class="wrap"><h1>Datablad</h1>';
        if ($msg) echo '<div class="notice notice-info"><p>' . self::e($msg) . '</p></div>';

        echo '<h2>Företagsuppgifter</h2><p>Visas längst ner på varje datablad.</p><form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('sb_datablad_company');
        echo '<input type="hidden" name="action" value="sb_datablad_company"><table class="form-table">';
        foreach (['name' => 'Företag', 'address' => 'Adress', 'phone' => 'Telefon', 'web' => 'Webbplats', 'legal' => 'Förbehåll'] as $k => $l) {
            echo '<tr><th>' . self::e($l) . '</th><td>' . ($k === 'legal'
                ? '<textarea name="c[' . $k . ']" rows="3" class="large-text">' . esc_textarea($c[$k]) . '</textarea>'
                : '<input name="c[' . $k . ']" class="regular-text" value="' . esc_attr($c[$k]) . '">') . '</td></tr>';
        }
        echo '</table><p><button class="button button-primary">Spara</button> <span class="description">Alla datablad skapas om i bakgrunden. Utgåvan ändras inte.</span></p></form>';

        echo '<h2>Design tokens</h2>'
            . '<p>Färger, typsnitt och storlekar på databladet. Standardvärdena finns i <code>tokens.json</code>. Klistra in bara de värden som ändras, som JSON, till exempel <code>{"color": {"ink": "#0b2a4a"}, "size": {"h1": "22pt"}}</code>.</p>'
            . '<ol><li><strong>Spara utkast</strong> och öppna förhandsgranskningen med testprodukten.</li><li><strong>Publicera</strong>: alla datablad skapas om i bakgrunden med de nya värdena. Utgåvan ändras inte.</li></ol>'
            . '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('sb_datablad_tokens');
        echo '<input type="hidden" name="action" value="sb_datablad_tokens">'
            . '<p><label>Testprodukt (ID) <input name="test" type="number" value="' . ($test ?: '') . '" style="width:8em"></label>';
        if ($test) {
            echo ' <a target="_blank" href="' . esc_url(add_query_arg(['html' => 1, 'tokens' => 'draft'], trailingslashit(get_permalink($test)) . 'datablad/')) . '">Förhandsgranska utkast</a>'
                . ' · <a target="_blank" href="' . esc_url(add_query_arg('html', 1, trailingslashit(get_permalink($test)) . 'datablad/')) . '">Förhandsgranska publicerat</a>';
        }
        echo '</p><textarea name="tokens" rows="14" class="large-text code">' . esc_textarea($draft !== '' ? $draft : $live) . '</textarea>'
            . '<p><button class="button" name="do" value="draft">Spara utkast</button> '
            . '<button class="button button-primary" name="do" value="publish">Publicera</button> '
            . '<button class="button" name="do" value="reset" onclick="return confirm(\'Tillbaka till tokens.json? Alla datablad skapas om.\')">Återställ standard</button></p></form>'
            . '<details><summary>Alla tokens som används nu</summary><pre style="max-height:420px;overflow:auto;background:#fff;padding:12px">'
            . esc_html(json_encode(Plugin::tokens()->all(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . '</pre></details>';
        echo '</div>';
    }

    public static function saveCompany(): void
    {
        check_admin_referer('sb_datablad_company');
        if (!current_user_can('manage_woocommerce')) wp_die('Ingen behörighet.');
        $in = array_map('sanitize_textarea_field', (array) wp_unslash($_POST['c'] ?? []));
        update_option(Plugin::OPT_COMPANY, array_intersect_key($in, array_flip(['name', 'address', 'phone', 'web', 'legal'])));
        self::back('Sparat. Databladen skapas om i bakgrunden.');
    }

    public static function saveTokens(): void
    {
        check_admin_referer('sb_datablad_tokens');
        if (!current_user_can('manage_woocommerce')) wp_die('Ingen behörighet.');
        update_option('sb_datablad_test_product', (int) ($_POST['test'] ?? 0));
        $json = trim((string) wp_unslash($_POST['tokens'] ?? ''));
        $do = $_POST['do'] ?? 'draft';
        if ($do === 'reset') {
            delete_option(Plugin::OPT_TOKENS_DRAFT);
            update_option(Plugin::OPT_TOKENS, '');
            Plugin::queueAll();
            self::back('Standardvärdena från tokens.json används. Databladen skapas om i bakgrunden.');
        }
        if ($json !== '' && ($err = Tokens::validate(Plugin::$dir . '/tokens.json', $json))) {
            update_option(Plugin::OPT_TOKENS_DRAFT, $json);
            self::back('Inte sparat: ' . implode('; ', $err));
        }
        if ($do === 'publish') {
            update_option(Plugin::OPT_TOKENS, $json);
            delete_option(Plugin::OPT_TOKENS_DRAFT);
            self::back('Publicerat. Alla datablad skapas om i bakgrunden.');
        }
        update_option(Plugin::OPT_TOKENS_DRAFT, $json);
        self::back('Utkast sparat. Öppna förhandsgranskningen.');
    }

    private static function back(string $msg): void
    {
        set_transient('sb_datablad_msg_' . get_current_user_id(), $msg, 60);
        wp_safe_redirect(admin_url('admin.php?page=sb-datablad'));
        exit;
    }

    // ---------- ACF fields owned by this plugin ----------

    public static function acf(): void
    {
        if ((defined('SB_DATABLAD_ACF') && !SB_DATABLAD_ACF) || !function_exists('acf_add_local_field_group')) return;
        $groups = [];
        foreach (require Plugin::$dir . '/config/families.php' as $k => $f) {
            if ($k !== 'artikel') $groups[$k] = $f['label'];
        }
        $loc = [[['param' => 'post_type', 'operator' => '==', 'value' => 'product']]];
        acf_add_local_field_group([
            'key' => 'group_sb_datablad', 'title' => 'Datablad och dokument', 'location' => $loc, 'menu_order' => 30,
            'fields' => [
                ['key' => 'field_sb_data_group', 'name' => 'sb_data_group', 'label' => 'Produktgrupp för datablad', 'type' => 'select', 'choices' => $groups, 'default_value' => 'allmant',
                    'instructions' => 'Bestämmer vilka fält, nyckeltal och måttskiss databladet visar.'],
                ['key' => 'field_sb_extra_specs', 'name' => 'sb_extra_specs', 'label' => 'Övriga tekniska uppgifter', 'type' => 'repeater', 'layout' => 'table', 'button_label' => 'Lägg till rad',
                    'instructions' => 'Bara uppgifter som inte har ett eget fält. Raden visas sist i sin grupp på databladet.',
                    'sub_fields' => [
                        ['key' => 'field_sb_extra_label', 'name' => 'label', 'label' => 'Etikett', 'type' => 'text', 'required' => 1],
                        ['key' => 'field_sb_extra_value', 'name' => 'value', 'label' => 'Värde', 'type' => 'text', 'required' => 1],
                        ['key' => 'field_sb_extra_group', 'name' => 'group', 'label' => 'Grupp', 'type' => 'select', 'choices' => ['Mått' => 'Mått', 'Klass och material' => 'Klass och material', 'Utförande' => 'Utförande'], 'default_value' => 'Utförande'],
                    ]],
                ['key' => 'field_sb_doc_montering', 'name' => 'sb_doc_monteringsanvisning', 'label' => 'Monteringsanvisning', 'type' => 'file', 'return_format' => 'id', 'mime_types' => 'pdf,jpg,jpeg,png'],
                ['key' => 'field_sb_doc_ritning', 'name' => 'sb_doc_mattritning', 'label' => 'Måttritning', 'type' => 'file', 'return_format' => 'id', 'mime_types' => 'pdf,jpg,jpeg,png,dwg'],
            ],
        ]);
    }
}
