# SB Datablad (prototype 0.4.0, 11.12.2026)

**Reference, not the production plugin.** Oskar built the real plugin as `sb-datasheets` in
the project's WordPress repository (10.12.) on the native product fields. This prototype stays as the reference for what
each product group shows (`config/families.php`), the dimension sketches (`src/Sketch.php`), the number formats
(`src/Format.php`), the one page rule (`Renderer::fit`, `Pdf::over`) and Malin's values as tokens (`tokens.json`).
Ten sheets made with mPDF, one per product group, are in `examples/`, plus two with a placeholder Skötselråd text
(one page, two pages).

WordPress plugin for Svenska Brunnslock. Makes a one-page A4 data sheet (PDF) for every product from its
WooCommerce fields. The plan and the decisions behind it are in Genero's project folder, not in this repository.

## What it does

- Fixed URL `{product permalink}datablad/`. The PDF is served inline with the filename `Datablad-{SKU}-{slug}.pdf`
  and a `Link: rel="canonical"` header to the product page. The URL never changes; the product page link adds
  `?v={edition}` (`sb_datablad_url($id)`).
- On product save the sheet goes to the Action Scheduler queue (`sb_datablad_generate`). It is regenerated only if the
  printed content or the look changed. The edition goes up only when the content changed.
- Files: `wp-content/uploads/sb-datablad/{sku}.pdf`.
- Admin (Swedish): Datablad box on the product page (edition, missing fields, preview, open PDF, make again, hide),
  a Datablad column and the filters "Saknar fält", "För långt för en sida" and product group in the product list,
  and WooCommerce > Datablad for company details and design tokens.

## Files

| File | What |
|---|---|
| `tokens.json` | Design tokens: colours, fonts, sizes, spacing, logo. The only place for the look. |
| `templates/datablad.css` | Sheet CSS. Every value is a token, `{{color.ink}}`. Block, table and absolute position only. |
| `templates/datablad.php` | Sheet markup. |
| `config/fields.php` | Field key to WooCommerce source (core, `pa_` attribute, meta). Change field names here. |
| `config/families.php` | Per data group (`sb_data_group`): key facts, Teknisk data rows, required fields, sketch. |
| `config/company.php` | SB's details, overridable in admin. |
| `src/Renderer.php` | Product array to HTML. No WordPress, runs in the preview tool too. One-page fit rule. |
| `src/Format.php`, `src/Sketch.php` | Value formatting (Swedish numbers, units), dimension sketches as SVG. |
| `src/Source.php` | WooCommerce product to product array. |
| `src/Plugin.php`, `src/Admin.php` | WordPress hooks, queue, URL, admin. |
| `src/Pdf.php`, `src/Qr.php` | mPDF and QR code wrappers. `Pdf::over()` measures the one page rule in the finished PDF. `Pdf::sheet()` makes the finished sheet and decides by measuring whether Skötselråd fits on page 1. |
| `tools/pdf.php` | Real PDFs with mPDF without WordPress, for chosen product ids. |
| `fonts/`, `assets/` | Font files with their licences, logo SVGs. |
| `tools/` | Preview and check without WordPress (below). Not needed on the server. |

## Install

```
composer install --no-dev      # mpdf/mpdf ^8.2, chillerlan/php-qrcode ^5
```

The fonts are in `fonts/` (Hanken Grotesk ExtraBold, Barlow Regular and SemiBold, both OFL, licence texts beside
them) and the logo in `assets/` (`logo.svg` for white, `logo-gold.svg` for dark backgrounds, both from Malin's
canvas). `tokens.json` points to them. Without a font file mPDF uses DejaVu Sans. Activate the plugin (it flushes
rewrite rules). `vendor/` is about 95 MB, mostly mPDF's own fonts: install it on the server, do not commit it.

ACF: the plugin registers its own fields (data group, Övriga tekniska uppgifter repeater, Monteringsanvisning,
Måttritning). The repeater needs ACF PRO. If F03 already has these fields, set `define('SB_DATABLAD_ACF', false);`.
All other product fields are F03's; their names are mapped in `config/fields.php`.

## Changing the design tokens

The look is only in `tokens.json`. Since 9.12. it holds Malin's design "Svenska Brunnslock: Lugn med färg"
(her design canvas, artboard 4 Produktsida): Hanken Grotesk and Barlow, blue #134270, navy
#0C2B4B headings, filled pill chips, semibold values, a rounded blue footer. Colours, fonts, weights and radii are
hers; the pt and mm sizes are our translation to A4. Two things differ from her web page on purpose:
`color.surface-image` is white, because product photos have white backgrounds and mPDF has no blend mode, and the
sizes in pt and mm. The logo (`logo.file`, `assets/logo.svg`) is her SVG from the canvas, unchanged.

If her tokens change there are two ways:

1. **New defaults:** replace the values in `tokens.json` and deploy. Missing keys break nothing: `Tokens::fill` stops
   with the token's name if the CSS refers to a token that is not in the file.
2. **Without a deploy:** WooCommerce > Datablad > Design tokens. Paste only the changed values as JSON, save a draft,
   preview it on a test product, then publish. Publishing regenerates every sheet in the background; editions stay.
   The JSON is validated (known keys, `#rrggbb` colours, sizes in pt, mm or px).

New fonts: add the TTF files to `fonts/` and set `font.heading.family`, `font.heading.file` and so on.
A logo: set `logo.file` (SVG or PNG in the plugin folder); otherwise `logo.text` is shown as a wordmark.

Try a token file without WordPress:

```
php tools/preview.php --tokens=tools/tokens-example.json --only=1324,13605 --out=/tmp/sb-tokens
```

