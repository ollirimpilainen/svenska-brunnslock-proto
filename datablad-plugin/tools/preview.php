<?php
/**
 * Command line preview without WordPress: renders every product of tools/proto-products.json with the plugin's
 * own Renderer, tokens and template.
 *
 *   php tools/preview.php [--tokens=new-tokens.json] [--only=1324,13605] [--out=dir]
 *
 * Writes out/{id}.html (one A4 page each, browser mode) and out/index.html (list for review).
 * --tokens takes a partial token file, merged over tokens.json exactly as the admin setting is.
 */
require dirname(__DIR__) . '/src/autoload.php';
if (is_file(dirname(__DIR__) . '/vendor/autoload.php')) require dirname(__DIR__) . '/vendor/autoload.php';   // QR code, if installed
use SB\Datablad\{Tokens, Renderer, Format, Qr};

$opt = getopt('', ['tokens::', 'only::', 'out::', 'care::']);
$care = isset($opt['care']) ? (string) file_get_contents($opt['care']) : null;   // Skötselråd text for a layout test
$root = dirname(__DIR__);
$out = $opt['out'] ?? $root . '/tools/out';
@mkdir($out, 0777, true);

$override = isset($opt['tokens']) ? file_get_contents($opt['tokens']) : null;
if ($override !== null && ($err = Tokens::validate($root . '/tokens.json', $override))) {
    fwrite(STDERR, "Token file has problems:\n  " . implode("\n  ", $err) . "\n");
    exit(1);
}
$tokens = Tokens::load($root . '/tokens.json', $override);
$r = new Renderer($tokens, require $root . '/config/families.php', require $root . '/config/company.php', $root);

$products = json_decode(file_get_contents($root . '/tools/proto-products.json'), true);
if (!empty($opt['only'])) {
    $ids = explode(',', $opt['only']);
    $products = array_values(array_filter($products, fn($p) => in_array((string) $p['id'], $ids, true)));
}

$rows = [];
foreach ($products as $p) {
    $p['qr'] = Qr::dataUri($p['url']);
    if ($care !== null) $p['care'] = $care;
    $vm = $r->view($p);
    $miss = $r->missing($p);
    $screen = ['title' => 'Förhandsgranskning ' . $p['id'] . ' · ' . $r->family($p['group'])['label'],
        'lines' => [$miss ? 'Saknar fält: ' . implode(', ', $miss) : 'Alla fält för produktgruppen är ifyllda.']];
    file_put_contents("$out/{$p['id']}.html", $r->html($p, 'browser', $screen));
    $rows[] = [$p['id'], $p['name'], $p['group'], $vm['rows'], count($p['extra']), $vm['dense'], $vm['sketch'] !== null, $miss, $p['category']];
}

// index for review (Finnish, Olli)
$fam = require $root . '/config/families.php';
$byGroup = [];
foreach ($rows as $x) $byGroup[$x[2]][] = $x;
$e = [Format::class, 'esc'];
$h = '<!DOCTYPE html><html lang="fi"><head><meta charset="utf-8"><title>SB datablad: testiajo</title><style>body{font:14px/1.45 Inter,Arial,sans-serif;margin:24px;color:#1a1a1a}h1{font-size:22px}h2{font-size:16px;margin-top:28px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e2e2e0;padding:4px 8px;text-align:left;vertical-align:top}th{font-size:12px;color:#5c5c5c}.m{color:#8a6d00}.ok{color:#1f7a1f}.of{color:#b3261e;font-weight:700}</style></head><body>';
$h .= '<h1>SB datablad: testiajo, ' . count($rows) . ' tuotetta</h1><p>Proton tuotedata (catalog.js), pluginin oma Renderer ja tokens.json. Tyhjä rivi jää pois. "Puuttuu" = ryhmän kenttä, jonka SB täyttää ennen launchia. Sarake Yli: <span class="of">punainen</span>, jos tekninen data osuu alalaitaan (tools/check.sh täyttää).</p>';
foreach ($byGroup as $g => $list) {
    $miss = count(array_filter($list, fn($x) => $x[7]));
    $h .= '<h2>' . $e($fam[$g]['label'] ?? $g) . ' (' . $e($g) . '): ' . count($list) . ' tuotetta, ' . $miss . ' puuttuvin kentin</h2><table><tr><th>ID</th><th>Tuote</th><th>Rivejä</th><th>Lisärivejä</th><th>Tiheä</th><th>Skissi</th><th>Puuttuu</th><th>Yli</th></tr>';
    foreach ($list as $x) {
        $h .= '<tr data-id="' . $e($x[0]) . '"><td><a href="' . $e($x[0]) . '.html">' . $e($x[0]) . '</a></td><td>' . $e($x[1]) . '</td><td>' . $x[3] . '</td><td>' . $x[4] . '</td><td>' . ($x[5] ? 'kyllä' : '') . '</td><td>' . ($x[6] ? 'kyllä' : '') . '</td><td class="' . ($x[7] ? 'm' : 'ok') . '">' . ($x[7] ? $e(implode(', ', $x[7])) : 'ei') . '</td><td class="ovf"></td></tr>';
    }
    $h .= '</table>';
}
file_put_contents("$out/index.html", $h . '</body></html>');
file_put_contents("$out/summary.json", json_encode($rows, JSON_UNESCAPED_UNICODE));
echo count($rows) . " sheets -> $out\n";
