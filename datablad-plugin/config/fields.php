<?php
/**
 * Where each data sheet value is read from in WooCommerce.
 *
 * Internal key => [source, name]
 *   core: WooCommerce product property (sku, weight, name ...)
 *   attr: global attribute (pa_...), several terms are returned as a list
 *   meta: custom field (ACF or plain post meta)
 *
 * Names follow the F03 field structure (Asana "F03 Content migration"). They are suggestions:
 * if Oskar names a field differently, change it here and nowhere else.
 */
return [
    // Every product
    'sku'            => ['core', 'sku'],
    'weight'         => ['core', 'weight'],
    'product_type'   => ['meta', 'sb_product_type'],      // Köp or Offert
    'sales_unit'     => ['meta', 'sb_sales_unit'],
    'ean'            => ['meta', 'sb_ean'],
    'e_number'       => ['meta', 'sb_e_number'],
    'rsk'            => ['meta', 'sb_rsk'],
    'per_pallet'     => ['meta', 'sb_per_pallet'],
    'load_capacity'  => ['meta', 'sb_load_capacity_kg'],
    'size'           => ['attr', 'pa_storlek'],
    'load_class'     => ['attr', 'pa_belastningsklass'],
    'material'       => ['attr', 'pa_material'],
    'standard'       => ['attr', 'pa_standard'],
    'trafikverket'   => ['attr', 'pa_trafikverket'],
    'maker'          => ['attr', 'pa_tillverkare'],       // new 7.12. (Olli)

    // 3.1 Covers and lids
    'well_type'      => ['attr', 'pa_typ-av-brunn'],
    'cover_type'     => ['attr', 'pa_typ-av-betackning'],
    'lockable'       => ['attr', 'pa_lasbar'],
    'lock_type'      => ['attr', 'pa_lastyp'],
    'features'       => ['attr', 'pa_egenskaper'],
    'fits_min'       => ['meta', 'sb_fits_inner_min_mm'],
    'fits_max'       => ['meta', 'sb_fits_inner_max_mm'],
    'outer_d'        => ['meta', 'sb_outer_diameter_mm'],

    // 3.2 Hatches
    'location'       => ['attr', 'pa_placering'],
    'shape'          => ['attr', 'pa_form'],
    'mounting'       => ['attr', 'pa_montering'],
    'environment'    => ['attr', 'pa_miljo'],
    'fire_rating'    => ['attr', 'pa_brandklass'],
    'open_w'         => ['meta', 'sb_clear_opening_w_mm'],
    'open_l'         => ['meta', 'sb_clear_opening_l_mm'],
    'outer_w'        => ['meta', 'sb_outer_size_w_mm'],
    'outer_l'        => ['meta', 'sb_outer_size_l_mm'],
    'adjust'         => ['meta', 'sb_adjustment_mm'],

    // 3.3 Cable wells
    'use'            => ['attr', 'pa_anvandning'],
    'modular'        => ['attr', 'pa_modular'],
    'lid_included'   => ['attr', 'pa_lock-ingar'],
    'series'         => ['attr', 'pa_serie'],
    'inner_l'        => ['meta', 'sb_inner_l_mm'],
    'inner_w'        => ['meta', 'sb_inner_w_mm'],
    'height'         => ['meta', 'sb_height_mm'],
    'max_duct'       => ['meta', 'sb_max_duct_mm'],

    // 3.4 Foundations and plinths (height: sb_height_mm above)
    'model'          => ['attr', 'pa_modell'],
    'fixing'         => ['attr', 'pa_infastning'],
    'base_w'         => ['meta', 'sb_base_w_mm'],
    'base_l'         => ['meta', 'sb_base_l_mm'],

    // 3.5 Street castings and gratings
    'hinged'         => ['attr', 'pa_gangjarn'],
    'frame_open_w'   => ['meta', 'sb_frame_opening_w_mm'],
    'frame_open_l'   => ['meta', 'sb_frame_opening_l_mm'],
    'frame_outer_w'  => ['meta', 'sb_frame_outer_w_mm'],
    'frame_outer_l'  => ['meta', 'sb_frame_outer_l_mm'],
    'frame_h'        => ['meta', 'sb_frame_height_mm'],
    'flow_area'      => ['meta', 'sb_flow_area_cm2'],

    // 3.6 Pipes and channels
    'pressure_class' => ['attr', 'pa_tryckklass'],
    'colour'         => ['attr', 'pa_farg'],
    'outer_diameter' => ['meta', 'sb_pipe_outer_diameter_mm'],
    'length_m'       => ['meta', 'sb_length_m'],

    // 3.7 Separators, tanks and pumps
    'volume'         => ['meta', 'sb_volume_l'],
    'ns'             => ['meta', 'sb_nominal_size_ls'],

    // 3.8 Railway profiles (length: sb_length_m above)
    'profile_type'   => ['attr', 'pa_profiltyp'],
];
