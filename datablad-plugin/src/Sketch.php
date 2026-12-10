<?php
namespace SB\Datablad;

/**
 * Dimension sketches drawn from the product's fields, as inline SVG (300 × 230 units).
 * Schematic, not to scale. Arrowheads are plain paths, not SVG markers, because mPDF does not draw markers.
 * Every sketch returns null if the fields it needs are empty: the photo is then shown full width.
 */
final class Sketch
{
    /** @var Tokens */
    private $tk;

    public function __construct(Tokens $tokens)
    {
        $this->tk = $tokens;
    }

    public function draw(?string $type, array $v, array $extra = []): ?string
    {
        switch ($type) {
            case 'round':   return $this->round($v, $extra);
            case 'rect':    return $this->rect($v['outer_w'] ?? null, $v['outer_l'] ?? null, $v['open_w'] ?? null, $v['open_l'] ?? null, 'yttermått', 'fri öppning', true);
            case 'grating': return $this->rect($v['frame_outer_w'] ?? null, $v['frame_outer_l'] ?? null, $v['frame_open_w'] ?? null, $v['frame_open_l'] ?? null, 'ramens yttermått', 'fri öppning', false);
            case 'well':    return $this->well($v);
            case 'plint':   return $this->plint($v);
        }
        return null;
    }

    private function n($x): ?float
    {
        $f = Format::number($x);
        return $f !== null && $f > 0 ? $f : null;
    }

    private function c(string $k): string
    {
        return (string) $this->tk->get('color.' . $k, '#111111');
    }

    private function open(): string
    {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 230" width="300" height="230">';
    }

    private function text(float $x, float $y, string $s, string $anchor = 'middle', string $weight = '400', float $size = 10): string
    {
        $weight = (int) $weight >= 600 ? 'bold' : 'normal';   // mPDF's SVG knows only these two
        return '<text x="' . round($x, 1) . '" y="' . round($y, 1) . '" text-anchor="' . $anchor . '" font-size="' . $size . '" font-weight="' . $weight
            . '" fill="' . $this->c('sketch-dim') . '" font-family="' . Format::esc($this->tk->get('font.body.family', 'Barlow') . ', ' . $this->tk->get('font.fallback', 'Arial, sans-serif')) . '">' . Format::esc($s) . '</text>';
    }

    private function arrow(float $x, float $y, float $dx, float $dy): string
    {
        // small open arrowhead pointing in direction (dx, dy)
        $l = 5; $w = 2.6;
        $bx = $x - $dx * $l; $by = $y - $dy * $l;
        $px = -$dy * $w; $py = $dx * $w;
        return '<path d="M' . round($bx + $px, 1) . ',' . round($by + $py, 1) . ' L' . round($x, 1) . ',' . round($y, 1) . ' L' . round($bx - $px, 1) . ',' . round($by - $py, 1)
            . '" fill="none" stroke="' . $this->c('sketch-ink') . '" stroke-width="1"/>';
    }

    private function dimH(float $x1, float $x2, float $y, string $label): string
    {
        return '<line x1="' . round($x1, 1) . '" y1="' . round($y, 1) . '" x2="' . round($x2, 1) . '" y2="' . round($y, 1) . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="0.8"/>'
            . $this->arrow($x1, $y, -1, 0) . $this->arrow($x2, $y, 1, 0) . $this->text(($x1 + $x2) / 2, $y - 4, $label);
    }

    private function dimV(float $y1, float $y2, float $x, string $label): string
    {
        return '<line x1="' . round($x, 1) . '" y1="' . round($y1, 1) . '" x2="' . round($x, 1) . '" y2="' . round($y2, 1) . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="0.8"/>'
            . $this->arrow($x, $y1, 0, -1) . $this->arrow($x, $y2, 0, 1) . $this->text($x + 6, ($y1 + $y2) / 2 + 3, $label, 'start');
    }

