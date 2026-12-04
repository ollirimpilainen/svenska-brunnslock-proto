# Proton kommentit WordPressiin: tarkistuslista

Päätös 4.12.2026 (Olli): kommentointi tehdään samalla tavalla kuin Finmatecissa. **Tila 4.12.2026: käytössä.** Sivusto on luotu, lisäosa 1.2 on aktiivinen ja `support.js` osoittaa siihen (tarkistuslistan kohdat 1 ja 7 sekä 10 on tehty, valinnaisia kohtia 8 ja 9 ei ole otettu käyttöön). Hitaus on korjattu lisäosassa 1.3, ks. loppu. Asiakas kommentoi protoa suoraan sivuilla ilman kirjautumista, ja kommentit tallentuvat omalle tyhjälle WordPress-sivustolle Kinstassa, erillään asiakasprojektin ympäristöistä. Ympäristösiirrot eivät siksi pyyhi kommentteja. Siihen asti proto tallentaa kommentit selaimen localStorageen, eli jokainen näkee vain omansa.

## Malli: Finmatec

| | Finmatec | Svenska Brunnslock |
|---|---|---|
| Kinsta-sivusto | `finmatec-proto` (Genero Oy Ab, Tukholma, 18.11.2026) | `svenska-brunnslock-proto` (Genero Oy Ab, Tukholma, 4.12.2026) |
| Osoite | `https://finmatecproto.kinsta.cloud` | `https://svenskabrunnslockproto.kinsta.cloud` |
| Rajapinta | `/wp-json/fmc/v1/comments` | `/wp-json/sbc/v1/comments` |
| Lisäosa | `finmatec-proto-comments.php` 1.2 | `sb-proto-comments.php` 1.2 (`tools/wp-plugin/`, valmis zip) |
| Projekti | `finmatec-every-kilo` | `svenska-brunnslock-proto` |
| Hallinnassa | "Proton kommentit" | "Proton kommentit", samat sarakkeet |

Etuliite (`sbc_`) ja reitti (`sbc/v1`) ovat SB:n omat, joten lisäosat eivät sekoitu, vaikka ne olisivat samassa WP:ssä.

## Tarkistuslista (tehty 4.12.2026, jää ohjeeksi uudelleenasennukseen)

1. **Luo sivusto.** MyKinsta, Sites, Add site, uusi WordPress-asennus. Omistaja Genero Oy Ab, konesali Tukholma kuten Finmatecilla. Sivuston nimi `svenska-brunnslock-proto` (Finmatecin kaava: asiakkaan nimi ja `-proto`). Finmatecin `finmatec-proto` sai osoitteen `finmatecproto.kinsta.cloud`, joten odotettu osoite on `svenskabrunnslockproto.kinsta.cloud`. Käytä sitä osoitetta, jonka MyKinsta näyttää. Tyhjä WordPress riittää: ei teemaa, ei sisältöä, ei WooCommercea.
2. **Lataa lisäosa.** WP:n hallinta, Lisäosat, Lisää uusi, Lataa lisäosa: `tools/wp-plugin/sb-proto-comments.zip`, Asenna nyt, Ota käyttöön. Valikkoon tulee kohta "Proton kommentit".
3. **Kestolinkit.** Asetukset, Kestolinkit: "Artikkelin nimi", tallenna. (Mikä tahansa muu kuin "Tavallinen" käy.)
4. **Aikavyöhyke.** Asetukset, Yleiset, Aikavyöhyke: Helsinki. Muuten hallinnan kellonajat ovat UTC-aikaa.
5. **Hakukoneet pois.** Asetukset, Lukeminen: rasti kohtaan "Estä hakukoneita indeksoimasta tätä sivustoa".
6. **Välimuisti.** Finmatecin sivustolla Kinstan välimuisti ohittaa wp-jsonin itsestään (`x-kinsta-cache: BYPASS`), joten poikkeusta ei tarvittu. Tarkista sama: aja tämä kahdesti. Rivillä `x-kinsta-cache` pitää lukea `BYPASS` (tai `MISS`), ei `HIT`. Jos lukee `HIT`, lisää MyKinstassa (sivusto, Caching) poikkeus polulle `/wp-json/sbc/` tai pyydä se Kinstan tuelta.
   ```bash
   curl -s -D - -o /dev/null "https://svenskabrunnslockproto.kinsta.cloud/wp-json/sbc/v1/comments?project=svenska-brunnslock-proto&page=testi" | grep -i -E "^HTTP|cache"
   ```
