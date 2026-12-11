<?php
namespace SB\Datablad;

/**
 * WordPress wiring: fixed URL, generation on save in the background, storage.
 *
 *   {product permalink}datablad/          the PDF, inline, canonical = product page
 *   {product permalink}datablad/?html=1   HTML preview of the saved values (product editors only)
 *
 * Product meta: _sb_datablad_hash (look and content), _sb_datablad_content_hash, _sb_datablad_edition,
 * _sb_datablad_date, _sb_datablad_missing, _sb_datablad_missing_count, _sb_datablad_over, _sb_datablad_file.
 * Editor fields: sb_datablad_hide (no data sheet for this product).
 */
final class Plugin
{
    const HOOK = 'sb_datablad_generate';
    const HOOK_ALL = 'sb_datablad_regenerate_all';
    const GROUP = 'sb-datablad';
    const OPT_TOKENS = 'sb_datablad_tokens';
    const OPT_TOKENS_DRAFT = 'sb_datablad_tokens_draft';
    const OPT_COMPANY = 'sb_datablad_company';

    public static $dir;

    public static function boot(string $dir): void
    {
        self::$dir = rtrim($dir, '/');
        add_action('init', [self::class, 'endpoint']);
        add_action('template_redirect', [self::class, 'serve']);
        add_action('woocommerce_update_product', [self::class, 'queue']);
        add_action('woocommerce_new_product', [self::class, 'queue']);
        add_action('acf/save_post', function ($id) { if (is_numeric($id) && get_post_type($id) === 'product') self::queue((int) $id); }, 20);
        add_action(self::HOOK, [self::class, 'generate']);
        add_action(self::HOOK_ALL, [self::class, 'queueAll']);
        add_action('update_option_' . self::OPT_TOKENS, function () { self::queueAllLater(); });
        add_action('update_option_' . self::OPT_COMPANY, function () { self::queueAllLater(); });
        if (is_admin()) Admin::boot();
    }

    public static function activate(): void
    {
        self::endpoint();
        flush_rewrite_rules();
    }

    public static function endpoint(): void
    {
        add_rewrite_endpoint('datablad', EP_PERMALINK);
    }

    // ---------- objects ----------

    public static function tokens(bool $draft = false): Tokens
    {
        $o = get_option($draft ? self::OPT_TOKENS_DRAFT : self::OPT_TOKENS, '');
        if ($draft && $o === '') $o = get_option(self::OPT_TOKENS, '');
        return Tokens::load(self::$dir . '/tokens.json', $o);
    }

    public static function company(): array
    {
        $saved = get_option(self::OPT_COMPANY, []);
        return array_merge(require self::$dir . '/config/company.php', is_array($saved) ? array_filter($saved, 'strlen') : []);
    }

    public static function renderer(bool $draftTokens = false): Renderer
    {
        $families = apply_filters('sb_datablad_families', require self::$dir . '/config/families.php');
        return new Renderer(self::tokens($draftTokens), $families, self::company(), self::$dir);
    }

    public static function product(int $id): ?array
    {
        $fields = apply_filters('sb_datablad_fields', require self::$dir . '/config/fields.php');
        $p = Source::product($id, $fields);
        return $p ? apply_filters('sb_datablad_product', $p, $id) : null;
    }

    public static function hidden(int $id): bool
    {
        return (bool) get_post_meta($id, 'sb_datablad_hide', true) || get_post_status($id) !== 'publish';
    }

    /** Public link for the product page and emails: fixed URL with ?v=edition so caches never show an old one. */
    public static function url(int $id): ?string
    {
        if (self::hidden($id) || !get_post_meta($id, '_sb_datablad_file', true)) return null;
        return add_query_arg('v', (int) get_post_meta($id, '_sb_datablad_edition', true), trailingslashit(get_permalink($id)) . 'datablad/');
    }

    private static function dirInfo(): array
    {
        $u = wp_upload_dir();
        $dir = trailingslashit($u['basedir']) . 'sb-datablad';
        if (!is_dir($dir)) {
            wp_mkdir_p($dir);
            @file_put_contents($dir . '/index.html', '');
        }
        return [$dir, trailingslashit($u['basedir']) . 'sb-datablad-tmp'];
    }

    // ---------- queue ----------

    public static function queue(int $id): void
    {
        if (wp_is_post_revision($id) || get_post_type($id) !== 'product') return;
        if (function_exists('as_has_scheduled_action')) {
            if (!as_has_scheduled_action(self::HOOK, [$id], self::GROUP)) {
                as_enqueue_async_action(self::HOOK, [$id], self::GROUP);
            }
        } elseif (!wp_next_scheduled(self::HOOK, [$id])) {
            wp_schedule_single_event(time() + 5, self::HOOK, [$id]);
        }
    }

    private static function queueAllLater(): void
    {
        if (function_exists('as_enqueue_async_action')) as_enqueue_async_action(self::HOOK_ALL, [], self::GROUP);
        else wp_schedule_single_event(time() + 5, self::HOOK_ALL);
    }

    /** Every published product to the queue. Unchanged sheets are skipped in generate() by the hash. */
    public static function queueAll(): void
    {
        $ids = get_posts(['post_type' => 'product', 'post_status' => 'publish', 'fields' => 'ids', 'posts_per_page' => -1]);
        foreach ($ids as $id) self::queue((int) $id);
    }

