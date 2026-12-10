<?php
/**
 * Data sheet rules per data group (sb_data_group in F03).
 *
 * subtitle  text under the name; {key} is replaced by the value, a part with an empty value is dropped
 * facts     key facts, in order of preference: the first four with a value are shown
 * groups    rows of Teknisk data per group: [label, format, key, key2]
 * required  the family's fields (plan, section 2). All of them are filled at launch (Olli 7.12.);
 *           a missing one is only listed as a warning in admin, the data sheet is made anyway
 * sketch    dimension sketch type (Sketch.php), or null for a wide photo
 *
 * Formats (Format.php): text, mm, kg, m, l, ls, cm2, pair, dia, dia1, class, st, yesno
 * Extra rows (sb_extra_specs) are added at the end of their group by the renderer.
 * "Artikel och leverans" is the same for every family and is added by the renderer.
 */

$artikel = [
    ['Tillverkare', 'text', 'maker'],
    ['Artikelnummer', 'text', 'sku'],
    ['RSK-nummer', 'text', 'rsk'],
    ['E-nummer', 'text', 'e_number'],
    ['EAN', 'text', 'ean'],
    ['Vikt', 'kg', 'weight'],
    ['Säljs per', 'text', 'sales_unit'],
    ['Antal per pall', 'st', 'per_pallet'],
];