7. **Sallitut osoitteet (`SBC_ORIGINS`).** Ei toimenpiteitä: oletus `https://ollirimpilainen.github.io,http://localhost:4377` kattaa nykyisen proton. Vain jos proto siirtyy muualle, lisää `wp-config.php`:hen (SFTP: MyKinsta, sivusto, Info) ennen riviä "That's all, stop editing":
   ```php
   define('SBC_ORIGINS', 'https://ollirimpilainen.github.io,http://localhost:4377,https://<uusi-osoite>');
   ```
8. **Tunnus (`SBC_TOKEN`), valinnainen.** Finmatecilla tunnusta ei käytetä. Proton koodi on julkinen, joten tunnus suojaa vain satunnaisilta boteilta. Jos se otetaan käyttöön: `openssl rand -hex 24`, rivi `define('SBC_TOKEN', '<merkkijono>');` `wp-config.php`:hen ja sama arvo proto-sessiolle (`SBC_REMOTE`-rivin `token`).
9. **Tunnukset kommenttien lukijoille.** Käyttäjät, Lisää uusi, rooli **Toimittaja** (Editor) riittää lukemaan ja poistamaan kommentteja. Ylläpitäjä vain lisäosaa hoitavalle. Kommentoijat eivät tarvitse tunnuksia.
10. **Tarkista ja kerro osoite.** Tämän pitää palauttaa `{"ok":true,"comments":[]}`:
    ```bash
    curl -s "https://svenskabrunnslockproto.kinsta.cloud/wp-json/sbc/v1/comments?project=svenska-brunnslock-proto&page=testi"
    ```
    Kerro sitten proto-sessiolle rajapinnan osoite (`https://<sivusto>/wp-json/sbc/v1/comments`). Se vaihtaa rivin, kokeilee kommentin lisäyksen livenä ja pushaa.

## Vaihto protossa (proto-sessio tekee)

Finmatecilla säilö on kaksi riviä tiedostossa `comments_config.js` (`store: 'rest'`, `url`). SB:llä sama on yksi rivi `support.js`:ssä:

```js
var SBC_REMOTE = { endpoint: 'https://svenskabrunnslockproto.kinsta.cloud/wp-json/sbc/v1/comments', project: 'svenska-brunnslock-proto', token: '' };
```

Tyhjä `endpoint` = selain, asetettu = WP. `comments.js` hyväksyy myös Finmatecin nimet (`store: 'rest'`, `url`). Vaihdon jälkeen: lisää testikommentti protossa, katso että se näkyy hallinnassa kohdassa "Proton kommentit", ja poista se sieltä.

## Miten kommentointi toimii (sama kuin Finmatecissa)

- Kerroksen tekstit ovat ruotsiksi (4.12.2026), koska asiakas on ruotsalainen. WP:n hallinta on suomeksi.
- Palkki oikeassa alakulmassa: "Kommentera" päälle (tai näppäin C), klikkaus jättää numeroidun pinnin, pinnistä aukeaa ketju (vastaus "Svara" ja "Markera som löst"). Nimi ("Ditt namn") kysytään kerran ja jää selaimeen. Ratkaistut ovat piilossa, kunnes valitsee "Visa lösta".
- Pinni kiinnittyy sisältöelementtiin (otsikko, kappale, kortti, kuva), joten se osuu samaan kohtaan eri leveyksillä ja mobiilissa. Jos elementtiä ei löydy, pinni on likimääräinen.
- Uudet kommentit haetaan 20 sekunnin välein, kun ketju ei ole auki.
- Hallinnassa "Proton kommentit": sarakkeet sivu, kirjoittaja, kommentti vastauksineen, vastauksia, tila (Auki tai Ratkaistu), aika. Poisto vain hallinnasta (roskakori).

