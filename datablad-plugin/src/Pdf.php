<?php
namespace SB\Datablad;

/**
 * HTML to PDF with mPDF (composer require mpdf/mpdf). Fonts come from the tokens: font.heading.file,
 * font.body.file and font.body.file_bold, TTF files in the plugin's fonts folder. A missing file falls back to
 * font.pdf_fallback (DejaVu Sans, shipped with mPDF), so a token change never breaks generation.
 */
final class Pdf
{
    /** The template puts this where page 2 starts (Skötselråd that does not fit on page 1). */
    const PAGE_BREAK = '<!--sb-datablad-page-->';

    /** Page count of the last render. More than the sheet asked for means the content ran over. */
    public static int $pages = 0;
    /** Pages the last render was meant to have: 1, or 2 when Skötselråd is on its own page. */
    public static int $wanted = 1;
    /** Where the flowing content of page 1 of the last render ended, mm from the top of the page. */
    public static float $bottom = 0.0;
    /** The same for page 2 (0 when there is none). */
    public static float $bottom2 = 0.0;

    /**
     * How far the last render ran over, in mm: 0 when the sheet is one page and its flowing content ends above
     * the bottom block (QR code 22 mm high, space.more-bottom above the page edge).
     */
    public static function over(Tokens $tk): float
    {
        $limit = 297 - Renderer::mm((string) $tk->get('space.more-bottom', '25mm'), 25) - 22;
        $over = max(0.0, round(self::$bottom - $limit, 1));
        // page 2 has only the footer at the bottom
        $limit2 = 297 - Renderer::mm((string) $tk->get('space.footer-inset', '6mm'), 6) - Renderer::mm((string) $tk->get('space.footer-height', '14mm'), 14) - 4;
        $over = max($over, round(self::$bottom2 - $limit2, 1));
        return self::$pages > self::$wanted ? max(1.0, $over) : $over;
    }

    public static function available(): bool
    {
        return class_exists('\Mpdf\Mpdf');
    }

    /**
     * The finished data sheet of one product: [pdf, product array as it was rendered].
     *
     * Without Skötselråd this is one render. With it, the place is decided by measuring (John 10.12.: preferably
     * one A4 page, two if needed): Skötselråd is tried on page 1 with normal rows, then dense rows, then dense
     * rows and a smaller photo, and the first render whose content ends above the bottom block is used. If none
     * fits it gets page 2 and page 1 is laid out as if there were no Skötselråd. At most four renders.
     */
    public static function sheet(Renderer $r, array $p, Tokens $tk, string $pluginDir, string $tempDir): array
    {
        $title = 'Datablad ' . $p['name'];
        unset($p['care_page'], $p['level']);
        if ($r->view($p)['care_page'] === 0) return [self::render($r->html($p, 'mpdf'), $tk, $pluginDir, $tempDir, $title), $p];

        $alone = $r->view(['care' => ''] + $p)['fit']['level'];   // what page 1 needs without Skötselråd
        for ($level = min($alone, 3); $level <= 2; $level++) {
            $try = ['care_page' => 1, 'level' => $level] + $p;
            $pdf = self::render($r->html($try, 'mpdf'), $tk, $pluginDir, $tempDir, $title);
            if (self::over($tk) <= 0) return [$pdf, $try];
        }
        $two = ['care_page' => 2, 'level' => $alone] + $p;
        return [self::render($r->html($two, 'mpdf'), $tk, $pluginDir, $tempDir, $title), $two];
    }

    public static function render(string $html, Tokens $tk, string $pluginDir, string $tempDir, string $title): string
    {
        $cfg = (new \Mpdf\Config\ConfigVariables())->getDefaults();
        $fontCfg = (new \Mpdf\Config\FontVariables())->getDefaults();
        $fontdata = $fontCfg['fontdata'];
        $dirs = $cfg['fontDir'];

        foreach (['heading', 'body'] as $f) {
            $family = strtolower(str_replace(' ', '', (string) $tk->get("font.$f.family", '')));
            $regular = (string) $tk->get("font.$f.file", '');
            $bold = (string) $tk->get("font.$f.file_bold", '') ?: $regular;
            if ($family === '' || $regular === '' || !is_file($pluginDir . '/' . $regular)) continue;
            $dirs[] = dirname($pluginDir . '/' . $regular);
            $fontdata[$family] = ['R' => basename($regular), 'B' => is_file($pluginDir . '/' . $bold) ? basename($bold) : basename($regular)];
        }

        $mpdf = new \Mpdf\Mpdf([
            'mode' => 'utf-8', 'format' => 'A4',
            'margin_left' => 0, 'margin_right' => 0, 'margin_top' => 0, 'margin_bottom' => 0, 'margin_header' => 0, 'margin_footer' => 0,
            'fontDir' => array_unique($dirs), 'fontdata' => $fontdata,
            'default_font' => (string) $tk->get('font.pdf_fallback', 'dejavusans'),
            'tempDir' => $tempDir, 'img_dpi' => 96,   // 96 on purpose: with another value mPDF scales SVG text and SVG shapes differently
             'autoPageBreak' => false, 'shrink_tables_to_fit' => 1,
        ]);
        $mpdf->SetTitle($title);
        $mpdf->SetAuthor('Svenska Brunnslock AB');
        // one WriteHTML per page, so that the end of the flowing content can be measured on each
        $parts = explode(self::PAGE_BREAK, $html);
        self::$wanted = count($parts);
        self::$bottom2 = 0.0;
        $mpdf->WriteHTML($parts[0]);
        self::$bottom = count($mpdf->pages) > 1 ? 297.0 : (float) $mpdf->y;
        if (isset($parts[1])) {
            $mpdf->AddPage();
            $mpdf->WriteHTML($parts[1]);
            self::$bottom2 = (float) $mpdf->y;
        }
        self::$pages = count($mpdf->pages);
        return $mpdf->Output('', 'S');
    }
}
