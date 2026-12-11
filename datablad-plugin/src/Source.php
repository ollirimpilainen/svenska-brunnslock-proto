<?php
namespace SB\Datablad;

/**
 * Reads one WooCommerce product into the Renderer's product array. The only class that knows WordPress field
 * names, through config/fields.php.
 */
final class Source
{
    public static function product(int $id, array $fields): ?array
    {
        $prod = wc_get_product($id);
        if (!$prod) return null;

        $values = [];
        foreach ($fields as $key => [$type, $name]) {
            switch ($type) {
                case 'core':
                    $getter = 'get_' . $name;
                    $values[$key] = method_exists($prod, $getter) ? $prod->$getter() : null;
                    break;
                case 'attr':
                    $terms = taxonomy_exists($name) ? wc_get_product_terms($id, $name, ['fields' => 'names']) : [];
                    $values[$key] = $terms ?: null;
                    break;
                case 'meta':
                    $values[$key] = function_exists('get_field') ? get_field($name, $id) : get_post_meta($id, $name, true);
                    break;
            }
        }

        $extra = [];
        $rows = function_exists('get_field') ? get_field('sb_extra_specs', $id) : get_post_meta($id, 'sb_extra_specs', true);
        foreach ((array) $rows as $r) {
            if (!empty($r['label']) && isset($r['value']) && $r['value'] !== '') {
                $extra[] = [(string) $r['label'], (string) $r['value'], (string) ($r['group'] ?? 'Utförande')];
            }
        }

        $docs = [];
        foreach (['sb_doc_monteringsanvisning' => 'Monteringsanvisning', 'sb_doc_mattritning' => 'Måttritning'] as $meta => $label) {
            if (self::doc($id, $meta)) $docs[] = $label;
        }

        // Skötselråd (John 10.12.): the product's own text, else the default text of its product group.
        // Names are the ones in Oskar's product model (genero-woocommerce, ProductSchema).
        $group = (string) (get_post_meta($id, 'sb_data_group', true) ?: 'allmant');
        $care = trim((string) get_post_meta($id, '_sb_care_instructions', true));
        if ($care === '') {
            $defaults = get_option('sb_group_care_instructions', []);
            $care = is_array($defaults) ? trim((string) ($defaults[$group] ?? '')) : '';
        }

        $thumb = (int) $prod->get_image_id();
        $type = (string) (function_exists('get_field') ? get_field('sb_product_type', $id) : get_post_meta($id, 'sb_product_type', true));

        return [
            'id'         => $id,
            'name'       => $prod->get_name(),
            'slug'       => $prod->get_slug(),
            'url'        => get_permalink($id),
            'lead'       => self::lead($prod->get_short_description() ?: $prod->get_description()),
            'image'      => $thumb ? (string) wp_get_attachment_image_url($thumb, 'large') : '',
            'image_path' => $thumb ? (string) get_attached_file($thumb) : '',
            'image_alt'  => $thumb ? ((string) get_post_meta($thumb, '_wp_attachment_image_alt', true) ?: $prod->get_name()) : $prod->get_name(),
            'group'      => $group,
            'quote'      => strtolower($type) === 'offert',
            'values'     => $values,
            'extra'      => $extra,
            'docs'       => $docs,
            'care'       => $care,
            'edition'    => (int) get_post_meta($id, '_sb_datablad_edition', true) ?: 1,
            'date'       => (string) get_post_meta($id, '_sb_datablad_date', true) ?: wp_date('Y-m-d'),
        ];
    }

    /** Product's own file, or the size family's file (storleksfamilj term meta). The product's file wins. */
    public static function doc(int $id, string $meta)
    {
        $v = get_post_meta($id, $meta, true);
        if ($v) return $v;
        foreach ((array) wp_get_post_terms($id, 'storleksfamilj', ['fields' => 'ids']) as $t) {
            $tv = get_term_meta($t, $meta, true);
            if ($tv) return $tv;
        }
        return null;
    }

    /** Short description as plain text, at most about 300 characters, cut at a sentence. */
    private static function lead(string $html): string
    {
        $t = trim(preg_replace('/\s+/u', ' ', wp_strip_all_tags($html)));
        if (mb_strlen($t) <= 300) return $t;
        $cut = mb_substr($t, 0, 300);
        $dot = mb_strrpos($cut, '. ');
        return $dot > 80 ? mb_substr($cut, 0, $dot + 1) : preg_replace('/\s+\S*$/u', '', $cut) . '.';
    }
}