SB:n kerroksessa on lisäksi mobiilin alapaneeli ja "Siirry seuraavaan avoimeen kommenttiin". Ne eivät muuta yllä olevaa käytöstä.

## Erot Finmatecin lisäosaan (korjauksia, jotka Finmatec myös tarvitsisi)

SB:n 1.2 on Finmatecin 1.2 samalla REST-sopimuksella ja samalla hallintanäkymällä, mutta oikeaa WordPressia vasten testatessa löytyi vikoja, jotka ovat myös Finmatecin lisäosassa:

- WP:n tekstisuodatin muuttaa `&` muotoon `&amp;` ja poistaa tekstin `<`-merkin jälkeen. SB tallentaa datan metakenttään ja tekstin sellaisenaan.
- Jos sivuavaimessa on `&`, vastaus ja ratkaisu eivät löydä kommenttia. SB hakee metasta, ei otsikosta.
- Sama lisäys uudelleen (esim. verkkovirheen jälkeen) nollaa vastaukset. SB palauttaa tallessa olevan.
- Rajoitin: Finmatecilla 60 kirjoitusta tunnissa per IP, SB:llä 300 (`SBC_RATE_LIMIT`), koska asiakkaan toimisto jakaa yhden IP:n.
- Kerroksessa: epäonnistunut tallennus palauttaa tekstin lomakkeelle, eikä tallentamaton pinni jää näkyviin. Finmatecin virheteksti "kommentti jäi selaimeen" ei pidä paikkaansa.
- Lisäksi: CORS vain lisäosan reitille, GET-vastaus `no-store`, hallinnasta ei voi luoda tyhjiä kommentteja.

## REST-sopimus (sama kuin Finmatecilla)

- `GET ?project=svenska-brunnslock-proto&page=<sivuavain>` palauttaa `{ ok: true, comments: [...] }`.
- `POST`, runko JSON, Content-Type `text/plain` (ei esikyselyä):
  - `{ action: 'add', project, page, comment: { id, anchor, sx, sy, el: { t, k, i }, ex, ey, mode, author, text, created } }`
  - `{ action: 'reply', project, page, id, reply: { author, text, created } }`
  - `{ action: 'resolve', project, page, id, resolved: true | false }`
  - `token`, jos `SBC_TOKEN` on asetettu.
- Vastaus `{ ok: true, comment }` tai `{ ok: false, error }`: 400 tyhjä tai virheellinen, 403 tunnus, 404 ei löydy, 429 liikaa kirjoituksia.
- Sivuavain on sivun tiedostonimi ja kysely (`SvSortiment.dc?kat=lock`), tuotesivulla `SvProdukt.dc/<tuotteen polku>`.

## Testattu 4.12.2026

Oikea WordPress 7.1.5 (PHP 8.6, SQLite) tällä koneella, vain localhost. Lisäosa 1.2 asennettu zipistä samalla tavalla kuin hallinnan "Lataa lisäosa".

- Rajapinta: lisäys, vastaus, ratkaisu ja uudelleenavaus, haku, sivujen ja projektien erottelu, sivuavaimet joissa åäö, `%20`, `&` ja lainausmerkit, teksti jossa `& < > " '`, emoji ja rivinvaihdot, virheet (400, 404), tunnus (puuttuva, väärä, oikea), rajoitin (raja ylittyy oikeassa kohdassa, myös säädetyllä rajalla 5), CORS (sallittu, kielletty, esikysely), muun WP:n REST:n CORS ennallaan.
- Selaimessa protosta (työpöytä ja 375 px): kommentti, vastaus ja ratkaisu tallentuvat WP:hen ja säilyvät uudelleenlatauksessa. Nimi kysytään vain ensimmäisellä kerralla. Kielletty osoite estyy, ja osoitteesta http://localhost:4377 kirjoitus menee läpi. Epäonnistunut tallennus (403) näyttää virheen ja palauttaa tekstin. Selaintila (localStorage) toimii kuten ennen.
- Hallinta: valikko "Proton kommentit", tekstit oikein (`<tag>`, `&`, åäö).

