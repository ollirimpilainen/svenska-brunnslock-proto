# Proton kommentit WordPressiin: mitä pystytys vaatii

Päätös 4.12.2026 (Olli): asiakkaan kommentit tallennetaan uuteen WP-asennukseen, ei Finmatecin palvelimelle eikä vain selaimeen. Siihen asti proto tallentaa kommentit selaimen localStorageen, eli jokainen näkee vain omansa.

## Mitä protossa on valmiina

- Kommenttikerros `comments.js` (pinni, vastaus, ratkaisu). Se puhuu samaa REST-kieltä kuin Finmatecin kommenttikerros.
- WP-lisäosa `tools/wp-plugin/sb-proto-comments.php`. Se on Finmatecin lisäosa 1.2 omalla etuliitteellä (`sbc_`) ja omalla reitillä (`sbc/v1`), joten molemmat voivat olla samassakin WP:ssä.
- Vaihto palvelimelle on yksi rivi `support.js`:ssä:

  ```js
  var SBC_REMOTE = { endpoint: 'https://<sb-wp>/wp-json/sbc/v1/comments', project: 'svenska-brunnslock-proto', token: '' };
  ```

  Kun `endpoint` on tyhjä, säilö on selain. Kun se on asetettu, säilö on WP.

## Mitä Ollin tai Genero Caren pitää pystyttää

1. **WP-asennus.** Esimerkiksi uusi Kinsta-sivusto (vrt. finmatecproto.kinsta.cloud). Riittää tyhjä WordPress: ei teemaa, ei sisältöä, ei WooCommercea. HTTPS on pakollinen, koska proto pyörii osoitteessa https://ollirimpilainen.github.io/svenska-brunnslock-proto/.
2. **Lisäosa.** Asenna `tools/wp-plugin/sb-proto-comments.php` (kopioi kansioon `wp-content/plugins/sb-proto-comments/` tai zipaa ja lataa) ja aktivoi se.
3. **Permalinkit.** Asetukset, Permalinkit: mikä tahansa muu kuin "Tavallinen", jotta osoite `/wp-json/sbc/v1/comments` toimii.
4. **Sallitut osoitteet (CORS).** Lisäosan oletus on `https://ollirimpilainen.github.io,http://localhost:4377`. Jos proto siirtyy muualle (esim. Kinsta tai oma domain), lisää osoite `wp-config.php`:hen ennen lisäosan latautumista:

   ```php
   define('SBC_ORIGINS', 'https://ollirimpilainen.github.io,http://localhost:4377,https://<uusi-osoite>');
   ```

5. **Tunnus (valinnainen).** `define('SBC_TOKEN', '<pitkä satunnainen merkkijono>');` `wp-config.php`:hen, ja sama arvo protoon samalle `SBC_REMOTE`-riville (`token`). Huom: proton koodi on julkinen, joten tunnus suojaa vain satunnaiselta roskapostilta, ei tarkoituksellista käyttöä vastaan. Lisäosassa on lisäksi rajoitin: 60 kirjoitusta tunnissa per IP.
6. **Välimuisti.** Kinstan tai muun välimuistin pitää ohittaa `/wp-json/sbc/`, muuten uudet kommentit näkyvät viiveellä. Kinstassa: välimuistin poikkeus tälle polulle.
7. **Lukuoikeus.** Kommentit näkyvät WP:n hallinnassa kohdassa "SB-proton kommentit" (sivu, kirjoittaja, kommentti, vastaukset, tila, aika). Ylläpitäjätunnukset niille, jotka lukevat kommentteja hallinnasta.
8. **Kerro osoite.** Kun yllä oleva on tehty, anna osoite `https://<sb-wp>/wp-json/sbc/v1/comments`. Proto-sessio vaihtaa rivin `support.js`:ssä, testaa ja pushaa.

## REST-rajapinta (sama kuin Finmatecilla)

Osoite: `https://<sb-wp>/wp-json/sbc/v1/comments`

- `GET ?project=svenska-brunnslock-proto&page=<sivuavain>` palauttaa `{ ok: true, comments: [...] }`.
- `POST`, runko JSON (Content-Type `text/plain`, jotta selain ei tee esikyselyä):
  - `{ action: 'add', project, page, comment: { id, anchor, sx, sy, el: { t, k, i }, ex, ey, mode, author, text, created } }`
  - `{ action: 'reply', project, page, id, reply: { author, text, created } }`
  - `{ action: 'resolve', project, page, id, resolved: true | false }`
  - valinnainen `token`, jos `SBC_TOKEN` on asetettu.
- Vastaus `{ ok: true, comment }` tai `{ ok: false, error }` (400 tyhjä tai virheellinen, 403 tunnus, 404 ei löydy, 429 liikaa kirjoituksia).
- Sivuavain on sivun tiedostonimi ja kysely (`SvSortiment.dc?kat=lock`), tuotesivulla `SvProdukt.dc/<tuotteen polku>`.

## Mitä ei tarvita

- Käyttäjätilejä kommentoijille: nimi kirjoitetaan kommenttiin, eikä kirjautumista ole.
- Tietokantamuutoksia: kommentit tallentuvat WP:n omaan sisältötyyppiin.

Testattu 4.12.2026: proton remote-tila (lisäys, vastaus, ratkaisu, haku) selaimessa sopimuksen mukaista testipalvelinta vasten. Oikeaa WP:tä vasten testataan, kun asennus on olemassa.