`tools/tokens-example.json` is the prototype's old black and white look (Archivo, Inter) as an override file. It is
only there to show that one file changes every sheet.

```
php tools/preview.php --only=1324   # back to tokens.json
```

## Preview and check without WordPress

```
node tools/export-proto.js     # the prototype's 553 products -> tools/proto-products.json
php tools/preview.php          # tools/out/{id}.html, one A4 page each, and tools/out/index.html
sh tools/check.sh              # headless Chrome: does Teknisk data reach the bottom block? -> overflow.txt
```

Print a sheet to PDF the way a browser does: open `tools/out/{id}.html` in Chrome, Print, margins none.

## Rules

- A row with an empty value is left out, a group with no rows is left out. No "n/a", no empty rows.
- Key facts: the first four with a value, per data group.
- Övriga tekniska uppgifter rows go to the end of their group.
- Every product has its group's fields filled at launch (Olli 7.12.). A missing one is only an admin warning.
- One page: `Renderer::fit` picks normal, dense rows, dense rows with a smaller photo, or that without the lead
  text. It reads row heights, photo height and the bottom block from the tokens, so it follows a token change. If even that is too long, the sheet is made and admin shows "För långt för en sida".
- Old PDF data sheets are not used (Olli 7.12.).
- Skötselråd is part of every sheet (John, SB, 10.12.). See the next section.

## Skötselråd (John, SB, 10.12.)

John's answer to the example sheet: "We also need Skötselråd to be in the product data sheet. I think it is
required. It can be two pages if need but preferably one A4 page."

- **Field.** One plain text per product: `care` in the product array. In WordPress `Source` reads the product's
  `_sb_care_instructions` and, when that is empty, the product group's text in the option
  `sb_group_care_instructions`. These are the names in Oskar's product model (genero-woocommerce).
- **Text format.** One paragraph per line. A line that starts with "- " is a list item. No HTML.
- **Empty.** No text: no Skötselråd section, as with every other empty field. The product is then listed under
  "Saknar fält" (`Renderer::missing`), because the text is required.
- **Place.** After Teknisk data on page 1, full width, heading as Teknisk data.
- **One page first.** `Pdf::sheet()` renders and measures. It tries Skötselråd on page 1 with normal rows, then
  dense rows, then dense rows and a smaller photo and sketch. The first that ends above the bottom block is used.
- **Two pages if needed.** If none fits, Skötselråd gets page 2 (same top bar and footer, product name, "Sida 2
  av 2") and page 1 is laid out as if there were no Skötselråd, with the line "Skötselråd: se sida 2." by the QR
  code. The lead text is never dropped to make room for Skötselråd.
- **Content.** There is no Skötselråd text in today's product data, old PDFs or product descriptions (checked
  11.12.). SB writes it. `tools/care-test-short.txt` and `tools/care-test-long.txt` are placeholder texts for
  layout tests only: `php tools/pdf.php --only=1324 --care=tools/care-test-short.txt`.
- **Tested 11.12.** with eight products of different groups: without text all are one page as before; with the
  short placeholder (one paragraph and three list items) six stay on one page and the two heaviest get page 2;
  with the long one (15 blocks) all get page 2.

## mPDF: what the template does for it (tested 10.12. with mPDF 8.3.2, PHP 8)

Real PDFs without WordPress: `php tools/pdf.php --only=1324,16012` writes `tools/out-pdf/{id}.pdf` and prints the
page count and where the content ends. Fifteen products of all groups were made this way (heaviest, longest name,
quote product, no sketch, six load classes): all one page, fonts embedded, same look as the browser preview.
A full run of all products has not been done yet (Olli 10.12.: not yet).

The first mPDF run looked wrong in six ways. These are the fixes, keep them when changing the template:

- **Font weight:** mPDF knows only normal and bold. `Renderer::html` turns weights of 600 and up into bold for mPDF,
  which is the token's `file_bold` font.
- **Image sizes:** no max-width or max-height. `Renderer::forMpdf` reads the photo's pixel size and writes width
  and height in mm as an inline style. The sketch gets its size the same way.
- **Rounded boxes:** border-radius works on block elements only, and a block inside a table cell loses its border.
  Photo and sketch are therefore two floated divs, each with a table inside only for vertical centring.
- **Pill chips:** an inline span cannot be rounded. For mPDF each chip is a small SVG image (`Renderer::chipImage`),
  text centred, width estimated from the character count. The browser preview keeps the span.
- **Tables do not inherit:** colour, font size and padding of the footer sit on its cells. Group headings (Mått,
  Utförande) are rows of the spec table, not divs. The dense and compact classes sit on the table and the cell
  themselves (`spec-dense`, `mc-compact`), because mPDF does not follow a class from the sheet down into a table.
- **SVG text size:** keep `img_dpi` at 96 in `Pdf::render`. With another value mPDF scales SVG text and SVG shapes
  differently (text came out 1.5 times too big at 150).

One page is now measured in the PDF itself: `Pdf::over()` (page count and where the flowing content ends) is what
the plugin stores as `_sb_datablad_over`. `Renderer::fit` still chooses the density before rendering. Its estimate
was calibrated in Chrome and is a little pessimistic for mPDF (the heaviest sheet ends 26 mm above the bottom block).

## Not tested yet

- The WordPress parts (`Plugin`, `Admin`, `Source`) have only been syntax checked, not run in WordPress.
- All 553 prototype products with mPDF (only 15 so far), and the Chrome measurement of all 553 after the template
  changes of 10.12. (the 15 test products fit).
- Product photos are fetched over HTTP in `tools/pdf.php`; in WordPress `Source` gives the local file path.
