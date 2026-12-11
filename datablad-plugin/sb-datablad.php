<?php
/**
 * Plugin Name: SB Datablad
 * Description: Svenska Brunnslock: data sheets (PDF) generated from the WooCommerce product fields. Fixed URL {product}/datablad/, made in the background on save, design tokens editable in WooCommerce > Datablad.
 * Version: 0.4.0
 * Author: Genero
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 * Text Domain: sb-datablad
 *
 * Prototype 9.12.2026, reference only: the production plugin is sb-datasheets.
 */
if (!defined('ABSPATH')) exit;

require __DIR__ . '/src/autoload.php';
if (is_file(__DIR__ . '/vendor/autoload.php')) require __DIR__ . '/vendor/autoload.php';

register_activation_hook(__FILE__, ['SB\\Datablad\\Plugin', 'activate']);
register_deactivation_hook(__FILE__, 'flush_rewrite_rules');
add_action('plugins_loaded', function () {
    if (class_exists('WooCommerce')) SB\Datablad\Plugin::boot(__DIR__);
});

/** Template tag for the product page (F04): the data sheet link, or null if the product has none. */
function sb_datablad_url(int $product_id): ?string
{
    return SB\Datablad\Plugin::url($product_id);
}