    /** Cover from above: outer diameter, optional bottom outlet (extra row "Bottenutlopp"), fits text. */
    private function round(array $v, array $extra): ?string
    {
        $outer = $this->n($v['outer_d'] ?? null);
        $fits = $this->n($v['fits_min'] ?? null);
        if (!$outer && !$fits) return null;
        $outlet = null;
        foreach ($extra as $r) {
            if (stripos((string) $r[0], 'bottenutlopp') !== false) { $outlet = $this->n($r[1]); }
        }
        $cx = 150; $cy = 104; $R = 68;
        $r2 = ($outlet && $outer && $outlet < $outer) ? $R * $outlet / $outer : null;
        $s = $this->open() . '<circle cx="' . $cx . '" cy="' . $cy . '" r="' . $R . '" fill="' . $this->c('surface') . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="1.6"/>';
        if ($r2) $s .= '<circle cx="' . $cx . '" cy="' . $cy . '" r="' . round($r2, 1) . '" fill="none" stroke="' . $this->c('sketch-hidden') . '" stroke-width="1" stroke-dasharray="4 3"/>';
        for ($i = -3; $i <= 3; $i++) {
            $s .= '<line x1="' . ($cx - 46) . '" y1="' . ($cy + $i * 12) . '" x2="' . ($cx + 46) . '" y2="' . ($cy + $i * 12) . '" stroke="' . $this->c('sketch-pattern') . '" stroke-width="5" stroke-linecap="round"/>';
        }
        if ($outer) $s .= $this->dimH($cx - $R, $cx + $R, $cy - $R - 10, 'Ø ' . Format::num($outer) . ' lock');
        if ($r2) $s .= $this->dimH($cx - $r2, $cx + $r2, $cy + $R + 18, 'Ø ' . Format::num($outlet) . ' bottenutlopp (streckad)');
        if ($fits) {
            $max = $this->n($v['fits_max'] ?? null);
            $range = ($max && $max != $fits) ? Format::num($fits) . ' till ' . Format::num($max) : Format::num($fits);
            $s .= $this->text($cx, 224, 'Passar brunn med invändigt mått Ø ' . $range, 'middle', '600', 10.5);
        }
        return $s . '</svg>';
    }

    /** Hatch or grating from above: outer frame and clear opening. */
    private function rect($ow, $ol, $iw, $il, string $outerLabel, string $innerLabel, bool $slats): ?string
    {
        $ow = $this->n($ow); $ol = $this->n($ol); $iw = $this->n($iw); $il = $this->n($il);
        if (!$iw && !$ow) return null;
        $iw = $iw ?: $ow; $il = $il ?: $iw;
        $ow = $ow ?: $iw; $ol = $ol ?: ($ow == $iw ? $il : $ow);
        $k = 150 / max($ow, $ol);
        $w = $ow * $k; $l = $ol * $k; $x = (300 - $w) / 2 - 18; $y = (230 - $l) / 2 + 6;
        $wi = $iw * $k; $li = $il * $k; $xi = $x + ($w - $wi) / 2; $yi = $y + ($l - $li) / 2;
        $s = $this->open();
        $s .= '<rect x="' . round($x, 1) . '" y="' . round($y, 1) . '" width="' . round($w, 1) . '" height="' . round($l, 1) . '" fill="' . $this->c('sketch-fill') . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="1.6"/>';
        $s .= '<rect x="' . round($xi, 1) . '" y="' . round($yi, 1) . '" width="' . round($wi, 1) . '" height="' . round($li, 1) . '" fill="' . $this->c('surface') . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="1"/>';
        if ($slats) {
            for ($i = 1; $i < 5; $i++) {
                $s .= '<line x1="' . round($xi + 48, 1) . '" y1="' . round($yi + $i * $li / 6, 1) . '" x2="' . round($xi + $wi - 10, 1) . '" y2="' . round($yi + $i * $li / 6, 1) . '" stroke="' . $this->c('sketch-pattern') . '" stroke-width="3"/>';
            }
        } else {
            for ($gx = $xi + 8; $gx < $xi + $wi - 4; $gx += 9) {
                $s .= '<line x1="' . round($gx, 1) . '" y1="' . round($yi + 6, 1) . '" x2="' . round($gx, 1) . '" y2="' . round($yi + $li - 22, 1) . '" stroke="' . $this->c('sketch-pattern') . '" stroke-width="3"/>';
            }
        }
        if ($ow != $iw) $s .= $this->dimH($x, $x + $w, $y - 12, Format::num($ow) . ' ' . $outerLabel);
        $s .= $this->dimH($xi, $xi + $wi, $yi + $li - 12, Format::num($iw) . ' ' . $innerLabel);
        if ($il) $s .= $this->dimV($yi, $yi + $li, $xi + 14, Format::num($il));
        if ($ol != $il) $s .= $this->dimV($y, $y + $l, $x + $w + 12, Format::num($ol));
        return $s . '</svg>';
    }

