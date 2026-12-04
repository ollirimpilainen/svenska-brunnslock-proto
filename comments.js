/*
 * Svenska Brunnslock proto: kommenttikerros (pinnikommentointi ilman kirjautumista).
 * Mallina Finmatecin kerros (fmc). Yksi tiedosto, ei riippuvuuksia, tuo oman CSS:n.
 *
 * Asetukset: window.SBC_CONFIG ennen tata tiedostoa. Kaikki kentat ovat valinnaisia.
 *   store:    'local' (oletus, selaimen localStorage) tai 'remote' (REST, ks. endpoint);
 *             Finmatecin nimet 'rest' ja url kayvat myos
 *   endpoint: remote-sailon osoite (WP-lisaosa tools/wp-plugin/sb-proto-comments.php,
 *             reitti /wp-json/sbc/v1/comments), sama sopimus kuin Finmatecin lisaosassa
 *             (GET ?project=&page= palauttaa { comments }, POST text/plain JSON
 *             { project, page, action: add | reply | resolve, ... })
 *   project:  projektin tunnus sailossa, oletus 'svenska-brunnslock-proto'
 *   token:    remote: valinnainen jaettu tunnus (lisaosan SBC_TOKEN)
 *   poll:     remote: paivitysvali millisekunteina, 0 = ei paivitysta
 *   root:     sivun sisallon valitsin (ajonaikaisen kirjaston mount), varalla body
 *   queryKeys: kyselyparametrit, jotka erottavat sivut (tuote ja kategoria)
 *   shortcut: pikanappain kommentointitilaan, '' = ei pikanappainta
 *
 * Remoteen vaihto yhdella rivilla: SBC_REMOTE support.js:ssa (ohje docs/kommentit-wp.md), tai
 *   window.SBC_CONFIG = { store: 'remote', endpoint: 'https://example.kinsta.cloud/wp-json/sbc/v1/comments' };
 *
 * Kerros ei kosketa sivun omaa asettelua: kaikki UI on yhdessa juuressa, joka on
 * <html>-elementin lapsi bodyn jalkeen. Pinnit ovat dokumenttikoordinaateissa ja
 * lasketaan uudelleen (kuristettuna) koon, vierityksen ja DOM-muutosten jalkeen.
 */
