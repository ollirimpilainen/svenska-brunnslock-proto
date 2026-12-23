/*
 * Svenska Brunnslock proto: pieni ajonaikainen kirjasto, joka ajaa canvaksen
 * .dc.html-artboardit sellaisenaan selaimessa (GitHub Pages).
 * Tukee: <x-dc>, <helmet>, {{ polku.piste }} -reiät, <sc-for list as>,
 * <sc-if value>, <dc-import name>, DCLogic + setState, onClick/onInput/onChange/onSubmit.
 */
(function () {
  'use strict';

  var hide = document.createElement('style');
  hide.textContent = 'x-dc,helmet{display:none!important}';
  document.head.appendChild(hide);

  // Ikonit: Font Awesome Free 6.7.2 (Olli 8.12.: "voitko käyttää font awesomen ikoneita")
  if (!document.getElementById('sb-fa')) {
    var fa = document.createElement('link');
    fa.id = 'sb-fa';
    fa.rel = 'stylesheet';
    fa.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css';
    fa.crossOrigin = 'anonymous';
    fa.referrerPolicy = 'no-referrer';
    document.head.appendChild(fa);
  }
  var faFix = document.createElement('style');
  faFix.textContent = '.sb-ic{display:inline-block;flex:none;vertical-align:-0.125em;width:1.15em;text-align:center}';
  document.head.appendChild(faFix);

  var robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.appendChild(robots);

  var mcss = document.createElement('link');
  mcss.rel = 'stylesheet';
  mcss.href = 'mobile.css';
  document.head.appendChild(mcss);

  if (!document.querySelector('meta[name="viewport"]')) {
    var vp = document.createElement('meta');
    vp.name = 'viewport';
    vp.content = 'width=device-width, initial-scale=1';
    document.head.appendChild(vp);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(function () { queued = false; render(); });
  }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    this.state = Object.assign({}, this.state, next);
    schedule();
  };
  DCLogic.prototype.renderVals = function () { return {}; };
  window.DCLogic = DCLogic;

  // ---------- canvaksen apufunktiot protossa ----------
  // Canvaksen sivut (sb-shop.js) käyttävät näitä, koska canvaksen artboardilla ei ole osoiteriviä.
  // Protossa (GitHub Pages) selain hoitaa osoitteet itse, joten vastineet ovat suoria.
  window.SBCanvas = false;
  window.SBSearch = function () { return location.search; };
  window.SBPage = function () { var m = location.pathname.match(/([^\/]+)\.dc\.html$/); return m ? m[1] : ''; };
  window.SBArrived = function () { return true; };
  window.SBGo = function (u) { location.href = u; };
  window.SBAlias = function () { return null; };
  window.SBRefresh = function () { schedule(); };

  // ---------- valmistajan luonnoskuvat: lähdemerkintä kuvan alle ----------
  // Merkintä on B55-luonnosmerkki (katkoviivareunus, 11px, lihavoitu) kuten canvaksella (Olli 4.12.).
  // Sheetin Bilder (utkast) -kuvat (catalog.js SB_IMG_DRAFT, url -> { m: valmistaja, s: lähdesivu }). Olli 4.12.: protossa
  // luonnoksena lähdemerkinnällä, ei tuotantoon ennen SB:n kirjallista lupaa. Merkintä lisätään jokaisen isomman kuvan alle
  // (tuotekortti, tuotesivun pääkuva); pikkukuvat ohitetaan. Linkin sisällä (tuotekortti) lähde on tekstinä, muuten linkkinä.
  (function () {
    var norm = function (u) { try { return decodeURI(String(u || '')); } catch (e) { return String(u || ''); } };
    var map = null;
    function meta(u) {
      if (!map) { var D = window.SB_IMG_DRAFT; if (!D) return null; map = {}; Object.keys(D).forEach(function (k) { map[norm(k)] = D[k]; }); }
      return map[norm(u)] || null;
    }
    function urlOf(el) {
      if (el.tagName === 'IMG') return el.getAttribute('src');
      var m = (el.style && el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/);
      return m ? m[1] : null;
    }
    function scan() {
      if (!window.SB_IMG_DRAFT) return;
      document.querySelectorAll('img[src], [style*="url("]').forEach(function (el) {
        if (el.classList && el.classList.contains('sb-draft')) return;
        var u = urlOf(el), d = u && meta(u), nx = el.nextElementSibling, has = nx && nx.classList.contains('sb-draft') ? nx : null;
        if (!d || el.getBoundingClientRect().width < 120) { if (has) has.remove(); return; }
        if (has && has.getAttribute('data-u') === norm(u)) return;
        var p = has || document.createElement('p');
        p.className = 'sb-draft'; p.setAttribute('data-u', norm(u)); p.title = 'Tillverkarens bild, Svenska Brunnslock har inte tillstånd ännu';
        var par = el.parentElement, cs = par ? getComputedStyle(par) : null;
        var row = cs && /flex/.test(cs.display) && !/column/.test(cs.flexDirection);
        if (row) {
          // Kuvan kehys on rivi (tuotekortti): merkintä kuvan alareunaan, ettei se työnny kuvan viereen.
          if (cs.position === 'static') par.style.position = 'relative';
          p.style.cssText = 'position: absolute; left: 8px; bottom: 8px; margin: 0; padding: 0 7px; border: 1.5px dashed #8a8a88; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #474747; line-height: 1.6; background: #ffffff; box-sizing: border-box; display: inline-block; max-width: 100%; max-width: calc(100% - 16px)';
        } else {
          p.style.cssText = 'margin: 6px 0 0; align-self: flex-start; width: fit-content; padding: 0 7px; border: 1.5px dashed #8a8a88; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #474747; line-height: 1.6; background: #ffffff; box-sizing: border-box; display: inline-block; max-width: 100%';
        }
        p.textContent = 'Utkast, bild: ' + d.m + ', tillstånd saknas' + (el.closest('a') ? '' : '. ');
        // Kortti on linkki: lähdesivun linkki on tuotesivulla.
        if (d.s && !el.closest('a')) { var a = document.createElement('a'); a.href = d.s; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Källa'; a.style.color = 'inherit'; p.appendChild(a); }
        if (!has) el.insertAdjacentElement('afterend', p);
      });
    }
    var queued = false;
    function later() { if (queued) return; queued = true; setTimeout(function () { queued = false; scan(); }, 30); }
    document.addEventListener('DOMContentLoaded', function () {
      later();
      try { new MutationObserver(function (ms) { if (ms.some(function (m) { return !(m.target.classList && m.target.classList.contains('sb-draft')); })) later(); })
        .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'style'] }); } catch (e) {}
      window.addEventListener('resize', later);
    });
  })();

  // ---------- kommentointikerros (comments.js, asetukset SBC_CONFIG) ----------
  // Ladataan täältä, jotta canvas-synkka ei poista sitä sivuilta. ?kommentit=0 piilottaa kerroksen.
  if (!/[?&]kommentit=0\b/.test(location.search) && !document.querySelector('script[src$="comments.js"]')) {
    // Kommenttien säilö (Olli 4.12.: uusi WP-asennus, ohje docs/kommentit-wp.md). Tyhjä = vain tämä selain (localStorage).
    // Kun WP on pystytetty, vaihto on tämä yksi rivi: säilön osoite ja projektitunnus.
    var SBC_REMOTE = { endpoint: 'https://svenskabrunnslockproto.kinsta.cloud/wp-json/sbc/v1/comments', project: 'svenska-brunnslock-proto', token: '' };  // tyhjä endpoint = selaimen localStorage; ohje docs/kommentit-wp.md
    window.SBC_CONFIG = Object.assign({
      project: SBC_REMOTE.project,
      doc: window.SBPage() + '.dc',  // avattu sivu, ennen kuin tuotesivu vaihtaa osoitteen kaupan poluksi
      store: SBC_REMOTE.endpoint ? 'remote' : 'local',
      endpoint: SBC_REMOTE.endpoint,
      token: SBC_REMOTE.token
    }, window.SBC_CONFIG || {});
    var cjs = document.createElement('script');
    cjs.src = 'comments.js';
    cjs.defer = true;
    document.head.appendChild(cjs);
  }



  // ---------- kansidata (oikea kauppa, tuotedata-master.xlsx 25.11.2026) ----------
  // Kokoperheet: comp (Composite), pe (PE), gap (GAP). Hinta = nykyinen hinta (alennus jos on), reg = normaalihinta.
  window.SB_LIDS = {
    families: {
      comp: { sv: 'Lätt brunnslock Composite', fi: 'Kevyt kaivonkansi Composite', def: 1050, page: true },
      pe: { sv: 'Lätt brunnslock PE', fi: 'Kevyt kaivonkansi PE', def: 800 },
      gap: { sv: 'Lätt brunnslock GAP', fi: 'Kevyt kaivonkansi GAP', def: 950 }
    },
    items: [{"id": "comp-1050", "fam": "comp", "d": 1050, "sku": "1055", "price": 2645, "reg": null, "lo": 870, "hi": 930, "olo": 1020, "ohi": 1100, "kg": 10, "cls": "A15", "mat": "comp", "sold": 1259, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1050-composite", "seal": 875, "sealName": "900/1100", "sv": "Lätt Brunnslock 1050 Composite", "fi": "Kevyt kaivonkansi 1050 komposiitti"},
      {"id": "comp-1150", "fam": "comp", "d": 1150, "sku": "10065", "price": 2845, "reg": null, "lo": 960, "hi": 1050, "olo": 1120, "ohi": 1250, "kg": 11, "cls": "A15", "mat": "comp", "sold": 710, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1150-composite", "seal": 975, "sealName": "1000/1200", "sv": "Lätt Brunnslock 1150 Composite", "fi": "Kevyt kaivonkansi 1150 komposiitti"},
      {"id": "comp-930", "fam": "comp", "d": 930, "sku": "1304", "price": 2150, "reg": null, "lo": 780, "hi": 860, "olo": 850, "ohi": 989, "kg": 8, "cls": "A15", "mat": "comp", "sold": 492, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-930-composite", "seal": 695, "sealName": null, "sv": "Lätt Brunnslock 930 Composite", "fi": "Kevyt kaivonkansi 930 komposiitti"},
      {"id": "pe-800", "fam": "pe", "d": 800, "sku": "1003", "price": 2223, "reg": 2595, "lo": 580, "hi": 640, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 343, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-800-pe", "sv": "Lätt Brunnslock 800 PE", "fi": "Kevyt kaivonkansi 800 PE"},
      {"id": "pe-1100", "fam": "pe", "d": 1100, "sku": "1005", "price": 2700, "reg": 3395, "lo": 880, "hi": 930, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 336, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1100-pe", "sv": "Lätt Brunnslock 1100 PE", "fi": "Kevyt kaivonkansi 1100 PE"},
      {"id": "p99780", "fam": null, "d": null, "sku": "99780", "price": 2895, "reg": null, "lo": 551, "hi": 670, "olo": 750, "ohi": 849, "kg": 15, "cls": "B125", "mat": "comp", "sold": 191, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-brunnslock-780-korbart-composite-125-ton", "sv": "Lätt brunnslock 780 KÖRBART Composite 12,5 ton", "fi": "Kevyt ajettava kaivonkansi 780 komposiitti, 12,5 t"},
      {"id": "p99590", "fam": null, "d": null, "sku": "99590", "price": 1749, "reg": null, "lo": 451, "hi": 550, "olo": 500, "ohi": 615, "kg": 10, "cls": "B125", "mat": "comp", "sold": 163, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-590-korbart-composite-125-ton", "sv": "Lätt Brunnslock 590 KÖRBART Composite 12,5 ton", "fi": "Kevyt ajettava kaivonkansi 590 komposiitti, 12,5 t"},
      {"id": "comp-1340", "fam": "comp", "d": 1340, "sku": "1305", "price": 4395, "reg": null, "lo": 1180, "hi": 1290, "olo": 1280, "ohi": 1450, "kg": 14, "cls": "A15", "mat": "comp", "sold": 162, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1340-composite", "seal": 1075, "sealName": "1200/1340", "sv": "Lätt Brunnslock 1340 Composite", "fi": "Kevyt kaivonkansi 1340 komposiitti"},
      {"id": "pe-1210", "fam": "pe", "d": 1210, "sku": "1006", "price": 2900, "reg": 3695, "lo": 980, "hi": 1020, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 151, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1210-pe", "sv": "Lätt Brunnslock 1210 PE", "fi": "Kevyt kaivonkansi 1210 PE"},
      {"id": "pe-660", "fam": "pe", "d": 660, "sku": "1002", "price": 1823, "reg": 1995, "lo": 570, "hi": 670, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 150, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-660-pe", "sv": "Lätt Brunnslock 660 PE", "fi": "Kevyt kaivonkansi 660 PE"},
      {"id": "p7015067", "fam": null, "d": null, "sku": "7015067", "price": 2895, "reg": null, "lo": 600, "hi": 640, "olo": null, "ohi": null, "kg": 31, "cls": "A15", "mat": "iron", "sold": 107, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-brunnslock-i-gjutjarn", "sv": "Lätt brunnslock 580-670 A15 i gjutjärn", "fi": "Kevyt kaivonkansi 580-670, valurauta, A15"},
      {"id": "pe-850", "fam": "pe", "d": 850, "sku": "10032", "price": 2323, "reg": 2595, "lo": 590, "hi": 640, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 66, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-850-pe", "sv": "Lätt Brunnslock 850 PE", "fi": "Kevyt kaivonkansi 850 PE"},
      {"id": "gap-950", "fam": "gap", "d": 950, "sku": "1004", "price": 2410, "reg": 2695, "lo": 780, "hi": 820, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": null, "sold": 52, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-950-gap", "sv": "Lätt Brunnslock 950 GAP", "fi": "Kevyt kaivonkansi 950 GAP"},
      {"id": "gap-1420", "fam": "gap", "d": 1420, "sku": "1007", "price": 4595, "reg": 4995, "lo": 1200, "hi": 1270, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": null, "sold": 41, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-1420-gap", "sv": "Lätt Brunnslock 1420 GAP", "fi": "Kevyt kaivonkansi 1420 GAP"},
      {"id": "p11200", "fam": null, "d": null, "sku": "11200", "price": 3885, "reg": null, "lo": 640, "hi": 700, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 33, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/forhojningsring-625-med-lock-pe", "sv": "Förhöjningsring 625 med lock PE", "fi": "Korotusrengas 625 ja kansi, PE"},
      {"id": "p99770", "fam": null, "d": null, "sku": "99770", "price": 2415, "reg": null, "lo": 551, "hi": 670, "olo": 750, "ohi": 849, "kg": 15, "cls": "A15", "mat": "comp", "sold": 31, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-brunnslock-780-composite-15-ton", "sv": "Lätt brunnslock 780 Composite 1,5 ton", "fi": "Kevyt kaivonkansi 780 komposiitti, 1,5 t"},
      {"id": "p125050030085", "fam": null, "d": null, "sku": "125050030085", "price": 3957, "reg": null, "lo": 551, "hi": 670, "olo": 750, "ohi": 849, "kg": 25, "cls": "D400", "mat": "comp", "sold": 19, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-brunnslock-790-korbart-composite-d400-40ton", "sv": "Lätt brunnslock 790 KÖRBART Composite D400 (40ton)", "fi": "Kevyt ajettava kaivonkansi 790 komposiitti, D400 (40 t)"},
      {"id": "p1019250", "fam": null, "d": null, "sku": "1019250", "price": 9900, "reg": null, "lo": 900, "hi": 900, "olo": 1065, "ohi": 1065, "kg": 55, "cls": "C250", "mat": "comp", "sold": 8, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-korbart-brunnslock-900-composite-c250", "sv": "Lätt körbart Brunnslock 900 Composite C250", "fi": "Kevyt ajettava kaivonkansi 900 komposiitti, C250"},
      {"id": "p11210", "fam": null, "d": null, "sku": "11210", "price": 3785, "reg": null, "lo": 600, "hi": 600, "olo": null, "ohi": null, "kg": null, "cls": null, "mat": "pe", "sold": 5, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/forhojningsring-590-med-brunnslock-pe", "sv": "Förhöjningsring 590 med brunnslock PE", "fi": "Korotusrengas 590 ja kaivonkansi, PE"},
      {"id": "p1019600", "fam": null, "d": null, "sku": "1019600", "price": 4495, "reg": null, "lo": 900, "hi": 900, "olo": 1020, "ohi": 1020, "kg": 42, "cls": "A15", "mat": "comp", "sold": 3, "url": "/butik/betackningar/betackningar-for-betongbrunnar/brunnslock-900-composite-a15-gronomrade", "sv": "Brunnslock 900 Composite A15 (grönområde)", "fi": "Kaivonkansi 900 komposiitti, A15 (viheralue)"},
      {"id": "p1019700", "fam": null, "d": null, "sku": "1019700", "price": 7722, "reg": null, "lo": 900, "hi": 900, "olo": 1020, "ohi": 1020, "kg": 69, "cls": "B125", "mat": "comp", "sold": 2, "url": "/butik/betackningar/betackningar-for-betongbrunnar/brunnslock-900-composite-b125-125-ton", "sv": "Brunnslock 900 Composite B125 (12,5 ton)", "fi": "Kaivonkansi 900 komposiitti, B125 (12,5 t)"},
      {"id": "comp-750", "fam": "comp", "d": 750, "sku": "1303", "price": 1495, "reg": null, "lo": 551, "hi": 670, "olo": 710, "ohi": 849, "kg": 8, "cls": "A15", "mat": "comp", "sold": 0, "url": "/butik/brunnslock/latta-brunnslock-for-betongbrunnar/latt-brunnslock-750-composite-2", "seal": 595, "sealName": "600/750", "sv": "Lätt Brunnslock 750 Composite", "fi": "Kevyt kaivonkansi 750 komposiitti"},
      {"id": "p1019", "fam": null, "d": null, "sku": "1019", "price": 17690, "reg": null, "lo": 900, "hi": 1000, "olo": null, "ohi": null, "kg": null, "cls": "D400", "mat": "comp", "sold": 0, "url": "/butik/betackningar/betackningar-for-betongbrunnar/latt-korbart-brunnslock-1100-composite", "sv": "Lätt körbart Brunnslock 1000 Composite D400", "fi": "Kevyt ajettava kaivonkansi 1000 komposiitti, D400"}],
    acc: [
      { id: 'ventil', sku: '1008', price: 569, sv: 'Avluftningsventil', fi: 'Ilmanpoistoventtiili' },
      { id: 'hal', sku: '', price: 58, sv: 'Förborrat hål för avluftningsventil', fi: 'Esiporattu reikä ilmanpoistoventtiilille' },
      { id: 'hanglas', sku: '1009', price: 279, sv: 'Hänglåsadapter', fi: 'Riippulukkosovitin' }
    ]
  };

  // ---------- luukkuperhe SF02 Durkplåtslucka golv/vägg (tuotedata-master.xlsx, Products) ----------
  // 400×400 on nykyisessä kaupassa tarjoustuote (Offert-tagi, tuotetyyppi Quote), muut koot ostettavia.
  // fr = rahtiprofiili nykyisen rahtiluokan mukaan: ei luokkaa = Ombud, Paket = Skrymmande, Pall = Pall.
  window.SB_DURK = {
    sv: 'Durkplåtslucka Golv/vägg', fi: 'Durkplåtiluukku lattiaan ja seinään', def: '300x300',
    items: [{"id": "durk-300x300", "key": "300x300", "label": "300×300", "w": 300, "l": 300, "sku": "236200", "price": 1968, "quote": false, "kg": 5, "fr": "ombud", "sold": 19, "def": true, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-300x300-golv-vagg", "sv": "Durkplåtslucka 300×300 Golv/vägg", "fi": "Durkplåtiluukku 300×300, lattia/seinä"}, {"id": "durk-300x400", "key": "300x400", "label": "300×400", "w": 300, "l": 400, "sku": "236340", "price": 2625, "quote": false, "kg": 8, "fr": "ombud", "sold": 6, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-300x400-golv-vagg", "sv": "Durkplåtslucka 300×400 Golv/vägg", "fi": "Durkplåtiluukku 300×400, lattia/seinä"}, {"id": "durk-400x400", "key": "400x400", "label": "400×400", "w": 400, "l": 400, "sku": "236400", "price": null, "quote": true, "kg": 9, "fr": "offert", "sold": 14, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-400x400-golv-vagg", "sv": "Durkplåtslucka 400×400 Golv/vägg", "fi": "Durkplåtiluukku 400×400, lattia/seinä"}, {"id": "durk-400x500", "key": "400x500", "label": "400×500", "w": 400, "l": 500, "sku": "236500", "price": 3150, "quote": false, "kg": 14, "fr": "skrym", "sold": 15, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-400x500-golv-vagg", "sv": "Durkplåtslucka 400×500 Golv/vägg", "fi": "Durkplåtiluukku 400×500, lattia/seinä"}, {"id": "durk-400x600", "key": "400x600", "label": "400×600", "w": 400, "l": 600, "sku": "236600", "price": 3750, "quote": false, "kg": 16, "fr": "skrym", "sold": 2, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-400x600-golv-vagg", "sv": "Durkplåtslucka 400×600 Golv/vägg", "fi": "Durkplåtiluukku 400×600, lattia/seinä"}, {"id": "durk-500x500", "key": "500x500", "label": "500×500", "w": 500, "l": 500, "sku": "236550", "price": 3750, "quote": false, "kg": 14, "fr": "skrym", "sold": 3, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-500x500-golv-vagg", "sv": "Durkplåtslucka 500×500 Golv/vägg", "fi": "Durkplåtiluukku 500×500, lattia/seinä"}, {"id": "durk-600x600", "key": "600x600", "label": "600×600", "w": 600, "l": 600, "sku": "236700", "price": 3976, "quote": false, "kg": 21, "fr": "pall", "sold": 9, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-600x600-golv-vagg", "sv": "Durkplåtslucka 600×600 Golv/vägg", "fi": "Durkplåtiluukku 600×600, lattia/seinä"}, {"id": "durk-600x700", "key": "600x700", "label": "600×700", "w": 600, "l": 700, "sku": "236770", "price": 4595, "quote": false, "kg": 23, "fr": "pall", "sold": 2, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-600x700-golv-vagg", "sv": "Durkplåtslucka 600×700 Golv/vägg", "fi": "Durkplåtiluukku 600×700, lattia/seinä"}, {"id": "durk-600x800", "key": "600x800", "label": "600×800", "w": 600, "l": 800, "sku": "236800", "price": 5157, "quote": false, "kg": 27, "fr": "pall", "sold": 14, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-600x800-golv-vagg", "sv": "Durkplåtslucka 600×800 Golv/vägg", "fi": "Durkplåtiluukku 600×800, lattia/seinä"}, {"id": "durk-800x1000", "key": "800x1000", "label": "800×1000", "w": 800, "l": 1000, "sku": "236900", "price": 7406, "quote": false, "kg": 41, "fr": "pall", "sold": 5, "def": false, "url": "/butik/luckor/durkplatsluckor/durkplatslucka-800x1000-golv-vagg", "sv": "Durkplåtslucka 800×1000 Golv/vägg", "fi": "Durkplåtiluukku 800×1000, lattia/seinä"}]
  };

  // ---------- lisävarusteet ja "Passar till" (suositus määritellään lisävarusteelle, ei päätuotteelle) ----------
  // Lähde: tuotedata-masterin kategoria "Locköppnare och tillbehör" ja tuotesivun lisävalinnat (SB_LIDS.acc, tiivisterengas SB_LIDS.sealName).
  // fits = lista ehdoista; tuote sopii, jos jokin ehto täsmää. Ehto: fam (kokoperhe, esim. 'SF19'), sz (koot), sub (alakategoria),
  // ring (renkaan sisämitan väli, osuu tuotteen Passar ring -väliin), name (sana tuotteen nimessä), tpl (tuoteperhe), cat (kategoria).
  // guess: true = ei pääteltävissä datasta, arvaus; SB vahvistaa kotitehtävässä K5.
  // ids = kaikki koritunnisteet, joilla sama tuote voi olla korissa (catalog.js 'w<id>' ja vanhat SB_LIDS-tunnisteet).
  window.SB_ACCESSORIES = [
    { ids: ['w3658', 'seal-750'], pid: '3658', addon: true, why: ['Tätar mellan ring och lock, mot lukt och smådjur.', 'Tiivistää renkaan ja kannen välin hajuja ja pieneläimiä vastaan.'],
      fits: [{ fam: 'SF19', sz: ['750'] }, { well: 'betong', ring: [570, 640] }] },   // kuvaus: invändigt 570-640 mm; Composite 750: SB_LIDS
    { ids: ['w3664', 'seal-1050'], pid: '3664', addon: true, why: ['Tätar mellan ring och lock, mot lukt och smådjur.', 'Tiivistää renkaan ja kannen välin hajuja ja pieneläimiä vastaan.'],
      fits: [{ fam: 'SF19', sz: ['1050'] }, { well: 'betong', ring: [880, 920] }] },  // kuvaus: 880-920 mm
    { ids: ['w3668', 'seal-1150'], pid: '3668', addon: true, why: ['Tätar mellan ring och lock, mot lukt och smådjur.', 'Tiivistää renkaan ja kannen välin hajuja ja pieneläimiä vastaan.'],
      fits: [{ fam: 'SF19', sz: ['1150'] }, { well: 'betong', ring: [980, 1030] }] }, // kuvaus: 980-1030 mm
    { ids: ['w3670', 'seal-1340'], pid: '3670', addon: true, why: ['Tätar mellan ring och lock, mot lukt och smådjur.', 'Tiivistää renkaan ja kannen välin hajuja ja pieneläimiä vastaan.'],
      fits: [{ fam: 'SF19', sz: ['1340'] }, { well: 'betong', ring: [1170, 1240] }] }, // kuvaus: 1170-1240 mm
    { ids: ['w1135', 'ventil'], pid: '1135', addon: true, why: ['Monteras ovanpå locket, justerbar höjd 100 till 700 mm.', 'Asennetaan kannen päälle, korkeus säädettävissä 100-700 mm.'],
      fits: [{ fam: 'SF19' }, { well: 'betong', guess: true }] }, // Composite: kaupan lisävalinta ja kuvaus; muut kevyet kannet: arvaus
    { ids: ['hal'], pid: null, addon: true, name: ['Förborrat hål för avluftningsventil', 'Esiporattu reikä ilmanpoistoventtiilille'], price: 58, why: ['Vi borrar hålet innan leverans.', 'Poraamme reiän ennen toimitusta.'],
      fits: [{ fam: 'SF19' }] }, // kaupan lisävalinta Composite-kansille (ei omaa tuotesivua)
    { ids: ['w1128', 'hanglas'], pid: '1128', why: ['Lås locket med hänglås i stället för säkerhetsmuttern.', 'Kansi lukitaan riippulukolla turvamutterin sijaan.'],
      fits: [{ fam: 'SF20' }] }, // kuvaus: "passar till kupade, lätta brunnslock i PE"
    { ids: ['w1540'], pid: '1540', why: ['Öppnar de flesta lock och betäckningar med hävstång.', 'Avaa useimmat kannet vipuvarrella.'],
      fits: [{ tpl: 'kannet', guess: true }, { cat: 'brunnslock', sub: 'betackningar-gjutjarn', guess: true }] }, // kuvaus: "de flesta brunnslock och betäckningar", rajaus arvaus
    { ids: ['w1543'], pid: '1543', why: ['För lock med nyckelhål.', 'Kansille, joissa on avaimenreikä.'],
      fits: [{ cat: 'brunnslock', sub: 'betonglock', guess: true }] }, // kuvaus: lock med nyckelhål; mitkä kannet, ei datassa
    { ids: ['w16670'], pid: '16670', why: ['Öppnar lås och lock med TK-låsning.', 'Avaa TK-lukitut lukot ja kannet.'],
      fits: [{ name: 'TK-' }] }, // kuvaus: TK-låsning; tuotteet, joiden nimessä TK-
    { ids: ['w1235'], pid: '1235', why: ['Förlänger brunnen, levereras med lätt låsbart lock.', 'Jatkaa kaivoa, mukana kevyt lukittava kansi.'],
      fits: [{ well: 'plast', ring: [580, 620], guess: true }] } // 600 mm kaula muovikaivoon: arvaus
  ];
  window.SBAcc = {
    // onko koritunniste lisävaruste (myös vanhat SB_LIDS-tunnisteet)
    isAcc: function (id) { return /^(seal-|ventil$|hal$|hanglas$)/.test(id) || window.SB_ACCESSORIES.some(function (a) { return a.ids.indexOf(id) >= 0; }); },
    fits: function (a, it) {
      if (!it) return false;
      return a.fits.some(function (f) {
        if (f.fam && !(it.fam && it.fam.indexOf(f.fam + ' ') === 0)) return false;
        if (f.sz && f.sz.indexOf(String(it.sz)) < 0) return false;
        if (f.sub && it.sub !== f.sub) return false;
        if (f.well && it.well !== f.well) return false;
        if (f.tpl && it.tpl !== f.tpl) return false;
        if (f.cat && it.cat !== f.cat) return false;
        if (f.name && String(it.n).indexOf(f.name) < 0) return false;
        if (f.ring) { if (it.rlo == null) return false; var hi = it.rhi != null ? it.rhi : it.rlo; if (!(it.rlo <= f.ring[1] && hi >= f.ring[0])) return false; }
        return true;
      });
    },
    // lisävarusteet tuotteelle; catalog.js-tieto (nimi, hinta) liitetään mukaan
    forItem: function (it) {
      var C = window.SB_CATALOG ? window.SB_CATALOG.items : [];
      return window.SB_ACCESSORIES.filter(function (a) { return a.pid !== it.id && window.SBAcc.fits(a, it); }).map(function (a) {
        var p = a.pid ? C.filter(function (x) { return x.id === a.pid; })[0] : null;
        return { a: a, id: a.ids[0], ids: a.ids, pid: a.pid, addon: !!a.addon, name: p ? p.n : (a.name || ['', ''])[0], nameFi: p ? p.n : (a.name || ['', ''])[1], price: p ? p.price : a.price, sku: p ? p.sku : '', why: a.why };
      }).filter(function (x) { return x.name && x.price != null; });
    },
    // koririvin päätuote catalog.js:stä (w<id> tai vanha SB_LIDS-kansi artikkelinumeron kautta)
    itemOf: function (lineId) {
      var C = window.SB_CATALOG ? window.SB_CATALOG.items : [];
      if (/^w\d+$/.test(lineId)) return C.filter(function (x) { return x.id === lineId.slice(1); })[0] || null;
      var L = window.SB_LIDS ? window.SB_LIDS.items.filter(function (x) { return x.id === lineId; })[0] : null;
      return L ? C.filter(function (x) { return x.sku === L.sku; })[0] || null : null;
    }
  };

  // ---------- belastningsklass som piktogram (Johns kommentar 7.12.: ikon i kortets vänstra hörn) ----------
  // EN 124: A15 gående, B125 personbil, C250 bil vid kantsten, D400 lastbil, E600 truck, F900 flygplan. Samma linjestil i alla: 24 x 24, streck 2.
  var LC_ORDER = ['A15', 'B125', 'C250', 'D400', 'E600', 'F900'];
  var LC_TXT = { A15: ['gående och cyklister', 'kävely ja pyöräily'], B125: ['personbil', 'henkilöauto'], C250: ['bil vid kantsten', 'auto reunakiven vieressä'],
    D400: ['tung trafik', 'raskas liikenne'], E600: ['truck och industri', 'trukki ja teollisuus'], F900: ['flygplats och hamn', 'lentokenttä ja satama'] };
  var CAR = '<path d="M2.5 16.5v-4l2.6-1 2.4-4h7.6l3.4 4 2.5.7v4.3M2.5 16.5h2.3M9.2 16.5h5.6M19.2 16.5h1.8M5.5 11.5h13"/><circle cx="7" cy="16.5" r="2.2" fill="#fff"/><circle cx="17" cy="16.5" r="2.2" fill="#fff"/>';
  var LC_SVG = {
    A15: '<circle cx="13.6" cy="4" r="2"/><path d="M13 8l-2 6.5M12.8 8.3l-3.2 2.2-1 2.6M12.8 8.3l2.3 2.8 2.4.6M11 14.5l-1.9 3.4L7 21M11 14.5l2.4 2.7.4 4"/>',
    B125: CAR,
    C250: '<path d="M1.5 17.4v-3.8l2.2-.9 2-3.2h6.4l2.8 3.2 1.8.6v4.1M1.5 17.4h1.9M7.1 17.4h4.2M15 17.4h1.7M3.6 12.7h11.3M1 20.5h18.8v-3.6H23"/><circle cx="5.25" cy="17.4" r="1.9" fill="#fff"/><circle cx="13.15" cy="17.4" r="1.9" fill="#fff"/>',
    D400: '<path d="M2 6.5h11.5v10H2zM13.5 9.5h4.3l3.2 3.7v3.3h-7.5"/><circle cx="6" cy="17.5" r="2" fill="#fff"/><circle cx="17.5" cy="17.5" r="2" fill="#fff"/>',
    E600: '<path d="M3 17.5v-5h10v5M5 12.5V6h6l2 6.5M13 15.5h3M16 3v15.5h6"/><circle cx="6" cy="18" r="2" fill="#fff"/><circle cx="12" cy="18.5" r="1.5" fill="#fff"/>',
    F900: '<path d="M12 2.5c.9 0 1.5.8 1.5 1.8v5.2l7.5 4.3V16l-7.5-2.3v4.6l2.3 1.7v1.8L12 20.6l-3.8 1.2V20l2.3-1.7v-4.6L3 16v-2.2l7.5-4.3V4.3c0-1 .6-1.8 1.5-1.8z"/>'
  };
  window.SBLoadClass = {
    order: LC_ORDER,
    icon: function (k) {
      if (!LC_SVG[k]) return '';
      return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + LC_SVG[k] + '</svg>');
    },
    // Kuva taustana (style), ei <img src>: sivupohjan {{ }}-osoitetta ei ladata ennen renderöintiä
    iconStyle: function (k, px) { var u = this.icon(k); return u ? 'display: block; flex: none; width: ' + px + 'px; height: ' + px + 'px; background: url(\'' + u + '\') center / contain no-repeat' : 'display: none'; },
    // Merkki tuotteelle: yksi luokka = sen kuva ja koodi, useampi = korkeimman luokan kuva ja väli (A15-F900). Ei merkkiä, jos luokkaa ei ole tai sitä ei ole tarkistettu (nc).
    badge: function (it, lang) {
      if (!it || (it.nc || []).indexOf('cls') >= 0) return null;
      var c = (it.cls || []).filter(function (k) { return LC_SVG[k]; }).sort(function (a, b) { return LC_ORDER.indexOf(a) - LC_ORDER.indexOf(b); });
      if (!c.length) return null;
      var li = lang === 'fi' ? 1 : 0, top = c[c.length - 1], one = c.length === 1, W = li ? 'Kuormitusluokka ' : 'Belastningsklass ';
      return { code: one ? top : c[0] + '-' + top, icon: this.icon(top), style16: this.iconStyle(top, 16), style18: this.iconStyle(top, 18), label: one ? W + top + ': ' + LC_TXT[top][li] : W + c[0] + (li ? '-' : ' till ') + top };
    },
    chip: function (k, lang) { var li = lang === 'fi' ? 1 : 0; return { code: k, icon: this.icon(k), style16: this.iconStyle(k, 16), style18: this.iconStyle(k, 18), label: (li ? 'Kuormitusluokka ' : 'Belastningsklass ') + k + (LC_TXT[k] ? ': ' + LC_TXT[k][li] : '') }; }
  };

  // ---------- rahtiprofiili (service-design/rahtimalli.md, kohdat 3.1 ja 3.3) ----------
  // Rahti määräytyy tuotteen profiilin mukaan ja on sama koko Ruotsissa, joten postinumeroa ei tarvita.
  // Hinnat ovat nykyisen kaupan esimerkkejä: Ombud 172 kr, Skrymmande 590 kr, yleislava 1 480 kr / 8 kpl, plinttilava 2 400 kr.
  var FR = {
    ombud: { price: 172, sv: 'Frakt från 172 kr', fi: 'Rahti alkaen 172 kr', ship: { sv: 'Paket till ombud eller hem', fi: 'Paketti noutopisteeseen tai kotiin' } },
    skrym: { price: 590, sv: 'Frakt 590 kr', fi: 'Rahti 590 kr', ship: { sv: 'Hemleverans', fi: 'Kotiinkuljetus' } },
    pall: { price: 1480, per: 8, sv: 'Pallfrakt från 1 480 kr', fi: 'Lavarahti alkaen 1 480 kr', ship: { sv: 'Pall', fi: 'Lava' } },
    plint: { price: 2400, per: 20, sv: 'Pallfrakt från 2 400 kr', fi: 'Lavarahti alkaen 2 400 kr', ship: { sv: 'Pall', fi: 'Lava' } },
    offert: { price: null, sv: 'Frakt ingår i offerten', fi: 'Rahti sisältyy tarjoukseen' }
  };
  // p: { price, mat, kg, pallet, small }
  window.SBFreight = function (p) {
    var mat = p.mat || '', kg = p.kg || 0, key;
    if (p.price == null) key = 'offert';
    else if (p.pallet === 'plint') key = 'plint';
    else if (['betong', 'iron', 'gjut', 'gjutjarn'].indexOf(mat) >= 0 || kg > 30) key = 'pall';
    else if (p.small || (p.kg != null && kg <= 3)) key = 'ombud';
    else key = 'skrym';
    return Object.assign({ key: key }, FR[key]);
  };
  window.SBFreight.profiles = FR;

  // ---------- rahdin rajat (rahtimalli.md 3.2, esimerkkiarvot, SB vahvistaa) ----------
  var FREIGHT_OMBUD_MAX_KG = 20;    // koko kori enintään 20 kg: paketti noutopisteeseen (kaikkien ombud-palveluiden raja)
  var FREIGHT_HOME_MAX_KG = 30;     // koko kori enintään 30 kg: kotiinkuljetus pakettina (DSV 30, DHL Parcel Connect 31,5, PostNord 35)
  var FREIGHT_HEAVY_MAX_KG = 150;   // koko kori enintään 150 kg: tung kotiinkuljetus rahtina kotiovelle (uusi porras, SB päättää)
  var FREIGHT_RIDER_MAX_KG = 1000;  // muut tuotteet kulkevat lavojen mukana enintään 1 000 kg, sen yli lisää yleislavoja
  var FREIGHT_PALLET_MAX_KG = 800;  // yleislava enintään 800 kg (Fortnoxin raja, voimassa kunnes SB vastaa; SB sanoi 4.12. 1 000 kg)
  var FREIGHT_LARGE_PER_PALLET = 10; // isoja tuotteita (esim. Composite-kannet) enintään 10 per lava (SB vahvisti 4.12., F10)
  var FREIGHT_MAX_PALLETS = 5;      // yli 5 lavaa: rahti offeroidaan, ei lisätä summaan (Olli 4.12., F11)
  var FREIGHT_OMBUD_PRICE = 172, FREIGHT_HOME_PRICE = 590;
  var FREIGHT_HEAVY_PRICE = 1240;   // nykyisen "Hemleverans pall" -tavan hinta

  // ---------- lavatyypit ja lavakapasiteetit (rahtimalli.md 1 ja 3.1, nykyisen kaupan rahtiluokat; SB vahvistaa) ----------
  // Lavatyyppi määrää lavan hinnan. Tuote täyttää lavasta osuuden 1 / per; osuudet summataan saman tyypin sisällä ja pyöristetään ylöspäin.
  var PALLET_TYPES = {
    general: { price: 1480, sv: 'pall', fi: 'lava' },              // yleislava (Pall-luokka)
    plint: { price: 2400, sv: 'plintpall', fi: 'plinttilava' },     // plinttilava (Stor pall): TP, KP, KP+
    betong1000: { price: 2080, sv: 'pall', fi: 'lava' },           // Betonglock 1000/600 till gårdspump
    betong1200: { price: 2750, sv: 'pall', fi: 'lava' }            // Betonglock 1200/600 till gårdspump
  };
  // Tuotteen lavatyyppi ja kapasiteetti tuotenimen mukaan (catalog.js n). Ensimmäinen osuva sääntö ratkaisee.
  var PALLET_RULES = [
    { name: /^Betongplint TP (200|300)\b/, type: 'plint', per: 30 },
    { name: /^Betongplint TP (400|500|600)\b/, type: 'plint', per: 20 },
    { name: /^Betongplint KP\+/, type: 'plint', per: 4 },
    { name: /^Betongplint KP \d/, type: 'plint', per: 8 },          // paikkamerkki: nykyinen kauppa laskee 20, SB vahvistaa
    { name: /^Betonglock 1000\/600\b/, type: 'betong1000', per: 2 },
    { name: /^Betonglock 1200\/600\b/, type: 'betong1200', per: 2 }
  ];
  var PALLET_DEFAULT = { type: 'general', per: 8 };                // muut lavatuotteet: 8 kpl yleislavalle (1 480 kr)
  // it: catalog.js-tuote tai korin rivi { n | name, fr, perPall }. Palauttaa { type, per } tai null, jos tuote ei ole lavatuote.
  function palletOf(it) {
    if (!it || (it.fr !== 'pall' && it.fr !== 'plint')) return null;
    var n = String(Array.isArray(it.n) ? it.n[0] : (it.n || it.name || ''));
    var r = PALLET_RULES.filter(function (x) { return x.name.test(n); })[0];
    // Sheetin Antal per pall (catalog.js perPall) voittaa säännön kappalemäärän; sääntö kertoo lavatyypin
    if (r) return { type: r.type, per: it.perPall || r.per };
    return { type: PALLET_DEFAULT.type, per: it.perPall || PALLET_DEFAULT.per };
  }
  window.SBFreight.pallets = { types: PALLET_TYPES, rules: PALLET_RULES, of: palletOf };
  // Rajat ja hinnat sisältösivuille (Köpvillkor #frakt), jotta teksti ja laskenta käyttävät samoja lukuja.
  window.SBFreight.limits = {
    ombudKg: FREIGHT_OMBUD_MAX_KG, homeKg: FREIGHT_HOME_MAX_KG, heavyKg: FREIGHT_HEAVY_MAX_KG, riderKg: FREIGHT_RIDER_MAX_KG,
    palletKg: FREIGHT_PALLET_MAX_KG, largePerPallet: FREIGHT_LARGE_PER_PALLET, maxPallets: FREIGHT_MAX_PALLETS,
    ombudPrice: FREIGHT_OMBUD_PRICE, homePrice: FREIGHT_HOME_PRICE, heavyPrice: FREIGHT_HEAVY_PRICE
  };

  // ---------- hintanäkymä inkl./exkl. moms (muistetaan sivulta toiselle) ----------
  var VAT_KEY = 'sb-proto-vat';
  window.SBVat = {
    get: function () { try { return localStorage.getItem(VAT_KEY) === 'exkl' ? 'exkl' : 'inkl'; } catch (e) { return 'inkl'; } },
    set: function (v) { try { localStorage.setItem(VAT_KEY, v === 'exkl' ? 'exkl' : 'inkl'); } catch (e) {} }
  };

  // ---------- asiakastili (Mitt konto): demoasiakas ja kirjautumistila, localStorage ----------
  // WooCommercen My Account vastaa: kirjautunut käyttäjä + billing/shipping-osoitteet (user meta).
  // Kaksi demoasiakasta: privat ja foretag (?demo= SvKonto-sivulla). Muokatut osoitteet ja tiedot tallentuvat päälle.
  var ACC_KEY = 'sb-proto-konto', ACC_EDIT_KEY = 'sb-proto-konto-edit';
  var ACC_DEMO = {
    privat: { type: 'privat', first: 'Anna', last: 'Exempel', email: 'anna@exempel.se', phone: '070-123 45 67', company: '', orgnr: '', custNo: '5678',
      billing: { name: 'Anna Exempel', street: 'Exempelvägen 1', zip: '123 45', city: 'Exempelstad' },
      shipping: { name: 'Anna Exempel', street: 'Exempelvägen 1', zip: '123 45', city: 'Exempelstad' } },
    foretag: { type: 'foretag', first: 'Erik', last: 'Exempel', email: 'inkop@exempelbygg.se', phone: '070-765 43 21', company: 'Exempel Bygg AB', orgnr: '556677-8899', custNo: '1234',
      billing: { name: 'Exempel Bygg AB', street: 'Box 123', zip: '123 45', city: 'Exempelstad' },
      shipping: { name: 'Exempel Bygg AB, Erik Exempel', street: 'Arbetsplats Ängsgården, Exempelgatan 5', zip: '123 46', city: 'Exempelstad' } }
  };
  window.SBAccount = {
    get: function () { try { var t = localStorage.getItem(ACC_KEY); return ACC_DEMO[t] ? t : null; } catch (e) { return null; } },
    set: function (t) { try { if (ACC_DEMO[t]) localStorage.setItem(ACC_KEY, t); } catch (e) {} },
    clear: function () { try { localStorage.removeItem(ACC_KEY); } catch (e) {} },
    profile: function (t) {
      t = t || this.get();
      if (!ACC_DEMO[t]) return null;
      var ed = {};
      try { ed = (JSON.parse(localStorage.getItem(ACC_EDIT_KEY) || '{}') || {})[t] || {}; } catch (e) {}
      var p = JSON.parse(JSON.stringify(ACC_DEMO[t]));
      Object.keys(ed).forEach(function (k) { p[k] = (k === 'billing' || k === 'shipping') ? Object.assign(p[k], ed[k]) : ed[k]; });
      return p;
    },
    save: function (t, patch) {
      try {
        var all = JSON.parse(localStorage.getItem(ACC_EDIT_KEY) || '{}') || {};
        all[t] = Object.assign({}, all[t], patch);
        localStorage.setItem(ACC_EDIT_KEY, JSON.stringify(all));
      } catch (e) {}
    }
  };

  // ---------- ostoskori (yhteinen kaikille sivuille, localStorage) ----------
  var CART_KEY = 'sb-proto-cart-v1';
  var CATALOG_ = null;
  function catalog() { if (!CATALOG_) CATALOG_ = buildCatalog(); return CATALOG_; }
  function buildCatalog() {
    var c = {}, L = window.SB_LIDS, CI = window.SB_CATALOG ? window.SB_CATALOG.items : [];
    L.items.forEach(function (it) {
      var pg = it.fam === 'comp';
      // Rahtiprofiili samasta lähteestä kuin tuotesivulla (catalog.js, sama artikkelinumero); arvio vain, jos catalog.js puuttuu
      var w = CI.filter(function (x) { return x.sku === it.sku; })[0];
      c[it.id] = { price: it.price, fr: w ? w.fr : window.SBFreight(it).key, kg: it.kg != null ? it.kg : w ? w.kg : null,
        fi: [it.fi, 'Tuotenro ' + it.sku + (it.lo ? ' · Sopii renkaaseen ' + it.lo + ' ja ' + it.hi + ' mm:n välillä' : ''), pg ? 'FiTuote.dc.html?size=' + it.d : '#'],
        sv: [it.sv, 'Art.nr ' + it.sku + (it.lo ? ' · Passar ring ' + it.lo + ' till ' + it.hi + ' mm' : ''), pg ? 'SvProdukt.dc.html?size=' + it.d : '#'] };
      if (it.seal) c['seal-' + it.d] = { price: it.seal, fr: 'ombud', kg: 1,
        fi: [it.sealName ? 'Tiivisterengas ' + it.sealName : 'Tiivisterengas koolle ' + it.d, 'Lisävaruste kanteen ' + it.d, '#'],
        sv: [it.sealName ? 'Tätningsring ' + it.sealName : 'Tätningsring till ' + it.d, 'Tillval till lock ' + it.d, '#'] };
    });
    window.SB_DURK.items.forEach(function (it) {
      var q = 'p=durk&size=' + it.key;
      c[it.id] = { price: it.quote ? null : it.price, fr: it.fr, kg: it.kg,
        fi: [it.fi, 'Tuotenro ' + it.sku + ' · Vapaa aukko ' + it.label + ' mm', 'FiTuote.dc.html?' + q],
        sv: [it.sv, 'Art.nr ' + it.sku + ' · Fri öppning ' + it.label + ' mm', 'SvProdukt.dc.html?' + q] };
    });
    L.acc.forEach(function (a) { c[a.id] = { price: a.price, fr: 'ombud', kg: 1, fi: [a.fi, 'Lisävaruste kevyisiin kansiin', '#'], sv: [a.sv, 'Tillval till lätta lock', '#'] }; });
    // Kaikki siirrettävät tuotteet (catalog.js), tunniste w<WooCommerce-id>
    if (window.SB_CATALOG) window.SB_CATALOG.items.forEach(function (it) {
      c['w' + it.id] = { price: it.price, fr: it.fr, kg: it.kg, perPall: it.perPall,
        sv: [it.n, 'Art.nr ' + (it.sku || ''), 'SvProdukt.dc.html?id=' + it.id], fi: [it.n, 'Tuotenro ' + (it.sku || ''), 'FiTuote.dc.html?id=' + it.id] };
    });
    // lavatyyppi ja kapasiteetti jokaiselle lavatuotteelle (PALLET_RULES)
    Object.keys(c).forEach(function (k) { var pa = palletOf({ fr: c[k].fr, n: c[k].sv[0], perPall: c[k].perPall }); if (pa) { c[k].pt = pa.type; c[k].per = pa.per; } });
    return c;
  }
  function readCart() {
    try { var c = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); if (c && c.items) return c; } catch (e) {}
    return { items: [], zip: '' };
  }
  function writeCart(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) {} }
  // ?demo korvaa aina korin demokorilla, jotta demolinkissä ei näy aiempien demojen jäänteitä
  if (/[?&]demo\b/.test(location.search)) {
    writeCart({ items: [{ id: 'comp-1050', qty: 1 }, { id: 'ventil', qty: 1 }], zip: '' });
  }
  window.SBCart = {
    get catalog() { return catalog(); },
    items: function () { return readCart().items; },
    lines: function (lang) {
      return readCart().items.filter(function (i) { return catalog()[i.id]; }).map(function (i) {
        var p = catalog()[i.id], t = p[lang] || p.fi;
        var price = i.agreed != null ? i.agreed : p.price;
        return { id: i.id, name: t[0], meta: t[1], href: t[2], price: price, qty: i.qty, quote: price == null, agreed: i.agreed != null, fr: p.fr, kg: p.kg, pt: p.pt, per: p.per };
      });
    },
    add: function (id, qty) {
      var c = readCart(), found = c.items.filter(function (i) { return i.id === id; })[0];
      if (found) found.qty += qty || 1; else c.items.push({ id: id, qty: qty || 1 });
      writeCart(c); schedule();
    },
    setItems: function (items) { var c = readCart(); c.items = items.map(function (i) { var o = { id: i.id, qty: i.qty }; if (i.agreed) o.agreed = i.price; return o; }); writeCart(c); schedule(); },
    hasQuote: function () { return readCart().items.some(function (i) { return catalog()[i.id] && catalog()[i.id].price == null && i.agreed == null; }); },
    count: function () { return readCart().items.reduce(function (s, i) { return s + i.qty; }, 0); },
    zip: function () { return readCart().zip || ''; },
    setZip: function (z) { var c = readCart(); c.zip = z; writeCart(c); },
    clear: function () { writeCart({ items: [], zip: readCart().zip }); schedule(); },
    // Kassan valinnat kiitossivulle (maksutapa, toimitustapa). Tyhjenevät clear():n mukana.
    setMeta: function (k, v) { var c = readCart(); c.meta = Object.assign({}, c.meta, (function () { var o = {}; o[k] = v; return o; })()); writeCart(c); },
    meta: function (k) { var m = readCart().meta || {}; return k ? m[k] : m; },
    // Korin rahti rahtimallin kohdan 3.2 mukaan. lines: [{ id, fr, kg, qty, quote }] (id tai pt/per kertoo lavatyypin)
    // Palauttaa { price, key, label, note, options, pallets, quote }. quote = true: yli 5 lavaa, rahti offeroidaan (price null).
    // opts.trace = true lisää tulokseen trace-taulukon (Fraktlabbet): jokainen tarkistettu ehto luvuineen. Ei vaikuta hintaan.
    freight: function (lines, lang, opts) {
      lang = lang || 'fi';
      var tr = opts && opts.trace ? [] : null;
      var step = function (rule, check, values, hit) { tr.push({ rule: rule, check: check, values: values, hit: hit }); };
      var done = function (r) { if (tr) { r.trace = tr; if (n) r.palletTypes = n; } return r; };
      var f1 = function (x) { return String(Math.round(x * 10) / 10); };
      var all = lines || this.lines(lang);
      var ls = all.filter(function (l) { return !l.quote; });
      if (tr) step('0', 'Lines without a shop price are left out of this calculation (the cart page turns such a cart into a quote request)', (all.length - ls.length) + ' of ' + all.length + ' lines left out', all.length > ls.length);
      if (!ls.length) return done({ price: 0, label: '', options: [] });
      // Painoportaat koko korille (rahtimalli.md 3.2, esimerkkiarvot, SB vahvistaa):
      // ombud enintään 20 kg, kotiinkuljetus pakettina enintään 30 kg, tung kotiinkuljetus enintään 150 kg, sen yli lava;
      // lavalla kulkee muita tuotteita enintään 1 000 kg; yli 5 lavaa tarjoukseen.
      var OMB_KG = FREIGHT_OMBUD_MAX_KG, HOME_KG = FREIGHT_HOME_MAX_KG, HEAVY_KG = FREIGHT_HEAVY_MAX_KG, RIDER_KG = FREIGHT_RIDER_MAX_KG, PALL_KG = FREIGHT_PALLET_MAX_KG, MAX_PALL = FREIGHT_MAX_PALLETS, PT = PALLET_TYPES;
      var W = 0, riderKg = 0, largeQty = 0, hasGeneral = false, unknownPall = false, noKg = [], has = {}, share = {};
      ls.forEach(function (l) {
        var kg = l.kg == null ? 0 : l.kg * l.qty, pa = null;
        has[l.fr] = true;
        W += kg;
        if (l.fr === 'pall' || l.fr === 'plint') {
          var c = l.id ? catalog()[l.id] : null;
          pa = l.pt ? { type: l.pt, per: l.per } : c && c.pt ? { type: c.pt, per: c.per } : palletOf({ fr: l.fr, n: l.name });
          // Vain omat lavatyypit (plintit, betonikannet) lasketaan kappaleina. Muu lavatavara lasketaan painona kuten muut tuotteet.
          if (pa.type === 'general') { riderKg += kg; hasGeneral = true; }
          else share[pa.type] = (share[pa.type] || 0) + l.qty / pa.per;
          // Lavatuote ilman painoa ei pääse kotiinkuljetukseen (3.2 kohta 6). Muu tuote ilman painoa lasketaan 0 kg:ksi.
          if (l.kg == null) unknownPall = true;
        } else {
          riderKg += kg;
          if (l.fr === 'skrym') largeQty += l.qty;
          // Huomautus vain, kun puuttuva paino voi muuttaa rahtia (useampi kappale tai muu kuin pakettituote)
          if (l.kg == null && (l.qty > 1 || l.fr !== 'ombud') && noKg.indexOf(l.name) < 0) noKg.push(l.name);
        }
      });
      var T = function (sv, fi) { return lang === 'sv' ? sv : fi; };
      var same = T('Samma pris i hela Sverige.', 'Sama hinta koko Ruotsiin.');
      // Sääntö 1: jos tuotteelta puuttuu paino tai rahtiprofiili, kauppa ei laske rahtia, vaan kori lähtee tarjouspyyntönä kuten
      // sääntö 0, ja SB tekee tarjouksen rahteineen Fortnoxissa (Olli 4.12., tilauspolku-v3-4-12.md, rahtimalli.md 3.2).
      // Aiempi maksulinkkipolku (D24 1.12.) poistui. Tarjoustuote (sääntö 0) ratkaistaan ennen tätä korisivulla.
      var KNOWN_FR = { ombud: 1, skrym: 1, pall: 1, plint: 1 };
      var missing = ls.filter(function (l) { return l.kg == null || !KNOWN_FR[l.fr]; });
      if (tr) step('1', 'Any line without weight or freight profile?', missing.length ? missing.map(function (l) { return l.qty + ' x ' + (l.name || l.id || l.fr); }).join(', ') : 'all lines have a weight and a profile', missing.length > 0);
      if (missing.length) {
        var mn = T('Frakten för de här produkterna ingår i offerten. Skicka varukorgen som offertförfrågan, så får du offerten med frakt inom 1 arbetsdag.', 'Laskemme näiden tuotteiden rahdin tarjouksessa. Lähetä kori tarjouspyyntönä, niin saat tarjouksen rahteineen 1 arkipäivässä.');
        return done({ price: null, quote: true, noKg: true, key: 'offert', label: T('i offerten', 'tarjouksessa'), priceTxt: T('Ingår i offerten', 'Sisältyy tarjoukseen'), note: mn,
          options: [{ id: 'offert', label: T('Frakt ingår i offerten', 'Rahti sisältyy tarjoukseen'), text: mn, price: null }] });
      }
      var kgTxt = Math.round(W).toLocaleString('sv-SE') + ' kg';
      var money = function (n) { return Math.round(n).toLocaleString('sv-SE') + ' kr'; };
      // Tuote ilman painoa lasketaan 0 kg:ksi (tuotedatasta puuttuu paino), joten rahti voi tarkentua: kerrotaan se asiakkaalle.
      var nk = noKg.filter(Boolean).length ? ' ' + T('Vikt saknas för ' + noKg.filter(Boolean).join(', ') + ', så frakten kan justeras.', 'Painotieto puuttuu tuotteelta ' + noKg.filter(Boolean).join(', ') + ', joten rahti voi tarkentua.') : '';
      var home = function (txt) { return { price: FREIGHT_HOME_PRICE, key: 'skrym', label: T('Hemleverans', 'Kotiinkuljetus'), note: same + nk, options: [{ id: 'skrym', label: T('Hemleverans', 'Kotiinkuljetus'), text: txt + same + nk, price: FREIGHT_HOME_PRICE }] }; };
      var heavyLbl = T('Hemleverans, tungt gods', 'Kotiinkuljetus, raskas tavara');
      var heavy = function (txt) { return { price: FREIGHT_HEAVY_PRICE, key: 'tung', label: heavyLbl, note: same + nk, options: [{ id: 'tung', label: heavyLbl, text: txt + same + nk, price: FREIGHT_HEAVY_PRICE }] }; };
      var hasPall = Object.keys(share).length > 0 || hasGeneral;   // lavatavaraa korissa
      var hasOwn = Object.keys(share).length > 0;                    // omia lavatyyppejä (plintit, betonikannet)
      var wTxt = T('Ordern väger ' + kgTxt + '. ', 'Tilaus painaa ' + kgTxt + '. ');
      // Yli 10 isoa tuotetta ei mahdu pakettina eikä raskaana kotiinkuljetuksena: suoraan lavalle painosta riippumatta.
      if (largeQty > FREIGHT_LARGE_PER_PALLET) unknownPall = true;
      if (tr) {
        var sh = Object.keys(share).map(function (k) { return k + ' ' + f1(share[k] * 100) + '% of a pallet'; });
        step('', 'Totals', 'total ' + f1(W) + ' kg, large items ' + largeQty + ', pallet goods ' + (hasPall ? 'yes' : 'no') + (sh.length ? ' (own pallet types: ' + sh.join(', ') + ')' : '') + ', other goods ' + f1(riderKg) + ' kg', null);
      }
      // 1 Koko kori enintään 30 kg: kotiinkuljetus pakettina, myös lavatuotteilla (kevyt lavatilaus)
      var c3 = W <= HOME_KG && !unknownPall && (hasPall || has.skrym || W > OMB_KG);
      if (tr) step('3', 'Total <= ' + HOME_KG + ' kg and at most ' + FREIGHT_LARGE_PER_PALLET + ' large items, and the cart is not small items only at <= ' + OMB_KG + ' kg', f1(W) + ' kg, ' + largeQty + ' large, ' + (hasPall || has.skrym ? 'has pallet or large goods' : 'small items only'), c3);
      if (c3) return done(home(wTxt));
      // 2b Koko kori yli 30 kg mutta enintään 150 kg: tung kotiinkuljetus rahtina kotiovelle, myös lavatuotteilla
      var c4 = W > HOME_KG && W <= HEAVY_KG && !unknownPall;
      if (tr) step('4', 'Total over ' + HOME_KG + ' kg and <= ' + HEAVY_KG + ' kg, at most ' + FREIGHT_LARGE_PER_PALLET + ' large items', f1(W) + ' kg, ' + largeQty + ' large', c4);
      if (c4) return done(heavy(T('Ordern väger ' + kgTxt + ' och körs hem som gods. ', 'Tilaus painaa ' + kgTxt + ' ja ajetaan kotiin rahtina. ')));
      var c5 = hasPall || W > HEAVY_KG || largeQty > FREIGHT_LARGE_PER_PALLET;
      if (tr) step('5', 'Pallet goods in the cart, total over ' + HEAVY_KG + ' kg, or more than ' + FREIGHT_LARGE_PER_PALLET + ' large items', (hasPall ? 'pallet goods' : 'no pallet goods') + ', ' + f1(W) + ' kg, ' + largeQty + ' large', c5);
      if (c5) {
        // 2 Lavat: lavatuotteet osuuksina lavatyypeittäin (summa pyöristetään ylöspäin), eri tyypit lasketaan yhteen.
        // Muut tuotteet kulkevat lavojen mukana enintään 1 000 kg; sen yli ne vievät lisää yleislavoja.
        // Ilman lavatuotteita yli 150 kg:n kori menee yleislavoille painon mukaan (enintään 800 kg per lava).
        var n = {};
        Object.keys(share).forEach(function (k) { n[k] = Math.ceil(share[k] - 1e-9); });
        // Isot tuotteet vievät tilaa: lavoja vähintään kappalemäärän mukaan (FREIGHT_LARGE_PER_PALLET). Plinttilavojen mukana kulkee enintään 1 000 kg ja 10 isoa tuotetta.
        var nLarge = Math.ceil(largeQty / FREIGHT_LARGE_PER_PALLET);
        var extra = hasOwn ? Math.max(riderKg > RIDER_KG ? Math.ceil((riderKg - RIDER_KG) / PALL_KG) : 0, Math.ceil(Math.max(0, largeQty - FREIGHT_LARGE_PER_PALLET) / FREIGHT_LARGE_PER_PALLET)) : Math.max(1, Math.ceil(W / PALL_KG), nLarge);
        if (extra) n.general = (n.general || 0) + extra;
        var pallets = 0, pp = 0;
        Object.keys(n).forEach(function (k) { pallets += n[k]; pp += n[k] * PT[k].price; });
        if (tr) {
          Object.keys(share).forEach(function (k) { step('5', 'Own pallet type ' + k + ': shares added up and rounded up', f1(share[k] * 100) + '% of a pallet = ' + n[k] + ' pallet(s)', null); });
          step('5', hasOwn ? 'Other goods ride free on those pallets up to ' + RIDER_KG + ' kg and ' + FREIGHT_LARGE_PER_PALLET + ' large items; extra general pallets for what is over, whichever needs more'
            : 'No own pallet types: general pallets, one per started ' + PALL_KG + ' kg or per started ' + FREIGHT_LARGE_PER_PALLET + ' large items, whichever is more, at least one',
            hasOwn ? 'other goods ' + f1(riderKg) + ' kg, ' + largeQty + ' large: ' + extra + ' extra general pallet(s)' : f1(W) + ' kg = ' + Math.ceil(W / PALL_KG) + ', ' + largeQty + ' large = ' + nLarge + ': ' + extra + ' general pallet(s)', null);
          step('5', 'Pallet price', Object.keys(n).map(function (k) { return n[k] + ' x ' + k + ' ' + PT[k].price + ' kr'; }).join(' + ') + ' = ' + pp + ' kr', null);
          step('6', 'More than ' + MAX_PALL + ' pallets?', pallets + ' pallet(s)', pallets > MAX_PALL);
        }
        var pl = pallets + ' ' + T(pallets === 1 ? 'pall' : 'pallar', pallets === 1 ? 'lava' : 'lavaa');
        var why = hasOwn ? (riderKg > RIDER_KG ? T('Övriga produkter väger ' + Math.round(riderKg).toLocaleString('sv-SE') + ' kg och behöver egna pallar. ', 'Muut tuotteet painavat ' + Math.round(riderKg).toLocaleString('sv-SE') + ' kg ja tarvitsevat omat lavat. ')
            : riderKg > 0 ? T('Lättare produkter följer med pallen utan extra kostnad. ', 'Kevyemmät tuotteet kulkevat lavan mukana ilman lisähintaa. ') : '')
          : T('Ordern väger ' + kgTxt + ', så den skickas på pall. ', 'Tilaus painaa ' + kgTxt + ', joten se lähtee lavalla. ');
        // 3 Yli 5 lavaa: rahti offeroidaan, eikä sitä lisätä summaan
        if (pallets > MAX_PALL) {
          var qn = T('Över ' + MAX_PALL + ' pallar räknar vi frakten i en offert.', 'Yli ' + MAX_PALL + ' lavan rahdin laskemme tarjouksessa.');
          return done({ price: null, quote: true, key: 'offert', pallets: pallets, estimate: pp, label: pl, priceTxt: T('Ingår i offerten', 'Sisältyy tarjoukseen'), note: qn,
            options: [{ id: 'offert', label: T('Frakt ingår i offerten, ', 'Rahti sisältyy tarjoukseen, ') + pl, text: qn, price: null }] });
        }
        return done({ price: pp, key: 'pall', pallets: pallets, label: T('Pall, ', 'Lava, ') + pl, note: same + nk, options: [{ id: 'pall', label: T('Pallfrakt, ', 'Lavarahti, ') + pl, text: why + same + nk, price: pp }] });
      }
      if (tr) step('3', 'Large item in the cart (no pickup point)', has.skrym ? 'yes' : 'no', !!has.skrym);
      if (has.skrym) return done(home(T('Stora lock levereras hem. ', 'Isot kannet toimitetaan kotiin. ')));
      if (tr) step('2', 'Only small items and total <= ' + OMB_KG + ' kg', f1(W) + ' kg', true);
      return done({ price: FREIGHT_OMBUD_PRICE, key: 'ombud', label: T('Paket till ombud', 'Paketti noutopisteeseen'), note: nk.trim(), options: [
        { id: 'ombud', label: T('Paket till ombud', 'Paketti noutopisteeseen'), text: T('Hämta hos närmaste utlämningsställe.', 'Nouda lähimmästä noutopisteestä.') + nk, price: FREIGHT_OMBUD_PRICE },
        { id: 'dorr', label: T('Paket hem till dörren', 'Paketti kotiovelle'), text: T('Lämnas vid dörren eller kvitteras.', 'Jätetään ovelle tai kuitataan.'), price: FREIGHT_HOME_PRICE } ] });
    }
  };

  // Rahtiteksti yhdelle kappaleelle (kategoriakortti, tuotesivu): sama tulos kuin korissa yhdellä kappaleella.
  // it: catalog.js-tuote { n, fr, kg, price } tai tuoteapurin tuote. vat: 'exkl' näyttää hinnan ilman arvonlisäveroa (oletus SBVat).
  // Palauttaa esim. "Frakt från 172 kr", "Frakt 590 kr", "Hemleverans, tungt gods 1 240 kr" tai "Pallfrakt från 2 400 kr".
  window.SBFreight.unit = function (it, lang, vat) {
    lang = lang === 'sv' ? 'sv' : 'fi';
    if (!it) return '';
    if (it.price == null || it.fr === 'offert') return FR.offert[lang];
    var ex = (vat || window.SBVat.get()) === 'exkl';
    var fr = it.fr || window.SBFreight(it).key;
    var n = Array.isArray(it.n) ? it.n[0] : (it.n || it.name || (it.sv && it.sv[0]) || '');
    var pa = it.pt ? { type: it.pt, per: it.per } : palletOf({ fr: fr, n: n, perPall: it.perPall });
    var f = window.SBCart.freight([{ fr: fr, kg: it.kg, qty: 1, name: n, pt: pa && pa.type, per: pa && pa.per }], lang);
    // Paino puuttuu tai yli 5 lavaa jo yhdellä kappaleella: rahti tarjouksessa, kuten korissa (ei "Pallfrakt från 0 kr")
    if (f.price == null || f.key === 'offert') return FR.offert[lang];  // I09: aina "Frakt ingår i offerten"
    var kr = Math.round(ex ? f.price / 1.25 : f.price).toLocaleString('sv-SE') + ' kr';
    var sv = lang === 'sv';
    if (f.key === 'ombud') return (sv ? 'Frakt från ' : 'Rahti alkaen ') + kr;
    if (f.key === 'skrym') return (sv ? 'Frakt ' : 'Rahti ') + kr;
    if (f.key === 'tung') return (sv ? 'Hemleverans, tungt gods ' : 'Kotiinkuljetus, raskas tavara ') + kr;
    return (sv ? 'Pallfrakt från ' : 'Lavarahti alkaen ') + kr;
  };

  // ---------- definitions ----------
  var defs = {};

  function scopeCss(css, name) {
    var pre = '[data-c="' + name + '"]';
    return css.replace(/([^{}]+)\{([^{}]*)\}/g, function (_, sel, body) {
      var parts = sel.split(',').map(function (p) {
        p = p.trim();
        if (!p || /^(html|body)\b/.test(p)) return '';
        return pre + ' ' + p + ', ' + pre + p.replace(/^[a-z]+/i, function (t) { return ':is(' + t + ')'; });
      }).filter(Boolean);
      return parts.length ? parts.join(', ') + '{' + body + '}' : '';
    });
  }

  function readDef(doc, scopeName) {
    var xdc = doc.querySelector('x-dc');
    // Pohja inerttiin dokumenttiin: sen kuvia ei haeta, ennen kuin build() täyttää reiät
    var inert = document.implementation.createHTMLDocument('');
    var tpl = inert.createDocumentFragment();
    if (xdc) {
      var helmet = xdc.querySelector('helmet');
      if (helmet) {
        Array.prototype.slice.call(helmet.childNodes).forEach(function (n) {
          if (n.nodeType !== 1) return;
          var c = document.importNode(n, true);
          if (scopeName && c.localName === 'style') c.textContent = scopeCss(c.textContent, scopeName);
          document.head.appendChild(c);
        });
        helmet.parentNode.removeChild(helmet);
      }
      Array.prototype.slice.call(xdc.childNodes).forEach(function (n) {
        tpl.appendChild(inert.importNode(n, true));
      });
    }
    var script = doc.querySelector('script[type="text/x-dc"]');
    var Comp;
    if (script) {
      Comp = new Function('DCLogic', script.textContent + '\n;return typeof Component !== "undefined" ? Component : null;')(DCLogic);
    }
    return { tpl: tpl, Comp: Comp || DCLogic };
  }

  function collectImports(frag, out) {
    Array.prototype.forEach.call(frag.querySelectorAll ? frag.querySelectorAll('dc-import') : [], function (el) {
      var n = el.getAttribute('name');
      if (n && out.indexOf(n) < 0) out.push(n);
    });
    return out;
  }

  function loadDef(name) {
    if (defs[name]) return Promise.resolve(defs[name]);
    return fetch(name + '.dc.html', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (txt) {
      var doc = new DOMParser().parseFromString(txt, 'text/html');
      var def = readDef(doc, name);
      defs[name] = def;
      return Promise.all(collectImports(def.tpl, []).map(loadDef)).then(function () { return def; });
    });
  }

  // ---------- evaluation ----------
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var ONLY_HOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.');
    var cur;
    for (var i = scope.length - 1; i >= 0; i--) {
      if (scope[i] && Object.prototype.hasOwnProperty.call(scope[i], parts[0])) { cur = scope[i][parts[0]]; break; }
    }
    for (var j = 1; j < parts.length && cur != null; j++) cur = cur[parts[j]];
    return cur;
  }

  function attrVal(el, name, scope) {
    var raw = el.getAttribute(name) || '';
    var m = raw.match(ONLY_HOLE);
    return lookup(m ? m[1] : raw, scope);
  }

  function interp(str, scope) {
    return str.replace(HOLE, function (_, e) {
      var v = lookup(e, scope);
      return v == null || v === false ? '' : String(v);
    });
  }

  function camel(name) { return name.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  // ---------- render ----------
  var handlers = [];
  var instances = {};
  var rootDef = null;
  var mount = null;
  var BOOL = { checked: 1, disabled: 1, selected: 1, open: 1, hidden: 1, required: 1, readonly: 1, multiple: 1 };

  function build(nodes, scope, key, out) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.nodeType === 3) { out.push(document.createTextNode(interp(n.nodeValue, scope))); continue; }
      if (n.nodeType !== 1) continue;
      var tag = n.localName;
      var k = key + '.' + i;
      if (tag === 'sc-for') {
        var list = attrVal(n, 'list', scope) || [];
        var as = n.getAttribute('as') || 'item';
        for (var j = 0; j < list.length; j++) {
          var s = {}; s[as] = list[j];
          build(n.childNodes, scope.concat([s]), k + '[' + j + ']', out);
        }
        continue;
      }
      if (tag === 'sc-if') {
        if (attrVal(n, 'value', scope)) build(n.childNodes, scope, k, out);
        continue;
      }
      if (tag === 'helmet') continue;
      if (tag === 'dc-import') {
        var name = n.getAttribute('name');
        var def = defs[name];
        if (!def) continue;
        var props = {};
        Array.prototype.forEach.call(n.attributes, function (a) {
          if (a.name === 'name' || a.name.indexOf('hint-') === 0) return;
          var m = a.value.match(ONLY_HOLE);
          props[camel(a.name)] = m ? lookup(m[1], scope) : interp(a.value, scope);
        });
        var inst = instances[k];
        if (!inst || inst.__def !== def) { inst = new def.Comp(props); inst.__def = def; instances[k] = inst; }
        else inst.props = props;
        var part = build(def.tpl.childNodes, [inst.renderVals() || {}], k, []);
        part.forEach(function (c) { if (c.nodeType === 1) c.setAttribute('data-c', name); out.push(c); });
        continue;
      }
      out.push(buildEl(n, scope, k));
    }
    return out;
  }

  function buildEl(n, scope, k) {
    var el = n.namespaceURI && n.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(n.namespaceURI, n.localName)
      : document.createElement(n.localName);
    var selectValue;
    var evs = null;
    Array.prototype.forEach.call(n.attributes, function (a) {
      var nm = a.name;
      if (nm.indexOf('hint-') === 0) return;
      var m = a.value.match(ONLY_HOLE);
      if (m) {
        var v = lookup(m[1], scope);
        if (/^on[a-z]+$/.test(nm)) {
          if (typeof v === 'function') { evs = evs || {}; evs[nm.slice(2)] = v; }
          return;
        }
        if (nm === 'value' && n.localName === 'select') { selectValue = v; return; }
        if (BOOL[nm]) { if (v) el.setAttribute(nm, ''); return; }
        if (v == null || v === false) return;
        el.setAttribute(nm, String(v));
      } else {
        el.setAttribute(nm, a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value);
      }
    });
    if (evs) { handlers.push(evs); el.setAttribute('data-h', String(handlers.length - 1)); }
    var kids = build(n.localName === 'template' ? n.content.childNodes : n.childNodes, scope, k, []);
    kids.forEach(function (c) { el.appendChild(c); });
    if (selectValue !== undefined) {
      Array.prototype.forEach.call(el.querySelectorAll('option'), function (o) {
        var ov = o.hasAttribute('value') ? o.getAttribute('value') : o.textContent;
        if (String(ov) === String(selectValue)) o.setAttribute('selected', ''); else o.removeAttribute('selected');
      });
    }
    if (n.localName === 'a') {
      var href = el.getAttribute('href');
      if (href === '#') el.setAttribute('data-noop', '');
    }
    return el;
  }

  // ---------- patch ----------
  function syncAttrs(from, to) {
    var i, a;
    for (i = from.attributes.length - 1; i >= 0; i--) {
      a = from.attributes[i];
      if (!to.hasAttribute(a.name)) {
        if (a.name === 'open' && from.localName === 'details') continue;
        from.removeAttribute(a.name);
      }
    }
    for (i = 0; i < to.attributes.length; i++) {
      a = to.attributes[i];
      if (a.name === 'open' && from.localName === 'details') continue;
      if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
    }
    var tag = from.localName;
    if (tag === 'input') {
      var type = (to.getAttribute('type') || 'text').toLowerCase();
      if (type === 'checkbox' || type === 'radio') from.checked = to.hasAttribute('checked');
      else { var tv = to.getAttribute('value') || ''; if (from.value !== tv) from.value = tv; }
    } else if (tag === 'textarea') {
      if (from.value !== to.textContent) from.value = to.textContent;
    } else if (tag === 'option') {
      from.selected = to.hasAttribute('selected');
    }
  }

  function patch(from, to) {
    var fc = from.childNodes, tc = to.childNodes;
    var i;
    for (i = 0; i < tc.length; i++) {
      var t = tc[i], f = fc[i];
      if (!f) { from.appendChild(t.cloneNode(true)); continue; }
      if (f.nodeType !== t.nodeType || (f.nodeType === 1 && (f.localName !== t.localName || f.namespaceURI !== t.namespaceURI))) {
        from.replaceChild(t.cloneNode(true), f);
        continue;
      }
      if (f.nodeType === 3) { if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue; continue; }
      if (f.nodeType === 1) { syncAttrs(f, t); patch(f, t); }
    }
    while (fc.length > tc.length) from.removeChild(from.lastChild);
    if (from.localName === 'select') {
      var sel = to.querySelector('option[selected]');
      if (sel) {
        var idx = Array.prototype.indexOf.call(to.querySelectorAll('option'), sel);
        if (from.selectedIndex !== idx) from.selectedIndex = idx;
      }
    }
  }

  function render() {
    if (!rootDef) return;
    handlers = [];
    if (!instances.root) instances.root = new rootDef.Comp({});
    var vals = instances.root.renderVals() || {};
    var fresh = document.createElement('div');
    build(rootDef.tpl.childNodes, [vals], 'root', []).forEach(function (c) { fresh.appendChild(c); });
    if (!mount.firstChild) {
      while (fresh.firstChild) mount.appendChild(fresh.firstChild);
    } else {
      patch(mount, fresh);
    }
  }

  // ---------- events ----------
  function findHandler(target, type) {
    var el = target && target.nodeType === 1 ? target : target && target.parentElement;
    while (el && el !== document.body) {
      var id = el.getAttribute && el.getAttribute('data-h');
      if (id != null && handlers[id] && handlers[id][type]) return handlers[id][type];
      el = el.parentElement;
    }
    return null;
  }

  function wire() {
    ['click', 'input', 'change'].forEach(function (type) {
      mount.addEventListener(type, function (e) {
        var h = findHandler(e.target, type);
        if (h) h(e);
        if (type === 'click') {
          var a = e.target.closest && e.target.closest('a[data-noop]');
          if (a) e.preventDefault();
        }
      });
    });
    mount.addEventListener('submit', function (e) {
      var h = findHandler(e.target, 'submit');
      // Lomake ilman käsittelijää mutta action-osoitteella (yläpalkin haku) lähtee tavalliseen tapaan
      if (!h && e.target.getAttribute && e.target.getAttribute('action')) return;
      e.preventDefault();
      if (h) h(e);
    });
  }

  function start() {
    var def = readDef(document);
    var xdc = document.querySelector('x-dc');
    mount = document.createElement('div');
    mount.id = 'sb-proto';
    if (xdc) xdc.parentNode.replaceChild(mount, xdc); else document.body.appendChild(mount);
    var names = collectImports(def.tpl, []);
    Promise.all(names.map(loadDef)).then(function () {
      rootDef = def;
      wire();
      render();
      if (location.hash) {
        var t = document.getElementById(location.hash.slice(1));
        if (t) t.scrollIntoView();
      }
    }).catch(function (err) {
      mount.textContent = 'Prototyypin lataus epäonnistui: ' + err;
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
