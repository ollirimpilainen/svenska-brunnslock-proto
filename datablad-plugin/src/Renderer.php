<?php
namespace SB\Datablad;

/**
 * Builds the data sheet HTML from one product array. No WordPress here: the same class runs in the plugin
 * and in the command line preview (tools/preview.php).
 *
 * Product array:
 *   id, name, slug, url, lead, image, image_alt, group (sb_data_group), quote (bool),
 *   values  [field key => raw value]   keys from config/fields.php
 *   extra   [[label, value, group]]    sb_extra_specs repeater
 *   docs    [name]                     other documents on the product page (Monteringsanvisning, Måttritning)
 *   edition, date, qr (data URI or null)
 *
 * Rules (plan, section 4, Olli 7.12.):
 *   a row with an empty value is left out, a group with no rows is left out
 *   key facts: the first four with a value, per family
 *   extra rows go to the end of their group
 *   a group goes to the shorter column; more than 15 rows in a column uses dense rows
 */
final class Renderer
{
    const TEMPLATE_VERSION = '0.3.0';
    const DENSE_AFTER = 15;

    private $tk;
    private $families;
    private $company;
    private $dir;

    public function __construct(Tokens $tokens, array $families, array $company, string $pluginDir)
    {
        $this->tk = $tokens;
        $this->families = $families;
        $this->company = $company;
        $this->dir = rtrim($pluginDir, '/');
    }

    public function family(string $group): array
    {
        return $this->families[$group] ?? $this->families['allmant'];
    }

    private function vals(array $p, array $row): array
    {
        $out = [];
        foreach (array_slice($row, 2) as $key) {
            $out[] = $p['values'][$key] ?? null;
        }
        return $out;
    }

    /** Field groups of the family that are empty. Each required entry is "one of these keys". */
    public function missing(array $p): array
    {
        $fam = $this->family($p['group'] ?? 'allmant');
        $labels = [];
        foreach (array_merge(array_values($fam['groups']), [$this->families['artikel']], [$fam['facts']]) as $rows) {
            foreach ($rows as $r) {
                if (!isset($labels[$r[2]])) $labels[$r[2]] = $r[0];
            }
        }
        $miss = [];
        foreach ($fam['required'] as $anyOf) {
            $ok = false;
            foreach ($anyOf as $k) {
                if (!Format::isEmpty($p['values'][$k] ?? null)) { $ok = true; break; }
            }
            if (!$ok) {
                $miss[] = implode(' eller ', array_map(fn($k) => $labels[$k] ?? $k, $anyOf));
            }
        }
        return $miss;
    }

    /** Everything the template needs, already formatted. */
    public function view(array $p): array
    {
        $fam = $this->family($p['group'] ?? 'allmant');

        $facts = [];
        foreach ($fam['facts'] as $r) {
            $v = Format::fact($r[1], $this->vals($p, $r));
            if ($v !== null) $facts[] = [$r[0], $v];
            if (count($facts) === 4) break;
        }

        $groups = [];
        foreach ($fam['groups'] as $name => $rows) {
            $groups[$name] = array_map(fn($r) => [$r[0], Format::value($r[1], $this->vals($p, $r))], $rows);
        }
        $groups['Artikel och leverans'] = array_map(fn($r) => [$r[0], Format::value($r[1], $this->vals($p, $r))], $this->families['artikel']);
        foreach ($p['extra'] ?? [] as $x) {
            $g = isset($groups[$x[2] ?? '']) ? $x[2] : 'Utförande';
            if (!isset($groups[$g])) $groups[$g] = [];
            $groups[$g][] = [(string) $x[0], Format::text($x[1])];
        }
        $shown = [];
        foreach ($groups as $name => $rows) {
            $rows = array_values(array_filter($rows, fn($r) => $r[1] !== null && $r[1] !== ''));
            if ($rows) $shown[] = [$name, $rows];
        }
        $left = []; $right = []; $hl = 0; $hr = 0;
        foreach ($shown as $g) {
            $h = 1.1;
            foreach ($g[1] as $r) $h += self::lines($r[0], 24, $r[1], 28);
            if ($hl <= $hr) { $left[] = $g; $hl += $h; } else { $right[] = $g; $hr += $h; }
        }

        $chips = [];
        foreach (['load_class', 'fire_rating'] as $k) {
            foreach ((array) ($p['values'][$k] ?? []) as $c) {
                if (!Format::isEmpty($c)) $chips[] = ['text' => (string) $c, 'quote' => false];
            }
        }
        if (!empty($p['quote'])) $chips[] = ['text' => 'Offertvara', 'quote' => true];
        $chipline = array_values(array_filter([Format::text($p['values']['standard'] ?? null), $this->subtitle($fam['subtitle'], $p['values'])]));

        $sketch = (new Sketch($this->tk))->draw($fam['sketch'], $p['values'], $p['extra'] ?? []);
        $logo = (string) $this->tk->get('logo.file', '');
        $sku = (string) ($p['values']['sku'] ?? '');

        $lead = trim((string) ($p['lead'] ?? ''));
        $docs = array_values($p['docs'] ?? []);
        $url = preg_replace('#^https?://(www\.)?#', '', (string) $p['url']);
        $chipLen = array_sum(array_map(fn($c) => mb_strlen($c['text']) + 5, $chips)) + mb_strlen(implode(' · ', $chipline));
        $fit = $this->fit($p['name'], $lead, $url, (bool) $docs, $left, $right, $chipLen);

        return [
            'name'      => (string) $p['name'],
            'sku'       => $sku,
            'quote'     => !empty($p['quote']),
            'chips'     => $chips,
            'chipline'  => $chipline,
            'lead'      => $fit['level'] >= 3 ? '' : $lead,
            'image'     => (string) ($p['image'] ?? ''),
            'image_alt' => (string) ($p['image_alt'] ?? $p['name']),
            'sketch'    => $sketch ? 'data:image/svg+xml;base64,' . base64_encode($sketch) : null,
            'facts'     => $facts,
            'left'      => $left,
            'right'     => $right,
            'rows'      => array_sum(array_map(fn($g) => count($g[1]), $shown)),
            'dense'     => $fit['level'] >= 1,
            'compact'   => $fit['level'] >= 2,
            'fit'       => $fit,
            'docs'      => $docs,
            'url_label' => $url,
            'qr'        => $p['qr'] ?? null,
            'company'   => $this->company,
            'logo'      => $logo !== '' ? $this->dir . '/' . $logo : '',
            'wordmark'  => (string) $this->tk->get('logo.text', 'SVENSKA BRUNNSLOCK'),
            'edition'   => (int) ($p['edition'] ?? 1),
            'date'      => (string) ($p['date'] ?? date('Y-m-d')),
        ];
    }