    /** Cable well from the side: inner length and height. */
    private function well(array $v): ?string
    {
        $L = $this->n($v['inner_l'] ?? null); $H = $this->n($v['height'] ?? null);
        if (!$L || !$H) return null;
        $k = 170 / max($L, $H * 1.2);
        $w = $L * $k; $h = $H * $k; $x = (300 - $w) / 2 - 10; $y0 = 196; $top = $y0 - $h; $t = 6;
        $s = $this->open();
        $s .= '<rect x="' . round($x, 1) . '" y="' . round($top, 1) . '" width="' . round($w, 1) . '" height="' . round($h, 1) . '" fill="' . $this->c('sketch-fill') . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="1.6"/>';
        $s .= '<rect x="' . round($x + $t, 1) . '" y="' . round($top, 1) . '" width="' . round($w - 2 * $t, 1) . '" height="' . round($h - $t, 1) . '" fill="' . $this->c('surface') . '" stroke="' . $this->c('sketch-ink') . '" stroke-width="1"/>';
        $s .= '<line x1="20" y1="' . round($top, 1) . '" x2="280" y2="' . round($top, 1) . '" stroke="' . $this->c('sketch-hidden') . '" stroke-width="0.8" stroke-dasharray="4 3"/>';
        $s .= $this->dimH($x + $t, $x + $w - $t, $top + $h / 2, Format::num($L) . ' invändigt');
        $s .= $this->dimV($top, $y0, $x + $w + 12, Format::num($H) . ' höjd');
        return $s . '</svg>';
    }

    /** Foundation from the side: base plate, body, top fixing. */
    private function plint(array $v): ?string
    {
        $H = $this->n($v['height'] ?? null); $B = $this->n($v['base_w'] ?? null);
        if (!$H || !$B) return null;
        $k = 170 / max($H, $B);
        $bw = $B * $k; $h = $H * $k; $cx = 140; $y0 = 200; $top = $y0 - $h;
        $plate = max(10, $h * 0.14); $cw = $bw * 0.36;
        $ink = $this->c('sketch-ink'); $fill = $this->c('sketch-fill');
        $s = $this->open();
        $s .= '<rect x="' . round($cx - $bw / 2, 1) . '" y="' . round($y0 - $plate, 1) . '" width="' . round($bw, 1) . '" height="' . round($plate, 1) . '" fill="' . $fill . '" stroke="' . $ink . '" stroke-width="1.6"/>';
        $s .= '<polygon points="' . round($cx - $bw * 0.3, 1) . ',' . round($y0 - $plate, 1) . ' ' . round($cx - $cw / 2, 1) . ',' . round($top + 8, 1) . ' ' . round($cx + $cw / 2, 1) . ',' . round($top + 8, 1) . ' ' . round($cx + $bw * 0.3, 1) . ',' . round($y0 - $plate, 1) . '" fill="' . $fill . '" stroke="' . $ink . '" stroke-width="1.6"/>';
        $s .= '<rect x="' . round($cx - $cw / 2 - 4, 1) . '" y="' . round($top, 1) . '" width="' . round($cw + 8, 1) . '" height="8" fill="' . $this->c('surface') . '" stroke="' . $ink . '" stroke-width="1.4"/>';
        $fix = Format::text($v['fixing'] ?? null);
        if ($fix) $s .= $this->text($cx - $cw / 2 - 10, $top + 7, $fix, 'end');
        $s .= '<line x1="20" y1="' . $y0 . '" x2="280" y2="' . $y0 . '" stroke="' . $this->c('sketch-hidden') . '" stroke-width="0.8" stroke-dasharray="4 3"/>';
        $s .= $this->dimH($cx - $bw / 2, $cx + $bw / 2, $y0 + 18, Format::num($B) . ' bottenmått');
        $s .= $this->dimV($top, $y0, $cx + $bw / 2 + 14, Format::num($H) . ' höjd');
        return $s . '</svg>';
    }
}