Tunnettu raja: jos kaksi ihmistä vastaa samaan ketjuun samalla sekunnilla, toinen vastaus voi jäädä tallentumatta. Protokommentoinnissa riski on pieni.

## Kinsta-sivusto 4.12.2026

- Luotu MyKinstassa 4.12.2026 (Ollin hyväksyntä). WordPress 7.1.5, PHP 8.5, Tukholma. CDN ja Edge Caching ovat Kinstan oletuksena päällä. Rajapinta ohittaa välimuistin itsestään (`x-kinsta-cache: BYPASS`, `cache-control: no-store`), joten poikkeusta ei tarvittu.
- MyKinstan "Log in to WP Admin" ei kirjannut sisään uudella sivustolla. Olli kirjautui salasanan palautuksen kautta. Salasana on Ollilla, ei tässä repossa.
- Asetukset: kestolinkit `/%postname%/`, aikavyöhyke Europe/Helsinki, hakukoneet estetty. Tunnusta (`SBC_TOKEN`) ei ole asetettu, eikä lukijatunnuksia ole luotu.
- Livetesti 4.12.2026 osoitteesta `http://localhost:4377`: lisäys, vastaus, ratkaisu ja haku toimivat, ja teksti `& <tag> åäö` säilyy. Vieras osoite ei saa CORS-lupaa. Hallinnan "Proton kommentit" näyttää kommentin oikein Helsingin ajassa. Testikommentti siirrettiin roskakoriin.
- GitHub Pages 4.12.2026 (commit 8d3bb74): kommentti kirjoitettu localhostissa, vastaus ja ratkaisu Pagesissa Chromella. Kaikki säilyivät uudelleenlatauksessa ja näkyivät toisessa selaimessa. Testikommentti siirrettiin roskakoriin. Samassa commitissa `comments.js` hylkää haun, joka alkoi ennen tallennusta tai sen aikana, eikä ajastettu haku käynnisty, kun edellinen on kesken. Hitaalla palvelimella juuri lisätty pinni katosi muuten hetkeksi.
- **Hitaus korjattu 4.12.2026 (lisäosa 1.3).** Kaikki WordPressin läpi kulkevat pyynnöt kestivät noin 20 sekuntia. Syy mitattiin väliaikaisella lisäosalla: Kinstan Vulnerability protection (Patchstack, Kinstan mu-plugin) hakee WordPressin käynnistyksessä sääntöjä osoitteesta `api.patchstack.com/api/get-rules/3`, ja palvelu vastasi vasta 20 sekunnin jälkeen virheellä 504. Kinstan ohjeen mukaan suojausta ei voi kytkeä pois MyKinstasta. Lisäosa 1.3 antaa Patchstack-haulle 3 sekunnin aikarajan (`SBC_PATCHSTACK_TIMEOUT`), ja epäonnistumisen jälkeen hakua ei yritetä tuntiin (`SBC_PATCHSTACK_BACKOFF`). Suojaus pysyy päällä, ja kun Patchstack vastaa, mikään ei muutu. Nyt kommenttipyyntö kestää noin 0,1 sekuntia. Kerran tunnissa yksi pyyntö voi kestää 3 sekuntia niin kauan kuin Patchstack ei vastaa. Varsinainen korjaus kuuluu Kinstalle, ja tukiviesti on kansiossa `docs/kinsta-tuki-patchstack.md`. Livetesti Pagesissa: haku 75 ms, tallennus 89 ms, kommentti näkyi toisessa selaimessa, ja testikommentti siirrettiin roskakoriin.
