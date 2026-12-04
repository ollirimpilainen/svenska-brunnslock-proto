# Proton kommentit WordPressiin: tarkistuslista

Päätös 4.12.2026 (Olli): asiakkaan kommentit tallennetaan uuteen WP-asennukseen. Siihen asti proto tallentaa kommentit selaimen localStorageen, eli jokainen näkee vain omansa.

Kaikki koodi on valmiina ja testattu oikeaa WordPressia vasten (ks. loppu). Pystytys on alla oleva lista, ja vaihto protossa on yksi rivi.

## Tarkistuslista (Olli tai Genero Care, Kinsta)

1. **Luo sivusto.** MyKinsta, Sites, Add site, uusi WordPress-asennus. Konesali Euroopasta. Tyhjä WordPress riittää: ei teemaa, ei sisältöä, ei WooCommercea. Kinsta antaa HTTPS-osoitteen (esim. `https://<nimi>.kinsta.cloud`), ja HTTPS on pakollinen.
2. **Lataa lisäosa.** WP:n hallinta, Lisäosat, Lisää uusi, Lataa lisäosa. Valitse `tools/wp-plugin/sb-proto-comments.zip`, Asenna nyt, Ota käyttöön. Valikkoon tulee kohta "SB-proton kommentit".
3. **Kestolinkit.** Asetukset, Kestolinkit: valitse "Artikkelin nimi" ja tallenna. (Mikä tahansa muu kuin "Tavallinen" käy.)
4. **Aikavyöhyke.** Asetukset, Yleiset, Aikavyöhyke: Helsinki. Muuten hallinnan kellonajat näkyvät UTC-aikana.
5. **Hakukoneet pois.** Asetukset, Lukeminen: rasti kohtaan "Estä hakukoneita indeksoimasta tätä sivustoa".
6. **Välimuistin poikkeus.** MyKinsta, sivusto, Caching: lisää poikkeus polulle `/wp-json/sbc/` (jos Edge Caching on päällä, sama poikkeus sinne). Jos poikkeusta ei voi lisätä itse, pyydä Kinstan tuelta. Lisäosa lähettää lisäksi otsakkeen `Cache-Control: no-store`.
   Tarkistus: aja tämä kahdesti peräkkäin. Rivillä `x-kinsta-cache` ei saa lukea `HIT`.
   ```bash
   curl -s -D - -o /dev/null "https://<osoite>/wp-json/sbc/v1/comments?project=svenska-brunnslock-proto&page=testi" | grep -i -E "^HTTP|cache"
   ```
7. **Sallitut osoitteet (`SBC_ORIGINS`).** Oletus on `https://ollirimpilainen.github.io,http://localhost:4377`, joten nykyinen proto toimii ilman muutosta. Vain jos proto siirtyy muualle, lisää `wp-config.php`:hen (SFTP-tunnukset: MyKinsta, sivusto, Info) ennen riviä "That's all, stop editing":
   ```php
   define('SBC_ORIGINS', 'https://ollirimpilainen.github.io,http://localhost:4377,https://<uusi-osoite>');
   ```
8. **Tunnus (`SBC_TOKEN`), valinnainen.** Proton koodi on julkinen, joten tunnus suojaa vain satunnaisilta botteja vastaan, ei tarkoituksellista käyttöä vastaan. Jos otetaan käyttöön: tee merkkijono (`openssl rand -hex 24`), lisää `wp-config.php`:hen `define('SBC_TOKEN', '<merkkijono>');` ja kerro sama arvo proto-sessiolle (se menee `SBC_REMOTE`-rivin kenttään `token`). Lukeminen ei vaadi tunnusta.
9. **Tunnukset kommenttien lukijoille.** Käyttäjät, Lisää uusi, rooli **Toimittaja** (Editor) riittää lukemaan ja poistamaan kommentteja. Ylläpitäjä vain sille, joka hoitaa lisäosaa. Kommentoijat eivät tarvitse tunnuksia: nimi kirjoitetaan kommenttiin.
10. **Tarkista ja kerro osoite.** Tämän pitää palauttaa `{"ok":true,"comments":[]}`:
    ```bash
    curl -s "https://<osoite>/wp-json/sbc/v1/comments?project=svenska-brunnslock-proto&page=testi"
    ```
    Anna sitten proto-sessiolle osoite `https://<osoite>/wp-json/sbc/v1/comments`. Se vaihtaa rivin, kokeilee kommentin lisäyksen livenä ja pushaa.

## Vaihto protossa (proto-sessio tekee)

`support.js`, rivi `var SBC_REMOTE`:

```js
var SBC_REMOTE = { endpoint: 'https://<osoite>/wp-json/sbc/v1/comments', project: 'svenska-brunnslock-proto', token: '' };
```