(function () {
  'use strict';
  if (window.__sbcLoaded) return;
  window.__sbcLoaded = true;

  /* ---------- asetukset ---------- */
  var DEFAULTS = {
    store: 'local',
    endpoint: '',
    project: 'svenska-brunnslock-proto',
    token: '',
    poll: 20000,
    root: '#sb-proto',
    queryKeys: ['id', 'kat'],
    shortcut: 'c'
  };
  var CFG = {};
  var k;
  for (k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) CFG[k] = DEFAULTS[k];
  var USER = window.SBC_CONFIG;
  if (USER && typeof USER === 'object') {
    for (k in USER) if (Object.prototype.hasOwnProperty.call(USER, k) && USER[k] !== undefined) CFG[k] = USER[k];
  }
  /* Finmatecin asetusnimet kayvat myos: store 'rest' ja url (comments_config.js) */
  if (!CFG.endpoint && CFG.url) CFG.endpoint = CFG.url;
  var REMOTE = (CFG.store === 'remote' || CFG.store === 'rest') && !!CFG.endpoint;

  /* Näkyvät tekstit ruotsiksi (asiakas on ruotsalainen, Olli 4.12.2026). */
  var T = {
    group: 'Kommentarer',
    mode: 'Kommentera', modeOn: 'Avsluta',
    hint: 'Klicka där du vill kommentera. Esc avslutar.',
    add: 'Lägg till kommentar', thread: 'Kommentar', resolvedTag: 'löst',
    name: 'Ditt namn', text: 'Skriv en kommentar', replyPh: 'Skriv ett svar',
    send: 'Skicka', reply: 'Svara', cancel: 'Avbryt', close: 'Stäng',
    resolve: 'Markera som löst', reopen: 'Öppna igen',
    show: 'Visa lösta', hide: 'Dölj lösta', showShort: 'Lösta',
    open1: 'öppen', open: 'öppna', next: 'Gå till nästa öppna kommentar',
    err: 'Det gick inte att spara. Försök igen.',
    loadErr: 'Det gick inte att hämta kommentarerna.',
    approx: 'Platsen är ungefärlig: det kommenterade stället finns inte i den här vyn.'
  };

  var MOBILE_MAX = 760;
  var NAMEKEY = 'sbc:name';
  var ANCHOR_SEL = 'section, header, footer, main, nav, aside, article, form, [id]';
  var CONTENT = 'h1,h2,h3,h4,h5,h6,p,li,a,button,label,input,select,textarea,img,video,picture,svg,figure,' +
    'blockquote,td,th,b,strong,em,small,span,div';

  /* ---------- tila ---------- */
  var PAGE = pageKey();
  var items = [];
  var mode = false, showRes = false, draft = null, selected = null, pop = null, hint = null;
  var pinEls = {}, posOf = {}, nextIdx = 0, pollTimer = null, started = false, loadFailed = false;
  /* hidas WP (4.12. noin 20 s per pyyntö): haku, joka alkoi ennen tallennusta tai sen aikana, ei saa kumota tallennusta */
  var writeGen = 0, writesPending = 0, loadsPending = 0;
  function write(p) {
    writeGen++; writesPending++;
    return p.then(function (v) { writesPending--; writeGen++; return v; },
      function (e) { writesPending--; writeGen++; throw e; });
  }
  var ui, layer, bar, countBtn, resBtn, modeBtn, modeLabel, styleEl;
  var bodyMo = null, htmlMo = null, ro = null, watchedBody = null;

  /* ---------- apurit ---------- */
  function pageKey() {
    var last = location.pathname.split('/').pop() || '';
    // Tuotesivu vaihtaa osoitteen kaupan poluksi (/butik/...): avain = avattu .dc-sivu + tuotteen polku
    var base = /\.html?$/i.test(last) || !CFG.doc ? (last.replace(/\.html?$/i, '') || 'index') : CFG.doc + '/' + last;
    var q = '';
    try {
      var sp = new URLSearchParams(location.search);
      (CFG.queryKeys || []).forEach(function (key) {
        var v = sp.get(key);
        if (v) q += (q ? '&' : '?') + key + '=' + v;
      });
    } catch (e) { /* vanha selain: pelkka tiedostonimi */ }
    return (base + q).slice(0, 180);
  }
  function storeKey() { return 'sbc:' + (CFG.project || 'proto') + ':' + PAGE; }
  function isMobile() { return (document.documentElement.clientWidth || window.innerWidth) <= MOBILE_MAX; }
  function inUi(n) { return !!(ui && n && (n === ui || ui.contains(n))); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (onClick) b.addEventListener('click', function (e) { e.stopPropagation(); safe(onClick, e); });
    return b;
  }
  function safe(fn, arg) { try { return fn(arg); } catch (e) { /* kerros ei saa kaataa sivua */ } }
  function extend(a, b) { for (var x in b) if (Object.prototype.hasOwnProperty.call(b, x)) a[x] = b[x]; return a; }
  function byId(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function who() { try { return localStorage.getItem(NAMEKEY) || ''; } catch (e) { return ''; } }
  function setWho(v) { try { localStorage.setItem(NAMEKEY, v); } catch (e) {} }
  function pad(n) { return ('0' + n).slice(-2); }
  function stamp(t) {
    var d = new Date(t || Date.now());
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '. ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- sailo ---------- */
  function lsRead() {
    try { var v = JSON.parse(localStorage.getItem(storeKey()) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function lsWrite(v) { try { localStorage.setItem(storeKey(), JSON.stringify(v)); } catch (e) {} }
  function lsEdit(id, fn) {
    var v = lsRead();
    v.forEach(function (c) { if (c.id === id) fn(c); });
    lsWrite(v);
  }
  function asJson(r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }
  function post(body) {
    var payload = extend({ project: CFG.project, page: PAGE }, body);
    if (CFG.token) payload.token = CFG.token;
    return fetch(CFG.endpoint, {
      method: 'POST', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(asJson).then(function (d) {
      if (!d || d.ok === false) throw new Error((d && d.error) || 'save');
      return d;
    });
  }
  var store = {
    list: function () {
      if (!REMOTE) return Promise.resolve(lsRead());
      var url = CFG.endpoint + (CFG.endpoint.indexOf('?') < 0 ? '?' : '&') +
        'project=' + encodeURIComponent(CFG.project) + '&page=' + encodeURIComponent(PAGE);
      return fetch(url, { credentials: 'omit', cache: 'no-store' }).then(asJson)
        .then(function (d) { return (d && Array.isArray(d.comments)) ? d.comments : []; });
    },
    add: function (c) {
      if (!REMOTE) { var v = lsRead(); v.push(c); lsWrite(v); return Promise.resolve(c); }
      return post({ action: 'add', comment: c }).then(function (d) { return d.comment || c; });
    },
    reply: function (id, r) {
      if (!REMOTE) { lsEdit(id, function (c) { (c.replies = c.replies || []).push(r); }); return Promise.resolve(null); }
      return post({ action: 'reply', id: id, reply: r }).then(function (d) { return d.comment || null; });
    },
    resolve: function (id, val) {
      if (!REMOTE) { lsEdit(id, function (c) { c.resolved = val; }); return Promise.resolve(null); }
      return post({ action: 'resolve', id: id, resolved: val }).then(function (d) { return d.comment || null; });
    }
  };
  function syncFromServer(c, fresh) { if (fresh && typeof fresh === 'object') extend(c, fresh); }

  /* ---------- ankkurit ----------
     Pinni kiinnittyy ensisijaisesti sisaltoelementtiin (otsikko, kappale, kortti, kuva):
     tagi + tekstin alku (kuvissa tiedostonimi) + monesko samanlainen ankkurin sisalla,
     ja klikkauskohta suhteessa elementin laatikkoon (ex, ey). Varalla ankkuri eli lahin
     osio tai id:llinen elementti (#id tai jarjestysnumero + luokat) ja kohta siina (sx, sy). */
  function rootEl() {
    var r = null;
    try { r = CFG.root ? document.querySelector(CFG.root) : null; } catch (e) { r = null; }
    return r || document.body;
  }
  function anchors(root) {
    var list = [root];
    try { list = list.concat([].slice.call(root.querySelectorAll(ANCHOR_SEL))); } catch (e) {}
    return list.filter(function (n) { return !inUi(n); });
  }
  function clsKey(n) {
    var c = typeof n.className === 'string' ? n.className : (n.getAttribute && n.getAttribute('class')) || '';
    return c.trim().split(/\s+/).slice(0, 3).join('.');
  }
  function goodId(n) { return n.id && /^[A-Za-z][\w:.\-]*$/.test(n.id) ? n.id : ''; }
  function keyOf(n, i) { var id = goodId(n); return id ? '#' + id : i + '|' + clsKey(n); }
  function anchorOf(target, root) {
    var list = null, n = target;
    while (n && n !== document.body && n !== document.documentElement) {
      if (n === root) break;
      if (n.matches && n.matches(ANCHOR_SEL) && root.contains(n)) {
        if (goodId(n)) return { el: n, key: '#' + n.id };
        list = list || anchors(root);
        var i = list.indexOf(n);
        if (i >= 0) return { el: n, key: keyOf(n, i) };
      }
      n = n.parentElement;
    }
    return { el: root, key: keyOf(root, 0) };
  }
  function elFor(key, root) {
    if (!key) return null;
    if (key.charAt(0) === '#') {
      var hit = document.getElementById(key.slice(1));
      return hit && (hit === root || root.contains(hit)) ? hit : null;
    }
    var list = anchors(root), i = parseInt(key, 10), cls = key.split('|')[1] || '';
    if (list[i] && clsKey(list[i]) === cls && !goodId(list[i])) return list[i];
    for (var j = 0; j < list.length; j++) if (!goodId(list[j]) && clsKey(list[j]) === cls) return list[j];
    return list[i] || null;
  }
  function textKey(n) {
    if (!n || !n.tagName) return '';
    var t = n.tagName.toLowerCase();
    if (t === 'img' || t === 'video' || t === 'source') {
      var src = n.getAttribute('src') || n.getAttribute('data-src') || n.getAttribute('poster') || '';
      return src ? 'src:' + src.split('?')[0].split('/').pop().slice(0, 70) : '';
    }
    var s = (n.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 60);
    if (s) return s;
    var a = n.getAttribute('aria-label') || n.getAttribute('alt') || n.getAttribute('title') ||
      n.getAttribute('placeholder') || n.getAttribute('name') || '';
    return a ? 'aria:' + a.toLowerCase().slice(0, 55) : '';
  }
  function shown(n) { var r = n.getBoundingClientRect(); return r.width > 0 || r.height > 0; }
  function contentEl(n, stop) {
    while (n && n !== stop && n !== document.body) {
      if (n.matches && n.matches(CONTENT)) {
        var key = textKey(n), r = n.getBoundingClientRect();
        if (key && r.width > 4 && r.height > 4 && r.height < window.innerHeight * 2) return n;
      }
      n = n.parentElement;
    }
    return null;
  }
  function sameAs(scope, t, key) {
    var out = [];
    try {
      [].slice.call(scope.querySelectorAll(t)).forEach(function (e) {
        if (!inUi(e) && textKey(e) === key && shown(e)) out.push(e);
      });
    } catch (e) {}
    return out;
  }
  function describe(n, scope) {
    var key = textKey(n), t = n.tagName.toLowerCase();
    return { t: t, k: key, i: Math.max(0, sameAs(scope, t, key).indexOf(n)) };
  }
  function findDescribed(c, root) {
    var d = c.el;
    if (!d || !d.t || !d.k) return null;
    var sec = elFor(c.anchor, root), list = sec ? sameAs(sec, d.t, d.k) : [];
    if (!list.length) list = sameAs(root, d.t, d.k);
    return list[d.i] || list[0] || null;
  }
  function docPos(c, root) {
    var sx = window.pageXOffset, sy = window.pageYOffset;
    var e = findDescribed(c, root);
    if (e) {
      var r = e.getBoundingClientRect();
      if (r.width || r.height) {
        return { x: r.left + sx + (c.ex == null ? 0.5 : c.ex) * r.width,
          y: r.top + sy + (c.ey == null ? 0.5 : c.ey) * r.height, exact: true };
      }
    }
    var sec = elFor(c.anchor, root), exact = !!sec && c.anchor.charAt(0) === '#' && !(c.el && c.el.k);
    if (!sec || !shown(sec)) { sec = root; exact = false; }
    var s = sec.getBoundingClientRect();
    if (!s.width && !s.height) return null;
    return { x: s.left + sx + (+c.sx || 0) * s.width, y: s.top + sy + (+c.sy || 0) * s.height, exact: exact };
  }

  /* ---------- CSS ---------- */
  var ACC = '#3b5bdb';
  var CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28'%3E" +
    "%3Cpath d='M7 3 H21 A4 4 0 0 1 25 7 V15 A4 4 0 0 1 21 19 H12 L4 26 L7 19 A4 4 0 0 1 3 15 V7 A4 4 0 0 1 7 3 Z' " +
    "fill='%233b5bdb' stroke='%23ffffff' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E\") 4 26, crosshair";
  var CSS = [
    '.sbc{--sbc-ink:#1f2328;--sbc-mut:#5f6670;--sbc-line:#dfe2e6;--sbc-soft:#f2f3f5;--sbc-acc:' + ACC + ';--sbc-bg:#fff;',
    '  position:absolute;top:0;left:0;width:0;height:0;z-index:2147483000;',
    '  font:400 13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--sbc-ink);',
    '  letter-spacing:normal;text-transform:none;text-align:left;}',
    '.sbc *,.sbc *::before,.sbc *::after{box-sizing:border-box;}',
    '.sbc button,.sbc input,.sbc textarea{font:inherit;color:inherit;margin:0;letter-spacing:normal;',
    '  text-transform:none;-webkit-appearance:none;appearance:none;}',
    '.sbc .sbc-x{display:none!important;}',
    '.sbc-layer{position:absolute;top:0;left:0;width:0;height:0;}',
    '.sbc .sbc-pin{position:absolute;width:30px;height:30px;margin:-30px 0 0 0;border:0;padding:0;',
    '  border-radius:15px 15px 15px 2px;background:var(--sbc-acc);color:#fff;font:600 13px/30px system-ui,sans-serif;',
    '  text-align:center;cursor:pointer;box-shadow:0 0 0 2px #fff,0 2px 10px rgba(31,35,40,.3);',
    '  transition:transform .12s ease;transform-origin:0 100%;}',
    '.sbc .sbc-pin:hover{transform:scale(1.12);}',
    '.sbc .sbc-pin:focus-visible{outline:3px solid rgba(59,91,219,.45);outline-offset:2px;}',
    '.sbc .sbc-pin.sbc-res{background:#8b929c;}',
    '.sbc .sbc-pin.sbc-approx{background:var(--sbc-ink);opacity:.75;}',
    '.sbc .sbc-pin.sbc-sel{transform:scale(1.12);box-shadow:0 0 0 2px #fff,0 0 0 5px rgba(59,91,219,.35),0 2px 10px rgba(31,35,40,.3);}',
    '.sbc .sbc-pin.sbc-draft{background:var(--sbc-ink);}',
    '.sbc-bar{position:fixed;right:18px;bottom:calc(18px + var(--sbc-off,0px) + env(safe-area-inset-bottom,0px));',
    '  z-index:2147483100;display:flex;align-items:center;gap:4px;padding:5px;border-radius:999px;',
    '  background:var(--sbc-bg);border:1px solid var(--sbc-line);box-shadow:0 6px 26px rgba(31,35,40,.18);',
    '  max-width:calc(100vw - 20px);}',
    '.sbc-bar button{border:0;background:none;cursor:pointer;border-radius:999px;color:var(--sbc-ink);',
    '  font:500 13px/1 system-ui,sans-serif;padding:10px 12px;white-space:nowrap;display:inline-flex;align-items:center;gap:7px;}',
    '.sbc-bar button:hover{background:var(--sbc-soft);}',
    '.sbc-bar button:focus-visible{outline:2px solid var(--sbc-acc);outline-offset:1px;}',
    '.sbc-bar .sbc-mode{background:var(--sbc-ink);color:#fff;}',
    '.sbc-bar .sbc-mode:hover{background:#30363d;}',
    '.sbc-bar .sbc-mode.sbc-on{background:var(--sbc-acc);}',
    '.sbc-bar .sbc-count{color:var(--sbc-mut);font-size:12px;}',
    '.sbc-dot{width:10px;height:10px;border-radius:5px 5px 5px 1px;background:currentColor;display:inline-block;flex:none;}',
    '.sbc-pop{position:absolute;z-index:2147483200;width:320px;background:var(--sbc-bg);color:var(--sbc-ink);',
    '  border:1px solid var(--sbc-line);border-radius:14px;box-shadow:0 12px 40px rgba(31,35,40,.24);overflow:hidden;',
    '  display:flex;flex-direction:column;max-height:70vh;}',
    '.sbc-pop .sbc-head{display:flex;align-items:center;gap:6px;padding:9px 10px 9px 14px;border-bottom:1px solid var(--sbc-line);flex:none;}',
    '.sbc-pop .sbc-head b{font:600 12px/1.2 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--sbc-mut);margin-right:auto;}',
    '.sbc-pop .sbc-head button{border:0;background:none;cursor:pointer;color:var(--sbc-mut);font:500 12px/1 system-ui,sans-serif;',
    '  padding:7px 8px;border-radius:7px;white-space:nowrap;}',
    '.sbc-pop .sbc-head button:hover{background:var(--sbc-soft);color:var(--sbc-ink);}',
    '.sbc-pop .sbc-head .sbc-resolve{color:var(--sbc-acc);}',
    '.sbc-thread{overflow:auto;padding:2px 0;flex:1 1 auto;min-height:0;}',
    '.sbc-msg{padding:10px 14px;}',
    '.sbc-msg+.sbc-msg{border-top:1px solid #eef0f2;}',
    '.sbc-who{display:flex;gap:8px;align-items:baseline;margin-bottom:2px;}',
    '.sbc-who b{font:600 13px/1.3 system-ui,sans-serif;}',
    '.sbc-who span{font:400 11px/1.3 system-ui,sans-serif;color:var(--sbc-mut);}',
    '.sbc-msg p{margin:0;font:400 13px/1.5 system-ui,sans-serif;white-space:pre-wrap;word-break:break-word;}',
    '.sbc-note{padding:8px 14px;font-size:12px;color:var(--sbc-mut);background:var(--sbc-soft);}',
    '.sbc-form{padding:10px 14px 12px;border-top:1px solid var(--sbc-line);display:grid;gap:8px;flex:none;}',
    '.sbc-form input,.sbc-form textarea{width:100%;border:1px solid var(--sbc-line);border-radius:9px;padding:8px 10px;',
    '  font:400 14px/1.45 system-ui,sans-serif;color:var(--sbc-ink);background:#fff;resize:vertical;display:block;}',
    '.sbc-form textarea{min-height:68px;}',
    '.sbc-form input:focus,.sbc-form textarea:focus{outline:2px solid rgba(59,91,219,.3);border-color:var(--sbc-acc);}',
    '.sbc-act{display:flex;gap:8px;align-items:center;}',
    '.sbc-act button{border:0;cursor:pointer;border-radius:9px;font:500 13px/1 system-ui,sans-serif;padding:10px 14px;}',
    '.sbc-act .sbc-send{background:var(--sbc-acc);color:#fff;}',
    '.sbc-act .sbc-send[disabled]{background:#c8ccd3;cursor:default;}',
    '.sbc-act .sbc-ghost{background:none;color:var(--sbc-mut);}',
    '.sbc-act .sbc-ghost:hover{background:var(--sbc-soft);color:var(--sbc-ink);}',
    '.sbc-hint{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483100;pointer-events:none;',
    '  background:var(--sbc-ink);color:#fff;border-radius:999px;padding:9px 16px;max-width:calc(100vw - 24px);',
    '  font:500 13px/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 6px 26px rgba(31,35,40,.25);}',
    '.sbc-hint.sbc-err{background:#9b1c1c;}',
    'html.sbc-on,html.sbc-on body,html.sbc-on body *{cursor:' + CURSOR + '!important;}',
    '@media (max-width:' + MOBILE_MAX + 'px){',
    '  .sbc-bar{right:10px;bottom:calc(12px + var(--sbc-off,0px) + env(safe-area-inset-bottom,0px));}',
    '  .sbc-bar button{padding:10px 11px;}',
    '  .sbc-pop.sbc-sheet{position:fixed;left:0!important;right:0;bottom:0;top:auto!important;width:auto;',
    '    max-height:78vh;border-radius:16px 16px 0 0;border-bottom:0;padding-bottom:env(safe-area-inset-bottom,0px);}',
    '  .sbc.sbc-sheet-open .sbc-bar{display:none;}',
    '  .sbc-hint{top:auto;bottom:calc(72px + var(--sbc-off,0px) + env(safe-area-inset-bottom,0px));}',
    '}',
    '@media print{.sbc{display:none!important;}}'
  ].join('\n');

  /* ---------- piirto ---------- */
  function visible() { return items.filter(function (c) { return showRes || !c.resolved; }); }
  function numberOf(c) { return items.indexOf(c) + 1; }

  function paint() {
    ensureAttached();
    if (location.pathname + location.search !== lastLoc) onLocation();
    var root = rootEl();
    if (!root || !layer) return;
    var seen = {};
    posOf = {};
    visible().forEach(function (c) {
      var p = docPos(c, root);
      if (!p) return;
      posOf[c.id] = p;
      seen[c.id] = true;
      var b = pinEls[c.id];
      if (!b) {
        b = el('button', 'sbc-pin');
        b.type = 'button';
        (function (id) {
          b.addEventListener('click', function (e) {
            e.stopPropagation();
            var it = byId(id);
            if (it) safe(function () { openThread(it, false); });
          });
        })(c.id);
        pinEls[c.id] = b;
        layer.appendChild(b);
      }
      var cls = 'sbc-pin' + (c.resolved ? ' sbc-res' : '') + (!p.exact && !c.resolved ? ' sbc-approx' : '') +
        (selected === c.id ? ' sbc-sel' : '');
      if (b.className !== cls) b.className = cls;
      var l = Math.round(p.x) + 'px', t = Math.round(p.y) + 'px';
      if (b.style.left !== l) b.style.left = l;
      if (b.style.top !== t) b.style.top = t;
      var num = String(numberOf(c));
      if (b.textContent !== num) b.textContent = num;
      var tip = (c.author || '?') + ': ' + String(c.text || '').slice(0, 80) +
        ((c.replies && c.replies.length) ? ' (+' + c.replies.length + ')' : '') + (p.exact ? '' : '\n' + T.approx);
      if (b.title !== tip) { b.title = tip; b.setAttribute('aria-label', T.thread + ' ' + num + '. ' + tip); }
      if (!b.parentNode) layer.appendChild(b);
    });
    for (var id in pinEls) {
      if (!seen[id]) { if (pinEls[id].parentNode) pinEls[id].parentNode.removeChild(pinEls[id]); delete pinEls[id]; }
    }
    paintDraft(root);
    paintBar();
    barOffset();
    if (pop && pop.reposition) pop.reposition();
  }
  var draftEl = null;
  function paintDraft(root) {
    if (!draft) { if (draftEl && draftEl.parentNode) draftEl.parentNode.removeChild(draftEl); return; }
    var p = docPos(draft, root) || { x: draft.x, y: draft.y };
    draft.x = p.x; draft.y = p.y;
    if (!draftEl) { draftEl = el('div', 'sbc-pin sbc-draft', '+'); draftEl.setAttribute('aria-hidden', 'true'); }
    draftEl.style.left = Math.round(p.x) + 'px';
    draftEl.style.top = Math.round(p.y) + 'px';
    if (draftEl.parentNode !== layer) layer.appendChild(draftEl);
  }
  function paintBar() {
    var open = 0, res = 0;
    items.forEach(function (c) { if (c.resolved) res++; else open++; });
    countBtn.textContent = open + ' ' + (open === 1 ? T.open1 : T.open);
    countBtn.classList.toggle('sbc-x', !open);
    var label = (showRes ? T.hide : (isMobile() ? T.showShort : T.show)) + ' (' + res + ')';
    if (resBtn.textContent !== label) resBtn.textContent = label;
    resBtn.setAttribute('aria-pressed', showRes ? 'true' : 'false');
    resBtn.classList.toggle('sbc-x', !res && !showRes);
    modeLabel.textContent = mode ? T.modeOn : T.mode;
    modeBtn.classList.toggle('sbc-on', mode);
    modeBtn.setAttribute('aria-pressed', mode ? 'true' : 'false');
  }
  /* Nosta palkki sivun omien alareunaan kiinnitettyjen palkkien (ostoskorin CTA,
     suodattimien "Näytä tulokset") ylapuolelle, ettei se peita niita. */
  function barOffset() {
    var off = 0;
    try {
      var vw = document.documentElement.clientWidth, vh = window.innerHeight;
      if (document.elementsFromPoint) {
        [vw - 30, vw - 150].forEach(function (x) {
          var hits = document.elementsFromPoint(Math.max(1, x), vh - 6), n = null;
          for (var i = 0; i < hits.length; i++) if (!inUi(hits[i])) { n = hits[i]; break; }
          for (var d = 0; n && d < 16 && n !== document.body && n !== document.documentElement; d++, n = n.parentElement) {
            var pos = window.getComputedStyle(n).position;
            if (pos === 'fixed' || pos === 'sticky') {
              var r = n.getBoundingClientRect();
              if (r.top > vh * 0.45 && r.bottom >= vh - 4) off = Math.max(off, Math.ceil(vh - r.top));
              break;
            }
          }
        });
      }
    } catch (e) { off = 0; }
    var v = off + 'px';
    if (bar.style.getPropertyValue('--sbc-off') !== v) {
      bar.style.setProperty('--sbc-off', v);
      if (hint) hint.style.setProperty('--sbc-off', v);
    }
  }

  /* ---------- kuristettu uudelleenpiirto ---------- */
  var pending = false, lastPaint = 0, GAP = 90;
  function schedule() {
    if (pending || !started) return;
    pending = true;
    var wait = Math.max(0, GAP - (Date.now() - lastPaint));
    setTimeout(function () {
      /* rAF ei aina tule (taustavalilehti, piilotettu kehys), joten varalla ajastin */
      var done = false;
      var run = function () {
        if (done) return;
        done = true; pending = false; lastPaint = Date.now(); safe(paint);
      };
      if (window.requestAnimationFrame && !document.hidden) window.requestAnimationFrame(run);
      setTimeout(run, 60);
    }, wait);
  }

  /* ---------- popover / alapaneeli ---------- */
  function closePop() {
    if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
    pop = null; selected = null;
    if (ui) ui.classList.remove('sbc-sheet-open');
  }
  function makePop(getPos) {
    /* closePop nollaa valinnan; openThread asettaa sen ennen tata, joten se pidetaan */
    var keep = selected;
    closePop();
    selected = keep;
    var p = el('div', 'sbc-pop');
    p.setAttribute('role', 'dialog');
    ui.appendChild(p);
    p.reposition = function () {
      var sheet = isMobile();
      p.classList.toggle('sbc-sheet', sheet);
      ui.classList.toggle('sbc-sheet-open', sheet);
      if (sheet) { p.style.left = ''; p.style.top = ''; return; }
      var pos = getPos();
      if (!pos) return;
      var w = p.offsetWidth, h = p.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
      var sx = window.pageXOffset, sy = window.pageYOffset;
      var left = Math.min(Math.max(sx + 10, pos.x + 20), sx + vw - w - 10);
      var top = pos.y + 8;
      if (top + h > sy + vh - 10 && pos.y - 38 - h > sy + 10) top = pos.y - 38 - h;
      p.style.left = Math.round(left) + 'px';
      p.style.top = Math.round(top) + 'px';
    };
    p.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); draft = null; closePop(); schedule(); }
    });
    pop = p;
    return p;
  }
  function header(title, extra) {
    var h = el('div', 'sbc-head');
    h.appendChild(el('b', '', title));
    if (extra) h.appendChild(extra);
    h.appendChild(btn('', T.close, function () { draft = null; closePop(); schedule(); }));
    return h;
  }
  function message(m) {
    var w = el('div', 'sbc-msg'), h = el('div', 'sbc-who');
    h.appendChild(el('b', '', m.author || '?'));
    h.appendChild(el('span', '', stamp(m.created)));
    w.appendChild(h);
    w.appendChild(el('p', '', String(m.text || '')));
    return w;
  }
  function form(placeholder, sendLabel, onSend, onCancel, initial) {
    var f = el('div', 'sbc-form');
    var name = el('input');
    name.type = 'text'; name.placeholder = T.name; name.value = who(); name.maxLength = 80;
    name.setAttribute('aria-label', T.name); name.autocomplete = 'name';
    var ta = el('textarea');
    ta.placeholder = placeholder; ta.maxLength = 4000; ta.setAttribute('aria-label', placeholder);
    /* epaonnistuneen tallennuksen teksti palautetaan, ettei kirjoitettu katoa */
    if (initial) ta.value = initial;
    var act = el('div', 'sbc-act');
    var send = btn('sbc-send', sendLabel, function () {
      if (send.disabled) return;
      var n = name.value.trim(), t = ta.value.trim();
      setWho(n);
      onSend(n, t);
    });
    var cancel = btn('sbc-ghost', T.cancel, onCancel);
    function check() { send.disabled = !(ta.value.trim() && name.value.trim()); }
    check();
    ta.addEventListener('input', check);
    name.addEventListener('input', check);
    ta.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !send.disabled) send.click();
    });
    /* nimi kysytaan kerran ja se jaa selaimeen (kuten Finmatecissa) */
    if (!who()) f.appendChild(name);
    f.appendChild(ta);
    act.appendChild(send);
    act.appendChild(cancel);
    f.appendChild(act);
    setTimeout(function () {
      var target = name.value ? ta : name;
      try { target.focus({ preventScroll: true }); } catch (e) { safe(function () { target.focus(); }); }
    }, 0);
    return f;
  }
  function bringIntoView(pos, force) {
    if (!pos) return;
    var vh = window.innerHeight, y = pos.y - window.pageYOffset;
    var limit = isMobile() ? vh * 0.3 : vh * 0.75;
    if (force || y < 40 || y > limit) {
      /* valiton vieritys: pehmea vieritys jaa taustalla usein kesken */
      window.scrollTo(window.pageXOffset, Math.max(0, pos.y - vh * (isMobile() ? 0.2 : 0.33)));
    }
  }
  function openDraft(d, initial) {
    draft = d;
    selected = null;
    safe(paint);
    var p = makePop(function () { return draft ? { x: draft.x, y: draft.y } : null; });
    p.setAttribute('aria-label', T.add);
    p.appendChild(header(T.add));
    p.appendChild(form(T.text, T.send, function (author, text) {
      var c = {
        id: newId('c'), page: PAGE, anchor: d.anchor, sx: d.sx, sy: d.sy, el: d.el, ex: d.ex, ey: d.ey,
        mode: isMobile() ? 'mobile' : 'desktop', author: author, text: text,
        created: Date.now(), resolved: false, replies: []
      };
      items.push(c);
      draft = null;
      closePop();
      setMode(false);
      write(store.add(c)).then(function (fresh) { syncFromServer(c, fresh); schedule(); })
        .catch(function () {
          /* ei jaeta tallentamatonta pinnia nakyviin: luonnos takaisin auki samalla tekstilla */
          items = items.filter(function (x) { return x !== c; });
          flash(T.err, true);
          if (!pop && !draft) safe(function () { openDraft(d, text); });
          else schedule();
        });
      safe(paint);
    }, function () { draft = null; closePop(); schedule(); }, initial));
    p.reposition();
    if (isMobile()) bringIntoView({ y: d.y }, false);
  }
  function openThread(c, scroll, initial) {
    draft = null;
    selected = c.id;
    var root = rootEl();
    var pos = root ? docPos(c, root) : null;
    if (!pos) { selected = null; return; }
    if (scroll || isMobile()) bringIntoView(pos, !!scroll);
    var p = makePop(function () { return posOf[c.id] || pos; });
    var resBtnPop = btn('sbc-resolve', c.resolved ? T.reopen : T.resolve, function () {
      c.resolved = !c.resolved;
      write(store.resolve(c.id, c.resolved)).then(function (fresh) { syncFromServer(c, fresh); schedule(); })
        .catch(function () { c.resolved = !c.resolved; flash(T.err, true); schedule(); });
      closePop();
      safe(paint);
    });
    var title = T.thread + ' ' + numberOf(c) + (c.resolved ? ' (' + T.resolvedTag + ')' : '');
    p.setAttribute('aria-label', title);
    p.appendChild(header(title, resBtnPop));
    if (!pos.exact) p.appendChild(el('div', 'sbc-note', T.approx));
    var th = el('div', 'sbc-thread');
    th.appendChild(message(c));
    (c.replies || []).forEach(function (r) { th.appendChild(message(r)); });
    p.appendChild(th);
    p.appendChild(form(T.replyPh, T.reply, function (author, text) {
      var r = { id: newId('r'), author: author, text: text, created: Date.now() };
      (c.replies = c.replies || []).push(r);
      write(store.reply(c.id, r)).then(function (fresh) {
        syncFromServer(c, fresh);
        if (selected === c.id && pop && !pop.contains(document.activeElement)) safe(function () { openThread(c, false); });
        schedule();
      }).catch(function () {
        c.replies = (c.replies || []).filter(function (x) { return x !== r; });
        flash(T.err, true);
        var ta = selected === c.id && pop ? pop.querySelector('textarea') : null;
        if (ta && !ta.value.trim()) safe(function () { openThread(c, false, text); });
        else schedule();
      });
      openThread(c, false);
    }, function () { closePop(); schedule(); }, initial));
    p.reposition();
    th.scrollTop = th.scrollHeight;
    safe(paint);
  }
  function nextOpen() {
    var open = items.filter(function (c) { return !c.resolved; });
    if (!open.length) return;
    var c = open[nextIdx % open.length];
    nextIdx = (nextIdx + 1) % open.length;
    setMode(false);
    openThread(c, true);
  }

  /* ---------- tila ---------- */
  function flash(text, bad) {
    if (hint && hint.parentNode) hint.parentNode.removeChild(hint);
    hint = el('div', 'sbc-hint' + (bad ? ' sbc-err' : ''), text);
    hint.setAttribute('role', 'status');
    hint.style.setProperty('--sbc-off', bar.style.getPropertyValue('--sbc-off') || '0px');
    ui.appendChild(hint);
    if (bad) {
      var mine = hint;
      setTimeout(function () { if (hint === mine) { if (hint.parentNode) hint.parentNode.removeChild(hint); hint = null; } }, 4500);
    }
  }
  function setMode(on) {
    mode = !!on;
    document.documentElement.classList.toggle('sbc-on', mode);
    if (mode) flash(T.hint);
    else if (hint && !hint.classList.contains('sbc-err')) { if (hint.parentNode) hint.parentNode.removeChild(hint); hint = null; }
    paintBar();
  }

  /* ---------- tapahtumat ---------- */
  function onDocClick(e) {
    if (inUi(e.target)) return;
    if (!mode) {
      if (pop) { draft = null; closePop(); schedule(); }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var root = rootEl();
    if (!root) return;
    var target = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
    if (!target) return;
    var a = anchorOf(target, root);
    var r = a.el.getBoundingClientRect();
    if (!r.width || !r.height) { a = { el: root, key: keyOf(root, 0) }; r = root.getBoundingClientRect(); }
    if (!r.width || !r.height) return;
    var ce = root.contains(target) ? contentEl(target, a.el) : null, d = null, ex = null, ey = null;
    if (ce && root.contains(ce)) {
      var cr = ce.getBoundingClientRect();
      d = describe(ce, a.el);
      ex = Math.min(1, Math.max(0, (e.clientX - cr.left) / cr.width));
      ey = Math.min(1, Math.max(0, (e.clientY - cr.top) / cr.height));
    }
    openDraft({
      anchor: a.key, sx: (e.clientX - r.left) / r.width, sy: (e.clientY - r.top) / r.height,
      el: d, ex: ex, ey: ey, x: e.clientX + window.pageXOffset, y: e.clientY + window.pageYOffset
    });
  }
  function onDocMouseDown(e) {
    /* kommentointitilassa sivun omat kentat ja valikot eivat aukea */
    if (mode && !inUi(e.target)) e.preventDefault();
  }
  function typing(t) {
    if (!t || !t.tagName) return false;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      if (pop) { draft = null; closePop(); schedule(); }
      else if (mode) setMode(false);
      return;
    }
    if (CFG.shortcut && e.key === CFG.shortcut && !mode && !e.metaKey && !e.ctrlKey && !e.altKey &&
      !typing(e.target) && !inUi(e.target)) {
      closePop();
      setMode(true);
    }
  }

  /* ---------- sivun vaihto (kyselyparametri muuttuu ilman latausta) ---------- */
  var lastLoc = location.pathname + location.search;
  function onLocation() {
    lastLoc = location.pathname + location.search;
    var next = pageKey();
    if (next === PAGE) return;
    PAGE = next;
    items = [];
    draft = null;
    closePop();
    load();
  }
  function load() {
    var asked = PAGE, gen = writeGen;
    loadsPending++;
    return store.list().then(function (v) {
      loadsPending--;
      loadFailed = false;
      if (asked !== PAGE || gen !== writeGen || writesPending) return;  /* vanhentunut: seuraava haku tuo tilanteen */
      items = (v || []).filter(function (c) { return c && c.id; });
      schedule();
    }).catch(function () {
      loadsPending--;
      if (REMOTE && !loadFailed) flash(T.loadErr, true);
      loadFailed = true;
      schedule();
    });
  }

  /* ---------- juuri ja vahdit ---------- */
  function ensureAttached() {
    var h = document.head || document.documentElement;
    if (styleEl && !styleEl.isConnected) h.appendChild(styleEl);
    if (ui && !ui.isConnected) document.documentElement.appendChild(ui);
    if (document.body && watchedBody !== document.body) watchBody();
  }
  function watchBody() {
    watchedBody = document.body;
    if (bodyMo) bodyMo.disconnect();
    if (window.MutationObserver) {
      bodyMo = new MutationObserver(schedule);
      bodyMo.observe(watchedBody, { childList: true, subtree: true, attributes: true, characterData: true });
    }
    if (ro) ro.disconnect();
    if (window.ResizeObserver) {
      ro = new ResizeObserver(schedule);
      ro.observe(watchedBody);
      ro.observe(document.documentElement);
    }
  }
  function buildUi() {
    styleEl = el('style');
    styleEl.id = 'sbc-style';
    styleEl.textContent = CSS;
    ui = el('div', 'sbc');
    ui.id = 'sbc-root';
    layer = el('div', 'sbc-layer');
    bar = el('div', 'sbc-bar');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', T.group);
    countBtn = btn('sbc-count', '', nextOpen);
    countBtn.title = T.next;
    resBtn = btn('', '', function () { showRes = !showRes; closePop(); safe(paint); });
    modeBtn = btn('sbc-mode', '', function () { closePop(); draft = null; setMode(!mode); safe(paint); });
    modeBtn.title = T.group;
    modeBtn.appendChild(el('i', 'sbc-dot'));
    modeLabel = el('span', '', T.mode);
    modeBtn.appendChild(modeLabel);
    bar.appendChild(countBtn);
    bar.appendChild(resBtn);
    bar.appendChild(modeBtn);
    ui.appendChild(layer);
    ui.appendChild(bar);
  }
  function start() {
    if (started) return;
    started = true;
    buildUi();
    ensureAttached();
    if (window.MutationObserver) {
      htmlMo = new MutationObserver(function () { ensureAttached(); schedule(); });
      htmlMo.observe(document.documentElement, { childList: true });
      if (document.head) htmlMo.observe(document.head, { childList: true });
    }
    document.addEventListener('click', function (e) { safe(onDocClick, e); }, true);
    document.addEventListener('mousedown', function (e) { safe(onDocMouseDown, e); }, true);
    document.addEventListener('keydown', function (e) { safe(onKey, e); });
    /* kuvat ja fontit muuttavat asettelua ilman DOM-muutosta */
    document.addEventListener('load', schedule, true);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('load', schedule);
    window.addEventListener('popstate', schedule);
    window.addEventListener('hashchange', schedule);
    window.addEventListener('pageshow', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule, function () {});
    safe(paint);
    load();
    if (REMOTE && CFG.poll > 0) {
      pollTimer = setInterval(function () {
        if (pop || draft || document.hidden || loadsPending || writesPending) return;
        load();
      }, Math.max(5000, +CFG.poll || 20000));
    }
  }

  /* pieni ohjelmallinen rajapinta testeille ja konsolille */
  window.SBC = {
    config: CFG,
    page: function () { return PAGE; },
    items: function () { return items.slice(); },
    repaint: function () { safe(paint); },
    setMode: function (on) { safe(function () { setMode(on); }); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { safe(start); });
  else safe(start);
})();