return [
    'artikel' => $artikel,

    'kannet' => [
        'label'    => 'Brunnslock och betäckningar',
        'subtitle' => 'Betäckning för {well_type}',
        'facts'    => [['Passar brunn', 'dia', 'fits_min', 'fits_max'], ['Belastningsklass', 'text', 'load_class'], ['Vikt', 'kg', 'weight'], ['Material', 'text', 'material'], ['Låsbar', 'yesno', 'lockable']],
        'groups'   => [
            'Mått' => [['Passar invändigt mått', 'dia', 'fits_min', 'fits_max'], ['Utvändigt mått, lock', 'dia1', 'outer_d'], ['Storlek', 'text', 'size']],
            'Klass och material' => [['Belastningsklass', 'class', 'load_class'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material'], ['Trafikverkets krav', 'yesno', 'trafikverket']],
            'Utförande' => [['Typ av brunn', 'text', 'well_type'], ['Typ av betäckning', 'text', 'cover_type'], ['Låsbar', 'yesno', 'lockable'], ['Låstyp', 'text', 'lock_type'], ['Egenskaper', 'text', 'features']],
        ],
        'required' => [['load_class'], ['material'], ['weight'], ['fits_min']],
        'sketch'   => 'round',
    ],

    'luukut' => [
        'label'    => 'Luckor',
        'subtitle' => '{location}, {material}',
        'facts'    => [['Fri öppning', 'pair', 'open_w', 'open_l'], ['Belastningsklass', 'text', 'load_class'], ['Brandklass', 'text', 'fire_rating'], ['Vikt', 'kg', 'weight'], ['Material', 'text', 'material'], ['Egenskaper', 'text', 'features']],
        'groups'   => [
            'Mått' => [['Fri öppning (B × L)', 'pair', 'open_w', 'open_l'], ['Yttermått (B × L)', 'pair', 'outer_w', 'outer_l'], ['Justeringsmån', 'mm', 'adjust']],
            'Klass och material' => [['Belastningsklass', 'class', 'load_class'], ['Brandklass', 'text', 'fire_rating'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [['Placering', 'text', 'location'], ['Form', 'text', 'shape'], ['Montering', 'text', 'mounting'], ['Miljö', 'text', 'environment'], ['Egenskaper', 'text', 'features']],
        ],
        'required' => [['open_w'], ['load_class', 'fire_rating'], ['material']],
        'sketch'   => 'rect',
    ],

    'kabelbrunnar' => [
        'label'    => 'Kabelbrunnar',
        'subtitle' => 'Kabelbrunn, {series}',
        'facts'    => [['Invändigt mått', 'pair', 'inner_l', 'inner_w'], ['Höjd', 'mm', 'height'], ['Belastningsklass', 'text', 'load_class'], ['Bärförmåga', 'kg', 'load_capacity'], ['Lock ingår', 'yesno', 'lid_included'], ['Material', 'text', 'material']],
        'groups'   => [
            'Mått' => [['Invändigt mått (L × B)', 'pair', 'inner_l', 'inner_w'], ['Höjd', 'mm', 'height'], ['Max rörgenomföring', 'mm', 'max_duct']],
            'Klass och material' => [['Belastningsklass', 'class', 'load_class'], ['Bärförmåga', 'kg', 'load_capacity'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material'], ['Trafikverkets krav', 'yesno', 'trafikverket']],
            'Utförande' => [['Användning', 'text', 'use'], ['Modulär', 'yesno', 'modular'], ['Lock ingår', 'yesno', 'lid_included'], ['Serie', 'text', 'series']],
        ],
        'required' => [['inner_l'], ['height'], ['material'], ['load_class', 'load_capacity']],
        'sketch'   => 'well',
    ],

    'plintar' => [
        'label'    => 'Fundament och plintar',
        'subtitle' => 'Fundament, modell {model}',
        'facts'    => [['Modell', 'text', 'model'], ['Höjd', 'mm', 'height'], ['Bärförmåga', 'kg', 'load_capacity'], ['Infästning', 'text', 'fixing'], ['Vikt', 'kg', 'weight']],
        'groups'   => [
            'Mått' => [['Höjd', 'mm', 'height'], ['Bottenmått (B × L)', 'pair', 'base_w', 'base_l']],
            'Klass och material' => [['Bärförmåga', 'kg', 'load_capacity'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [['Modell', 'text', 'model'], ['Storlek', 'text', 'size'], ['Infästning', 'text', 'fixing']],
        ],
        'required' => [['model', 'size'], ['height'], ['load_capacity'], ['material']],
        'sketch'   => 'plint',
    ],

    'gatugods' => [
        'label'    => 'Gatugods och galler',
        'subtitle' => 'Gatugods',
        'facts'    => [['Fri öppning', 'pair', 'frame_open_w', 'frame_open_l'], ['Belastningsklass', 'text', 'load_class'], ['Vikt', 'kg', 'weight'], ['Material', 'text', 'material']],
        'groups'   => [
            'Mått' => [['Fri öppning', 'pair', 'frame_open_w', 'frame_open_l'], ['Ramens yttermått', 'pair', 'frame_outer_w', 'frame_outer_l'], ['Ramhöjd', 'mm', 'frame_h'], ['Genomströmningsarea', 'cm2', 'flow_area']],
            'Klass och material' => [['Belastningsklass', 'class', 'load_class'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [['Gångjärn', 'yesno', 'hinged']],
        ],
        'required' => [['frame_open_w'], ['load_class'], ['material'], ['weight']],
        'sketch'   => 'grating',
    ],

    'ror' => [
        'label'    => 'Rör och kanaler',
        'subtitle' => 'Rör och kanaler',
        'facts'    => [['Ytterdiameter', 'dia1', 'outer_diameter'], ['Längd', 'm', 'length_m'], ['Säljs per', 'text', 'sales_unit'], ['Material', 'text', 'material'], ['Färg', 'text', 'colour'], ['Standard', 'text', 'standard']],
        'groups'   => [
            'Mått' => [['Ytterdiameter', 'dia1', 'outer_diameter'], ['Längd', 'm', 'length_m']],
            'Klass och material' => [['Tryckklass', 'text', 'pressure_class'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [['Färg', 'text', 'colour']],
        ],
        'required' => [['outer_diameter'], ['length_m'], ['material']],
        'sketch'   => null,
    ],

    'avskiljare' => [
        'label'    => 'Avskiljare, tankar och pumpar',
        'subtitle' => 'Avskiljare',
        'facts'    => [['Nominell storlek', 'ls', 'ns'], ['Volym', 'l', 'volume'], ['Material', 'text', 'material'], ['Vikt', 'kg', 'weight'], ['Standard', 'text', 'standard']],
        'groups'   => [
            'Mått' => [['Volym', 'l', 'volume'], ['Nominell storlek (NS)', 'ls', 'ns']],
            'Klass och material' => [['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [],
        ],
        'required' => [['volume', 'ns'], ['material']],
        'sketch'   => null,
    ],

    'jarnvag' => [
        'label'    => 'Järnväg',
        'subtitle' => 'Järnväg, {profile_type}',
        'facts'    => [['Profiltyp', 'text', 'profile_type'], ['Längd', 'm', 'length_m'], ['Material', 'text', 'material'], ['Trafikverkets krav', 'yesno', 'trafikverket']],
        'groups'   => [
            'Mått' => [['Längd', 'm', 'length_m']],
            'Klass och material' => [['Material', 'text', 'material'], ['Standard', 'text', 'standard'], ['Trafikverkets krav', 'yesno', 'trafikverket']],
            'Utförande' => [['Profiltyp', 'text', 'profile_type']],
        ],
        'required' => [['profile_type'], ['length_m'], ['material']],
        'sketch'   => null,
    ],

    'allmant' => [
        'label'    => 'Övrigt',
        'subtitle' => '',
        'facts'    => [['Material', 'text', 'material'], ['Vikt', 'kg', 'weight'], ['Belastningsklass', 'text', 'load_class'], ['Bärförmåga', 'kg', 'load_capacity'], ['Storlek', 'text', 'size'], ['Standard', 'text', 'standard']],
        'groups'   => [
            'Mått' => [['Storlek', 'text', 'size']],
            'Klass och material' => [['Belastningsklass', 'class', 'load_class'], ['Bärförmåga', 'kg', 'load_capacity'], ['Standard', 'text', 'standard'], ['Material', 'text', 'material']],
            'Utförande' => [],
        ],
        'required' => [['material'], ['weight']],
        'sketch'   => null,
    ],
];