Tyhjä `endpoint` = selain, asetettu = WP. Muuta ei tarvitse muuttaa. Vaihdon jälkeen: lisää testikommentti protossa, katso että se näkyy hallinnassa kohdassa "SB-proton kommentit", ja poista se sieltä.

## Mitä lisäosa tekee

- Reitti `/wp-json/sbc/v1/comments`. GET palauttaa sivun kommentit, POST lisää, vastaa tai ratkaisee. Poistaminen onnistuu vain hallinnasta (roskakori).
- Kommentit tallentuvat WP:n omaan sisältötyyppiin `sbc_comment`, data metakenttään. Ei tietokantamuutoksia.
- Hallinnassa sarakkeet: sivu, kirjoittaja, kommentti ja vastaukset, tila (Auki tai Ratkaistu), aika. Haku löytää sivun ja tekstin alun.
- Rajoitin: 300 kirjoitusta tunnissa per IP (`define('SBC_RATE_LIMIT', 300);` muuttaa). Asiakkaan toimisto jakaa yhden IP:n, siksi raja on väljä. Jos kaikki tallennukset alkavat epäonnistua, katso tämä ensin.
- CORS vain tälle reitille ja vain sallituille osoitteille, ilman evästeitä. Muu WP:n REST toimii ennallaan.

## REST-sopimus (sama kuin Finmatecilla)

- `GET ?project=svenska-brunnslock-proto&page=<sivuavain>` palauttaa `{ ok: true, comments: [...] }`.
- `POST`, runko JSON, Content-Type `text/plain` (ei esikyselyä):
  - `{ action: 'add', project, page, comment: { id, anchor, sx, sy, el: { t, k, i }, ex, ey, mode, author, text, created } }`
  - `{ action: 'reply', project, page, id, reply: { author, text, created } }`
  - `{ action: 'resolve', project, page, id, resolved: true | false }`
  - `token`, jos `SBC_TOKEN` on asetettu.
- Vastaus `{ ok: true, comment }` tai `{ ok: false, error }`: 400 tyhjä tai virheellinen, 403 tunnus, 404 ei löydy, 429 liikaa kirjoituksia.
- Sivuavain on sivun tiedostonimi ja kysely (`SvSortiment.dc?kat=lock`), tuotesivulla `SvProdukt.dc/<tuotteen polku>`.
- Sama `add` uudelleen (esim. verkkovirheen jälkeen) palauttaa tallessa olevan kommentin eikä nollaa vastauksia.

## Testattu 4.12.2026

Oikea WordPress 7.1.5 (PHP 8.6, SQLite) tällä koneella, vain localhost. Lisäosa asennettu zipistä samalla tavalla kuin hallinnan "Lataa lisäosa".

- Rajapinta: lisäys, vastaus, ratkaisu ja uudelleenavaus, haku, kahden sivun ja kahden projektin erottelu, sivuavaimet joissa åäö, `%20`, `&` ja lainausmerkit, teksti jossa `& < > " '`, emoji ja rivinvaihdot, virheet (400, 404), tunnus (puuttuva, väärä, oikea), rajoitin (kirjoitus 301 saa 429, myös säädetyllä rajalla 5), CORS (sallittu, kielletty, esikysely), muun WP:n REST:n CORS ennallaan.
- Selaimessa protosta: kommentti, vastaus ja ratkaisu tallentuvat WP:hen ja säilyvät uudelleenlatauksessa, kielletty osoite estyy, osoitteesta http://localhost:4377 kirjoitus menee läpi. Epäonnistunut tallennus (403) näyttää virheen ja palauttaa kirjoitetun tekstin lomakkeelle. Selaintila (localStorage) toimii kuten ennen.
- Hallinta: lista näyttää tekstit oikein (`<tag>`, `&`, åäö).

Korjattu testissä (versio 1.1): WP:n tekstisuodatin muutti `&` muotoon `&amp;` ja poisti kaiken `<`-merkin jälkeen, sivuavaimet joissa `&` eivät löytyneet vastaukselle tai ratkaisulle, uudelleenlähetetty lisäys nollasi vastaukset, GET-vastaus oli välimuistitettava. `comments.js`: epäonnistunut tallennus jätti tallentamattoman pinnin näkyviin ja kirjoitettu teksti katosi seuraavassa päivityksessä, ja avattu ketju ei jäänyt valituksi (pinnin korostus ja vastauksen jälkeinen päivitys eivät toimineet).

Tunnettu raja: jos kaksi ihmistä vastaa samaan ketjuun täsmälleen samalla sekunnilla, toinen vastaus voi jäädä tallentumatta. Protokommentoinnissa riski on pieni.