    // ---------- generation ----------

    /**
     * Makes the PDF if what it shows or how it looks changed. The edition goes up only when the content
     * changed (a new token file regenerates the file but keeps the edition and date).
     */
    public static function generate(int $id, bool $force = false): array
    {
        if (self::hidden($id)) return ['skipped' => 'hidden'];
        if (!Pdf::available()) return ['error' => 'mPDF saknas: kör composer install i pluginmappen.'];
        $p = self::product($id);
        if (!$p) return ['error' => 'Produkten finns inte'];

        $r = self::renderer();
        $content = $r->contentHash($p);
        $edition = (int) get_post_meta($id, '_sb_datablad_edition', true);
        $date = (string) get_post_meta($id, '_sb_datablad_date', true);
        if ($content !== get_post_meta($id, '_sb_datablad_content_hash', true) || !$edition) {
            $edition = $edition + 1;
            $date = wp_date('Y-m-d');
        }
        $p['edition'] = $edition;
        $p['date'] = $date;
        $render = $r->renderHash($p);
        $file = (string) get_post_meta($id, '_sb_datablad_file', true);
        [$dir, $tmp] = self::dirInfo();
        if (!$force && $render === get_post_meta($id, '_sb_datablad_hash', true) && $file && is_file($dir . '/' . $file)) {
            return ['skipped' => 'unchanged'];
        }

        $p['qr'] = Qr::dataUri(get_permalink($id));
        $sku = (string) ($p['values']['sku'] ?? '');
        $name = sanitize_file_name(($sku !== '' ? $sku : 'id-' . $id) . '.pdf');
        [$pdf, $p] = Pdf::sheet($r, $p, self::tokens(), self::$dir, $tmp);   // Skötselråd on page 1 if it fits, else page 2
        file_put_contents($dir . '/' . $name, $pdf);
        if ($file && $file !== $name) @unlink($dir . '/' . $file);   // SKU changed

        $vm = $r->view($p);
        $missing = $r->missing($p);
        update_post_meta($id, '_sb_datablad_hash', $render);
        update_post_meta($id, '_sb_datablad_content_hash', $content);
        update_post_meta($id, '_sb_datablad_edition', $edition);
        update_post_meta($id, '_sb_datablad_date', $date);
        update_post_meta($id, '_sb_datablad_file', $name);
        update_post_meta($id, '_sb_datablad_missing', $missing);
        update_post_meta($id, '_sb_datablad_missing_count', count($missing));
        update_post_meta($id, '_sb_datablad_over', Pdf::over(self::tokens()));   // measured in the PDF just made, not the estimate
        do_action('sb_datablad_generated', $id, $dir . '/' . $name, $edition);
        return ['ok' => $name, 'edition' => $edition];
    }

    // ---------- the URL ----------

    public static function serve(): void
    {
        global $wp_query;
        if (!isset($wp_query->query_vars['datablad']) || !is_singular('product')) return;
        $id = (int) get_queried_object_id();

        if (!empty($_GET['html']) && current_user_can('edit_post', $id)) {
            $p = self::product($id);
            $draft = !empty($_GET['tokens']) && $_GET['tokens'] === 'draft';
            $r = self::renderer($draft);
            $miss = $r->missing($p);
            $vm = $r->view($p);
            $lines = [$miss ? 'Saknar fält: ' . implode(', ', $miss) : 'Alla fält för produktgruppen är ifyllda.'];
            if ($vm['fit']['over'] > 0) $lines[] = 'Teknisk data är för lång för en sida (' . $vm['fit']['over'] . ' mm). Korta eller ta bort övriga rader.';
            if ($draft) $lines[] = 'Visar utkastet till design tokens, inte de publicerade.';
            nocache_headers();
            header('Content-Type: text/html; charset=utf-8');
            echo $r->html($p, 'browser', ['title' => 'Förhandsgranskning av datablad (sparade värden)', 'lines' => $lines]);
            exit;
        }

        if (self::hidden($id)) {
            $wp_query->set_404();
            status_header(404);
            return;
        }
        [$dir] = self::dirInfo();
        $file = (string) get_post_meta($id, '_sb_datablad_file', true);
        if (!$file || !is_file($dir . '/' . $file)) {
            self::generate($id);    // first request before the queue ran
            $file = (string) get_post_meta($id, '_sb_datablad_file', true);
        }
        if (!$file || !is_file($dir . '/' . $file)) {
            $wp_query->set_404();
            status_header(404);
            return;
        }
        $sku = (string) get_post_meta($id, '_sku', true);
        $slug = (string) get_post_field('post_name', $id);
        $download = sanitize_file_name('Datablad-' . ($sku !== '' ? $sku . '-' : '') . $slug . '.pdf');
        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="' . $download . '"');
        header('Content-Length: ' . filesize($dir . '/' . $file));
        header('Link: <' . esc_url_raw(get_permalink($id)) . '>; rel="canonical"');
        header('Cache-Control: public, max-age=3600');
        header('Last-Modified: ' . gmdate('D, d M Y H:i:s', filemtime($dir . '/' . $file)) . ' GMT');
        readfile($dir . '/' . $file);
        exit;
    }
}