    /** "9pt", "14mm" or "4px" as millimetres. */
    public static function mm(string $v, float $default): float
    {
        if (!preg_match('/^([\d.]+)(pt|mm|px)$/', $v, $m)) return $default;
        return (float) $m[1] * ['pt' => 0.3528, 'mm' => 1.0, 'px' => 0.2646][$m[2]];
    }

    /** Estimated lines of a spec row: the longer of label and value, with chars per line in each column. */
    private static function lines($k, int $ck, $v, int $cv): int
    {
        return max(1, (int) ceil(mb_strlen((string) $k) / $ck), (int) ceil(mb_strlen((string) $v) / $cv));
    }

    /**
     * Keeps the sheet on one A4 page. Estimates in mm (measured in Chrome, 9.12.) whether Teknisk data fits
     * above the bottom block, and picks the first level that fits:
     *   0 normal, 1 dense rows, 2 dense rows and a smaller photo and sketch, 3 as 2 without the lead text.
     * 'over' > 0 means it does not fit even at level 3: admin shows a warning, the sheet is made anyway.
     * The estimate is a little pessimistic; tools/check.sh measures the real result in a browser.
     */
    private function fit(string $name, string $lead, string $url, bool $docs, array $left, array $right, int $chipLen = 0): array
    {
        $rowsOf = function (array $col, float $row, float $line, float $hdr) {
            $h = 0;
            foreach ($col as $g) {
                $h += $hdr;
                foreach ($g[1] as $r) $h += $row + (self::lines($r[0], 24, $r[1], 28) - 1) * $line;
            }
            return $h;
        };
        $h1 = max(1, (int) ceil(mb_strlen($name) / 40)) * 8.0 + 2;
        $chipsH = 7.5 + (max(1, (int) ceil($chipLen / 95)) - 1) * 4.6;
        $legal = (int) ceil(mb_strlen((string) $this->company['legal']) / 130);
        $moreText = (1 + (int) ceil(mb_strlen($url) / 90) + ($docs ? 1 : 0)) * 4.1 + 2.5 + $legal * 3.3;
        $mm = fn(string $path, float $default) => self::mm((string) $this->tk->get($path, ''), $default);
        $moreTop = 297 - $mm('space.more-bottom', 24) - max(22, $moreText) - 3;   // 3 mm air above the bottom block
        // row heights from the tokens: text line (size × 1.45), cell padding, border
        $row = fn(string $size, string $pad) => $mm($size, 3) * 1.45 + 2 * $mm($pad, 1.1) + 0.3;
        $hdr = fn(float $padTop) => $mm('size.group-label', 2.5) * 1.45 + $padTop + 1 + 0.3;
        $media = $mm('space.media-height', 54) + 5;
        $mediaC = $mm('space.media-height-compact', 40) + 5;
        $n = [$row('size.spec', 'space.spec-row'), $mm('size.spec', 3) * 1.45, $hdr(2.6)];
        $d = [$row('size.spec-dense', 'space.spec-row-dense'), $mm('size.spec-dense', 2.8) * 1.45, $hdr(2.0)];
        $leadH = $lead === '' ? 0 : (int) ceil(mb_strlen($lead) / 100) * $mm('size.lead', 3.4) * 1.45 + 5;
        $levels = [
            [$n[0], $n[1], $n[2], $media, $leadH],              // row, extra line, group header, media, lead
            [$d[0], $d[1], $d[2], $media, $leadH],
            [$d[0], $d[1], $d[2], $mediaC, $leadH],
            [$d[0], $d[1], $d[2], $mediaC, 0],
        ];
        foreach ($levels as $i => $l) {
            $top = 34 + $h1 + $chipsH + $l[4] + $l[3] + 23 + 7 + 4;    // header, h1, chips, lead, media, facts, h2, air
            $cols = max($rowsOf($left, $l[0], $l[1], $l[2]), $rowsOf($right, $l[0], $l[1], $l[2]));
            $over = $top + $cols - $moreTop;
            if ($over <= 0 || $i === 3) {
                return ['level' => $i, 'over' => max(0, round($over, 1))];
            }
        }
    }

