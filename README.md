# Svenska Brunnslock, klikattava prototyyppi (P4a)

Kevyiden kaivonkansien ostopolku: etusivu, kategoria, tuote, ostoskori, kassa ja kiitos, sekä sisältösivut (kundservice, frakt, returer, om oss ja muut). Proto on vain ruotsiksi: suomenkieliset Fi-sivut poistettiin 4.12.2026 (Olli), ja ne jäävät vain canvakselle.

- Sivut ovat Claude Design -canvaksen artboardeja (`*.dc.html`).
- `support.js` ajaa ne selaimessa: `{{ }}`-reiät, `sc-for`, `sc-if`, `dc-import`, komponenttien tila, kaupan logiikka (ostoskori, rahti) ja canvaksen apufunktiot.
- Paikallisesti: `python3 -m http.server 4377` tässä kansiossa, avaa `http://localhost:4377/` (ohjaa sivulle `SvStartsida.dc.html`).

## Päivitys canvakselta

`tools/sync-from-canvas.sh <canvaksen project-kansio>` (tai `--dry`). Jokainen sivu yhdistetään kolmisuuntaisesti: pohja on canvaksen tila edellisessä synkassa (`tools/canvas-base/`, skripti päivittää sen), joten canvaksen muutokset tulevat protoon ja proton omat muutokset (esim. D24-kassa) säilyvät. Canvaksen `/_blob/`-osoitteet muutetaan paikallisiksi tiedostoiksi ja kaupan kuviksi. Fi-artboardit, pelkät kääreartboardit ja `SvEpost` (tulee `tools/build-epost.js`:stä) jätetään pois. Ratkaise mahdolliset ristiriitamerkit käsin ja kopioi ristiriitasivujen canvas-versio `tools/canvas-base/`-kansioon, sitten commit ja push.

## Tuotedata

`python3 tools/build-catalog.py` tekee `catalog.js`:n ja `catalog-product.js`:n. Pohjana on master-xlsx (hinnat, SKU, kategoriat, tekstit, kuvat, dokumentit), jonka päälle tulee Google Sheet "SB granskning (yksi totuus)": nimet, Köp/Offert, belastningsklass, materiaali, paino, Antal per pall, Säljs per, mitat, storleksfamilj, fraktprofil ja Flytta eller inte. Sheetin välilehdet ovat kansiossa `tools/sheet/` (päivitä vienti ennen ajoa). Ajo kirjoittaa `tools/sheet/RAPORTTI.md`:n: mitä Sheetistä tuli, mitä muuttui ja mitä ei näytetä protossa.

## Kommentit

`comments.js` on kommentointikerros (sama malli kuin Finmatecin protossa). `support.js` lataa sen jokaiselle sivulle, joten canvas-synkka ei poista sitä. Paina Kommentoi tai C, klikkaa kohtaa ja kirjoita; ketjuun voi vastata ja sen voi ratkaista. `?kommentit=0` piilottaa kerroksen. Säilö asetetaan yhdellä rivillä `support.js`:ssä (`SBC_REMOTE`): tyhjä `endpoint` tallentaa vain tähän selaimeen, WP:n osoite jaettuun säilöön. Päätös 4.12.: uusi WP-asennus, lisäosa `tools/wp-plugin/sb-proto-comments.php`, pystytysohje [docs/kommentit-wp.md](docs/kommentit-wp.md).

## Testit

`node tests/freight.test.js`, `node tests/listing.test.js`, `node tests/fraktlabbet-compare.js`.

Hinnat, mitat ja rahdit ovat esimerkkejä.
