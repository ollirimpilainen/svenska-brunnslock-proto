<?php
/**
 * Real PDFs with mPDF, without WordPress: the same Renderer, tokens, template, Pdf and Qr classes as the plugin.
 * Needs `composer install` in the plugin folder first.
 *
 *   php tools/pdf.php --only=1324,13605 [--tokens=new-tokens.json] [--out=dir]
 *
 * Writes out-pdf/{id}.pdf and prints the page count of each (must be 1). --only is required on purpose:
 * a full run of every product fetches every product photo from the shop.
 */
require dirname(__DIR__) . '/src/autoload.php';
$root = dirname(__DIR__);
if (!is_file($root . '/vendor/autoload.php')) { fwrite(STDERR, "Run composer install first.\n"); exit(1); }
require $root . '/vendor/autoload.php';
use SB\Datablad\{Tokens, Renderer, Pdf, Qr};

$opt = getopt('', ['tokens::', 'only:', 'out::', 'care::']);
$care = isset($opt['care']) ? (string) file_get_contents($opt['care']) : null;   // Skötselråd text for a layout test
if (empty($opt['only'])) { fwrite(STDERR, "Give product ids: --only=1324,13605\n"); exit(1); }
$out = $opt['out'] ?? $root . '/tools/out-pdf';
@mkdir($out, 0777, true);
$tmp = sys_get_temp_dir() . '/sb-datablad-mpdf';
@mkdir($tmp, 0777, true);

$override = isset($opt['tokens']) ? file_get_contents($opt['tokens']) : null;
if ($override !== null && ($err = Tokens::validate($root . '/tokens.json', $override))) {
    fwrite(STDERR, "Token file has problems:\n  " . implode("\n  ", $err) . "\n");
    exit(1);
}
$tokens = Tokens::load($root . '/tokens.json', $override);
$r = new Renderer($tokens, require $root . '/config/families.php', require $root . '/config/company.php', $root);

$ids = explode(',', $opt['only']);
$products = array_values(array_filter(json_decode(file_get_contents($root . '/tools/proto-products.json'), true), fn($p) => in_array((string) $p['id'], $ids, true)));
$bad = 0;
foreach ($products as $p) {
    $p['qr'] = Qr::dataUri($p['url']);
    $t = microtime(true);
    if ($care !== null) $p['care'] = $care;
    [$pdf, $p] = Pdf::sheet($r, $p, $tokens, $root, $tmp);   // as Plugin::generate()
    $vm = $r->view($p);
    file_put_contents("$out/{$p['id']}.pdf", $pdf);
    $over = Pdf::over($tokens);
    if ($over > 0) $bad++;
    printf("%s  %d page(s)  level %d  care %s  ends at %.0f mm  %s  %d kB  %.1f s  %s\n", $p['id'], Pdf::$pages, $vm['fit']['level'], ['none', 'page 1', 'page 2'][$vm['care_page']], Pdf::$bottom, $over > 0 ? "OVER by $over mm" : 'ok', strlen($pdf) / 1024, microtime(true) - $t, $p['name']);
}
echo count($products) . " PDFs -> $out" . ($bad ? "  ($bad do not fit)" : '') . "\n";
exit($bad ? 2 : 0);