    /**
     * What mPDF cannot do with CSS alone: image sizes (no max-width or max-height) and rounded inline chips
     * (border-radius works on blocks only). Sizes are worked out here in mm, chips become small SVG images.
     */
    private function forMpdf(array $vm): array
    {
        $mm = fn(string $path, float $default) => self::mm((string) $this->tk->get($path, ''), $default);
        $pageW = 210 - 2 * $mm('space.page-x', 14);
        $boxH = $mm($vm['compact'] ? 'space.media-height-compact' : 'space.media-height', 54) - 1.5;
        $boxW = ($vm['sketch'] ? $pageW * 0.483 : $pageW) - 3;
        $fitBox = function (float $w, float $h) use ($boxW, $boxH): string {
            $k = min($boxW / $w, $boxH / $h);
            return 'width:' . round($w * $k, 1) . 'mm;height:' . round($h * $k, 1) . 'mm';
        };
        if ($vm['image'] !== '') {
            $size = @getimagesize($vm['image']);
            $vm['image_style'] = $size && $size[0] > 0 && $size[1] > 0 ? $fitBox($size[0], $size[1]) : 'height:' . round($boxH, 1) . 'mm';
        }
        if ($vm['sketch']) $vm['sketch_style'] = $fitBox(300, 230);
        foreach ($vm['chips'] as $i => $c) $vm['chips'][$i]['img'] = $this->chipImage($c['text'], $c['quote']);
        return $vm;
    }

    /** One chip as an SVG image: [data URI, inline style in mm]. Text width is estimated, the text is centred. */
    private function chipImage(string $text, bool $quote): array
    {
        $pt = self::mm((string) $this->tk->get('size.chip', '8pt'), 2.8) / 0.3528;
        $em = 0;
        foreach (preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
            $em += $ch === ' ' ? 0.27 : (preg_match('/[A-ZÅÄÖ0-9]/u', $ch) ? 0.66 : 0.56);
        }
        $h = round($pt * 1.7, 2);
        $w = round($em * $pt + 2 * 2.2 / 0.3528, 2);
        $r = min($h / 2, self::mm((string) $this->tk->get('radius.chip', '3mm'), 3) / 0.3528);
        $k = $quote ? 'chip-quote-' : 'chip-';
        $family = strtolower(str_replace(' ', '', (string) $this->tk->get('font.heading.family', '')));
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' . $w . ' ' . $h . '" width="' . $w . '" height="' . $h . '">'
            . '<rect x="0.5" y="0.5" width="' . ($w - 1) . '" height="' . ($h - 1) . '" rx="' . round($r, 2) . '" ry="' . round($r, 2) . '" fill="' . $this->tk->get('color.' . $k . 'bg') . '" stroke="' . $this->tk->get('color.' . $k . 'border') . '" stroke-width="1"/>'
            . '<text x="' . round($w / 2, 2) . '" y="' . round($h / 2 + $pt * 0.36, 2) . '" text-anchor="middle" font-family="' . $family . '" font-weight="bold" font-size="' . round($pt, 2) . '" fill="' . $this->tk->get('color.' . $k . 'text') . '">' . Format::esc($text) . '</text></svg>';
        return ['data:image/svg+xml;base64,' . base64_encode($svg), 'width:' . round($w * 0.3528, 2) . 'mm;height:' . round($h * 0.3528, 2) . 'mm'];
    }

