<?php
namespace SB\Datablad;

/**
 * HTML to PDF with mPDF (composer require mpdf/mpdf). Fonts come from the tokens: font.heading.file,
 * font.body.file and font.body.file_bold, TTF files in the plugin's fonts folder. A missing file falls back to
 * font.pdf_fallback (DejaVu Sans, shipped with mPDF), so a token change never breaks generation.
 */
final class Pdf
{
    /** Page count of the last render. The sheet must be 1 page: more means the content ran over. */
    public static int $pages = 0;
    /** Where the flowing content of the last render ended, mm from the top of the page. */
    public static float $bottom = 0.0;

    /**
     * How far the last render ran over, in mm: 0 when the sheet is one page and its flowing content ends above
     * the bottom block (QR code 22 mm high, space.more-bottom above the page edge).
     */
    public static function over(Tokens $tk): float
    {
        $limit = 297 - Renderer::mm((string) $tk->get('space.more-bottom', '25mm'), 25) - 22;
        $over = max(0.0, round(self::$bottom - $limit, 1));
        return self::$pages > 1 ? max(1.0, $over) : $over;
    }

    public static function available(): bool
    {
        return class_exists('\Mpdf\Mpdf');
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
        $mpdf->WriteHTML($html);
        self::$pages = count($mpdf->pages);
        self::$bottom = (float) $mpdf->y;
        return $mpdf->Output('', 'S');
    }
}