    private function subtitle(string $tpl, array $values): ?string
    {
        if ($tpl === '') return null;
        $parts = [];
        foreach (explode(', ', $tpl) as $part) {
            $ok = true;
            $s = preg_replace_callback('/\{([a-z_]+)\}/', function ($m) use ($values, &$ok) {
                $v = Format::text($values[$m[1]] ?? null);
                if ($v === null) $ok = false;
                return (string) $v;
            }, $part);
            if ($ok) $parts[] = $s;
        }
        return $parts ? implode(', ', $parts) : null;
    }

    /**
     * Hash of what is printed. When it changes the edition goes up by one. The look (tokens, template)
     * is not in it: a design change regenerates the file but keeps the edition.
     */
    public function contentHash(array $p): string
    {
        $vm = $this->view($p);
        unset($vm['edition'], $vm['date'], $vm['qr'], $vm['sketch'], $vm['logo'], $vm['wordmark'], $vm['dense']);
        return md5(json_encode($vm));
    }

    public function renderHash(array $p): string
    {
        return md5($this->contentHash($p) . $this->tk->hash() . self::TEMPLATE_VERSION . json_encode($this->company));
    }

    /**
     * @param string $mode  'mpdf': plain document for mPDF.
     *                      'browser': one page box for a browser (preview, Chrome PDF), with web fonts.
     * @param array  $screen optional screen-only bar for the admin preview: ['title' => ..., 'lines' => [...]]
     */
    public function html(array $p, string $mode = 'mpdf', ?array $screen = null): string
    {
        if ($mode === 'mpdf' && !empty($p['image_path']) && is_file($p['image_path'])) {
            $p['image'] = $p['image_path'];   // local file: no HTTP request while making the PDF
        }
        $vm = $this->view($p);
        $css = $this->tk->fill((string) file_get_contents($this->dir . '/templates/datablad.css'));
        if ($mode === 'mpdf') {
            $vm = $this->forMpdf($vm);
            // mPDF knows only normal and bold: 600 and up becomes bold (the bold font file of the tokens)
            $css = preg_replace_callback('/font-weight:\s*(\d+)/', fn($m) => 'font-weight: ' . ((int) $m[1] >= 600 ? 'bold' : 'normal'), $css);
        }
        $e = [Format::class, 'esc'];
        ob_start();
        include $this->dir . '/templates/datablad.php';
        $body = ob_get_clean();

        $head = '<meta charset="utf-8"><title>Datablad ' . $e($vm['sku'] !== '' ? $vm['sku'] . ' ' : '') . $e($vm['name']) . '</title>';
        if ($mode === 'mpdf') {
            return '<!DOCTYPE html><html lang="sv"><head>' . $head . '<style>' . $css . '</style></head><body>' . $body . '</body></html>';
        }
        $fonts = '';
        foreach (['heading', 'body'] as $f) {
            $u = (string) $this->tk->get("font.$f.preview_css", '');
            if ($u !== '') $fonts .= '<link rel="stylesheet" href="' . $e($u) . '">';
        }
        $page = '.page{position:relative;width:210mm;height:297mm;overflow:hidden;background:' . $this->tk->get('color.surface', '#fff') . ';margin:0 auto}'
            . '@media screen{html{background:#d9d9d7}.page{margin:24px auto;box-shadow:0 2px 14px rgba(0,0,0,.18)}.page.overflow{outline:3px solid #b3261e}'
            . '.scr{width:210mm;margin:16px auto 0;font:13px/1.5 Inter,Arial,sans-serif;color:#1a1a1a;background:#fffbe6;border:1px solid #e6d98a;border-radius:6px;padding:10px 14px}.scr b{display:block}}'
            . '@media print{.scr{display:none}html,body{background:#fff}}';
        $bar = '';
        if ($screen) {
            $bar = '<div class="scr"><b>' . $e($screen['title'] ?? '') . '</b>' . implode('<br>', array_map($e, $screen['lines'] ?? [])) . '</div>';
        }
        // Flags a sheet whose technical data runs into the bottom block (used by tools/check.sh).
        $check = '<script>addEventListener("load",function(){var pg=document.querySelector(".page"),c=pg.querySelector("table.cols"),m=pg.querySelector(".more");'
            . 'var o=c.getBoundingClientRect().bottom-m.getBoundingClientRect().top;if(o>0){pg.classList.add("overflow");document.body.setAttribute("data-overflow",Math.round(o))}'
            . 'else document.body.setAttribute("data-overflow","0")});</script>';
        return '<!DOCTYPE html><html lang="sv"><head>' . $head . $fonts . '<style>' . $css . $page . '</style></head><body>'
            . $bar . '<div class="page">' . $body . '</div>' . $check . '</body></html>';
    }
}
