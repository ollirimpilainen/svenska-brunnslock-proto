/*
 * Tuoteapuri (Hitta rätt produkt): yksi yhteinen apuri kaikille sivuille (Olli 7.12.2026 Oskarin kommentin pohjalta:
 * "kolmen erillisen apurin sijaan aina sivupaneeliin").
 * - Sama kysymyssarja ja sama täsmäys kaikkialla: DEF alla (siirretty sellaisenaan SvSortimentin GDEF:stä).
 * - Yksi paneelikomponentti: SvGuidePanel.dc.html. Kaksi tuloksen esitystapaa:
 *   mode 'list' = kategoriasivu (SvSortiment), vastaukset rajaavat listaa ja näkyvät aktiivisina suodattimina;
 *   mode 'fit'  = tuotesivu (SvProdukt), tulos kertoo, sopiiko tämä tuote, ja jos ei, mitkä tuotteet sopivat.
 * - Aloitussivu (SvProduktguide) vie kategoriaan paneeli auki: href().
 * Osoite: ?kat=<apuri>&gpanel=<apuri>[&gs=<vaihe 0..>][&<kysymys>=<vastaus>...], esim.
 *   SvSortiment.dc.html?kat=brunnslock&gpanel=brunnslock&typ=betong
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : globalThis;
  const LANG = 'sv';
  const L2 = (sv, fi) => (LANG === 'fi' ? fi : sv);
  const CLS_ORDER = ['A15', 'B125', 'C250', 'D400', 'E600', 'F900'];
  const PAGE = { cat: L2('SvSortiment.dc.html', 'FiValikoima.dc.html'), product: L2('SvProdukt.dc.html', 'FiTuote.dc.html') };
  const clsAtLeast = (i, k) => k === 'A15' || (i.cls || []).some((c) => CLS_ORDER.indexOf(c) >= CLS_ORDER.indexOf(k));

  // ---------- kysymykset ja täsmäys (ennen 7.12. SvSortimentin GDEF, sama logiikka) ----------
  // Mitat: renkaan sisämitta osuu kannen välille rlo..rhi; luukun aukko ±50 mm, sama toleranssi kuin kategorian Annat mått.
  // has = tuotteella on tieto, jota kysymys testaa (tuotesivun tulos: tiedon puuttuessa "bekräftas", ei "passar inte").
  const DEF = {
    brunnslock: { subs: ['latta-brunnslock'], noun: L2('locket', 'kansi'), nounAlt: L2('lock', 'kannet'), qs: [
      { id: 'typ', title: L2('Vilken typ av brunn har du?', 'Millainen kaivo sinulla on?'), help: L2('Svaret väljer lätta lock för betongbrunnar eller lock för plastbrunnar.', 'Vastaus valitsee kevyet kannet betonikaivoihin tai kannet muovikaivoihin.'),
        opts: [{ v: 'betong', l: L2('Betongbrunn', 'Betonikaivo'), t: L2('Betongring eller kona', 'Betonirengas tai kartio'), test: (i) => i.well === 'betong' },
          { v: 'plast', l: L2('Plastbrunn', 'Muovikaivo'), t: L2('Slätt eller korrugerat plaströr', 'Sileä tai korrugoitu muoviputki'), test: (i) => i.well === 'plast' }] },
      { id: 'last', title: L2('Vad ska köra över locket?', 'Mitä kannen yli ajetaan?'), help: L2('Det avgör belastningsklassen.', 'Se ratkaisee kuormitusluokan.'),
        opts: [['A15', L2('Ingenting, gräs eller rabatt', 'Ei mitään, nurmikko tai kukkapenkki'), 'A15', L2('gräs och rabatt', 'nurmikon ja kukkapenkin')], ['B125', L2('Personbil, uppfart', 'Henkilöauto, piha'), 'B125', L2('personbil och uppfart', 'henkilöauton ja pihan')], ['C250', L2('Lätt lastbil, parkering', 'Kevyt kuorma-auto, pysäköinti'), 'C250', L2('lätt lastbil och parkering', 'kevyen kuorma-auton ja pysäköinnin')], ['D400', L2('Tung trafik, väg', 'Raskas liikenne, tie'), 'D400', L2('tung trafik och väg', 'raskaan liikenteen ja tien')]].map((r) => ({ v: r[0], l: r[1], t: r[2], f: r[3], test: (i) => clsAtLeast(i, r[0]) })) },
      { id: 'mm', title: L2('Hur stort är hålet i ringen?', 'Kuinka suuri renkaan aukko on?'), help: L2('Mät ringens innermått från kant till kant.', 'Mittaa renkaan sisämitta reunasta reunaan.'),
        sizes: (A) => (A.typ === 'plast' ? [315, 400, 600] : [600, 800, 900, 1000]), test: (i, v) => i.rlo != null && v >= i.rlo && v <= (i.rhi != null ? i.rhi : i.rlo), chip: (v) => L2('Ring ', 'Rengas ') + v + ' mm',
        has: (i) => i.rlo != null } ] },
    luckor: { subs: ['markluckor', 'golvluckor', 'inspektions-och-sakerhetsluckor', 'krypgrundsluckor', 'durkplatsluckor'], noun: L2('luckan', 'luukku'), nounAlt: L2('luckor', 'luukut'), qs: [
      { id: 'plats', title: L2('Var ska luckan sitta?', 'Mihin luukku tulee?'), help: L2('Svaret väljer produktgrupp.', 'Vastaus valitsee tuoteryhmän.'),
        opts: [{ v: 'mark', l: L2('Utomhus i mark', 'Ulos maahan'), t: L2('Gård, väg, brunn eller grönyta', 'Piha, tie, kaivo tai viheralue'), test: (i) => i.sub === 'markluckor' && !/evakuering/i.test(i.n) },
          { v: 'golv', l: L2('Golv, vägg eller krypgrund', 'Lattia, seinä tai ryömintätila'), t: L2('Inspektions- och golvluckor', 'Tarkastus- ja lattialuukut'), test: (i) => ['golvluckor', 'krypgrundsluckor', 'durkplatsluckor'].indexOf(i.sub) >= 0 || (i.sub === 'inspektions-och-sakerhetsluckor' && !/säkerhet/i.test(i.n)) },
          { v: 'sakerhet', l: L2('Säkerhet och utrymning', 'Turva ja poistuminen'), t: L2('Evakueringslucka', 'Evakuointiluukku'), test: (i) => /säkerhet|evakuering/i.test(i.n) }] },
      { id: 'last', title: L2('Vad ska passera över luckan?', 'Mitä luukun yli kulkee?'), help: L2('Välj det tyngsta som kan hamna på luckan.', 'Valitse raskain, mitä luukun päälle voi tulla.'),
        opts: [['A15', L2('Bara personer', 'Vain ihmisiä'), 'A15', L2('gående', 'jalankulun')], ['B125', L2('Personbil', 'Henkilöauto'), 'B125', L2('personbil', 'henkilöauton')], ['C250', L2('Lastbil, gata', 'Kuorma-auto, katu'), 'C250', L2('lastbil och gata', 'kuorma-auton ja kadun')], ['E600', L2('Truck, industri', 'Trukki, teollisuus'), 'E600', L2('truck och industri', 'trukin ja teollisuuden')], ['F900', L2('Hamn, flygplats', 'Satama, lentokenttä'), 'F900', L2('hamn och flygplats', 'sataman ja lentokentän')]].map((r) => ({ v: r[0], l: r[1], t: r[2], f: r[3], test: (i) => clsAtLeast(i, r[0]) })) },
      { id: 'mm', title: L2('Hur stor är öppningen?', 'Kuinka suuri aukko on?'), help: L2('Fyrkantig öppning, sidans längd. Vi visar luckor inom ±50 mm.', 'Neliön muotoinen aukko, sivun pituus. Näytämme luukut ±50 mm:n sisällä.'),
        sizes: () => [500, 600, 700, 800, 900], test: (i, v) => !!(i.ow && i.ol) && Math.abs(i.ow - v) <= 50 && Math.abs(i.ol - v) <= 50, chip: (v) => L2('Öppning ', 'Aukko ') + v + ' × ' + v + ' mm',
        has: (i) => !!(i.ow && i.ol) } ] }
  };
  DEF.brunnslock.qs[1].has = DEF.luckor.qs[1].has = (i) => (i.cls || []).length > 0;

  // Täsmäys: sama kuin ennen SvSortimentin gPass
  const pass = (gid, A) => (i) => { const D = DEF[gid]; if (!D) return true; if (D.subs.indexOf(i.sub) < 0) return false; return D.qs.every((q) => { const v = A[q.id]; if (v == null) return true; if (q.sizes) return q.test(i, v); const o = q.opts.find((x) => x.v === v); return !o || o.test(i); }); };
  // Kategorian rajaus (ensisijainen tai toissijainen kategoria), kuten SvSortimentin catItems
  const inCat = (gid) => (i) => i.cat === gid || (i.sec || []).some((x) => x.split('/')[0] === gid);
  const matches = (gid, A, items) => items.filter(inCat(gid)).filter(pass(gid, A));
  // Apuri kategorialle: pääkategorian listaus tai alakategoria, joka kuuluu apuriin (ennen GCAT ja GUIDE_OF)
  const forCat = (cat, sub) => (DEF[cat] && (!sub || DEF[cat].subs.indexOf(sub) >= 0) ? cat : '');
  // Apuri tuotteelle (tuotesivun painike): tuotteen oma kategoria ja alakategoria
  const forItem = (it) => (it && DEF[it.cat] && DEF[it.cat].subs.indexOf(it.sub) >= 0 ? it.cat : '');

  const optOf = (q, v) => (q.sizes ? null : q.opts.find((o) => o.v === v));
  const labelOf = (q, v) => (q.sizes ? q.chip(v) : (optOf(q, v) || {}).l);
  // Vastausten siivous osoitteesta tai toiselta sivulta: vain tunnetut vastaukset, mitat numeroina
  const clean = (gid, src) => { const D = DEF[gid], A = {}; if (!D) return A; D.qs.forEach((q) => { const v = src[q.id]; if (v == null || v === '') return; if (q.sizes) { const n = parseInt(v, 10); if (n > 0) A[q.id] = n; } else if (optOf(q, v)) A[q.id] = v; }); return A; };
  const firstOpen = (gid, A) => { const qs = DEF[gid].qs; const i = qs.findIndex((q) => A[q.id] == null); return i < 0 ? qs.length - 1 : i; };
  const params = (gid, A, step) => { const o = ['gpanel=' + gid]; if (step != null) o.push('gs=' + step); DEF[gid].qs.forEach((q) => { if (A && A[q.id] != null) o.push(q.id + '=' + encodeURIComponent(A[q.id])); }); return o.join('&'); };
  // Kategoriasivu, paneeli auki. step: vaihe (0 = ensimmäinen kysymys); ilman sitä ensimmäinen vastaamaton.
  const href = (gid, A, step) => PAGE.cat + '?kat=' + gid + '&' + params(gid, A || {}, step);
  const productHref = (id, gid, A) => PAGE.product + '?id=' + id + (gid ? '&' + params(gid, A || {}) : '');
  // Osoitteesta: { gid, A, step } tai null
  const fromParams = (search) => {
    let qp; try { qp = new URLSearchParams(search || ''); } catch (e) { return null; }
    const gid = qp.get('gpanel');
    if (!gid || !DEF[gid]) return null;
    const src = {}; qp.forEach((v, k) => { src[k] = v; });
    const A = clean(gid, src);
    const gs = parseInt(qp.get('gs'), 10);
    return { gid: gid, A: A, step: gs >= 0 ? Math.min(gs, DEF[gid].qs.length - 1) : firstOpen(gid, A), hasStep: gs >= 0 };
  };
  // Aktiiviset suodattimet (kategoriasivun Valda filter)
  const chips = (gid, A) => DEF[gid].qs.filter((q) => A[q.id] != null).map((q) => ({ id: q.id, label: labelOf(q, A[q.id]) }));

  // ---------- tuotesivun tulos: sopiiko tämä tuote ----------
  const nf = (n) => String(n);
  const lc = (s) => String(s || '').charAt(0).toLowerCase() + String(s || '').slice(1);
  const range = (a, b) => (a === b ? nf(a) : nf(a) + '-' + nf(b)) + ' mm';
  const clsTxt = (i) => (i.cls || []).slice().sort((a, b) => CLS_ORDER.indexOf(a) - CLS_ORDER.indexOf(b)).join(', ');
  // Rivi per vastattu kysymys: ok (sopii), no (ei sovi), unk (tieto puuttuu tuotteelta, vahvistetaan).
  // ok = sama testi kuin listassa, joten "passar" tarkoittaa aina, että tuote on myös kategorian listassa samoilla vastauksilla.
  const row = (gid, q, it, v) => {
    const ok = q.sizes ? q.test(it, v) : optOf(q, v).test(it);
    if (!ok && q.has && !q.has(it)) return { st: 'unk', text: q.id === 'last' ? L2('Belastningsklassen bekräftar vi', 'Kuormitusluokka vahvistetaan') : L2('Måttet bekräftar vi', 'Mitta vahvistetaan') };
    if (q.id === 'mm' && gid === 'brunnslock') { const hi = it.rhi != null ? it.rhi : it.rlo; return { st: ok ? 'ok' : 'no', text: ok ? L2('Passar ring ' + nf(v) + ' mm', 'Sopii renkaaseen ' + nf(v) + ' mm') : L2('Passar inte ring ' + nf(v) + ' mm (lockets mått ' + range(it.rlo, hi) + ')', 'Ei sovi renkaaseen ' + nf(v) + ' mm (kannen mitta ' + range(it.rlo, hi) + ')') }; }
    if (q.id === 'mm') { const o = nf(it.ow) + ' × ' + nf(it.ol) + ' mm'; return { st: ok ? 'ok' : 'no', text: ok ? L2('Passar öppning ' + nf(v) + ' × ' + nf(v) + ' mm', 'Sopii aukkoon ' + nf(v) + ' × ' + nf(v) + ' mm') : L2('Passar inte öppning ' + nf(v) + ' × ' + nf(v) + ' mm (fri öppning ' + o + ')', 'Ei sovi aukkoon ' + nf(v) + ' × ' + nf(v) + ' mm (vapaa aukko ' + o + ')') }; }
    const o = optOf(q, v);
    if (q.id === 'last') return { st: ok ? 'ok' : 'no', text: (ok ? L2('Klarar ', 'Kestää ') : L2('Klarar inte ', 'Ei kestä ')) + o.f + ((it.cls || []).length ? ' (' + L2('klass ', 'luokka ') + clsTxt(it) + ')' : '') };
    // typ ja plats: tuotteen oma vaihtoehto
    const mine = q.opts.find((x) => x.test(it));
    return { st: ok ? 'ok' : 'no', text: ok ? L2('Passar ', 'Sopii: ') + lc(o.l) : L2('Gjord för ', 'Tehty: ') + lc(mine ? mine.l : '') };
  };
  // cfg: { items, fmt(price), pick(item) samaan kokoperheeseen ilman sivunlatausta }
  const verdict = (gid, it, A, cfg) => {
    const D = DEF[gid], c = cfg || {};
    const rows = D.qs.filter((q) => A[q.id] != null).map((q) => Object.assign({ q: q.id }, row(gid, q, it, A[q.id])));
    const st = !rows.length ? 'none' : rows.some((r) => r.st === 'no') ? 'no' : rows.some((r) => r.st === 'unk') ? 'unk' : 'yes';
    const all = matches(gid, A, c.items || []).filter((x) => x.id !== it.id);
    const famOf = (x) => x.fam || 'p' + x.id;
    const numKey = (s) => (String(s || '').match(/\d+/g) || []).map(Number);
    const bySize = (a, b) => { const x = numKey(a.sz), y = numKey(b.sz); for (let k = 0; k < Math.max(x.length, y.length); k++) { if ((x[k] || 0) !== (y[k] || 0)) return (x[k] || 0) - (y[k] || 0); } return 0; };
    const fact = (x) => [gid === 'brunnslock' ? (x.rlo != null ? L2('Passar ring ', 'Sopii renkaaseen ') + range(x.rlo, x.rhi != null ? x.rhi : x.rlo) : '') : (x.ow && x.ol ? L2('Fri öppning ', 'Vapaa aukko ') + nf(x.ow) + ' × ' + nf(x.ol) + ' mm' : ''),
      (x.cls || []).length ? L2('Klass ', 'Luokka ') + clsTxt(x) : L2('Klass bekräftas', 'Luokka vahvistetaan')].filter(Boolean).join(' · ');
    const entry = (x, same) => ({ name: x.n, meta: fact(x), price: x.price == null ? L2('Pris på offert', 'Hinta tarjouksella') : (c.fmt ? c.fmt(x.price) : x.price + ' kr'),
      href: productHref(x.id, gid, A), pick: same && c.pick ? (e) => { if (e && e.preventDefault) e.preventDefault(); c.pick(x); } : null });
    // 1) sama tuote muissa ko'oissa, kokojärjestyksessä; 2) muut sopivat tuotteet, yksi kortti per kokoperhe, myydyin koko ensin
    const same = it.fam ? all.filter((x) => x.fam === it.fam).sort(bySize) : [];
    const seen = {}, other = [];
    all.filter((x) => !it.fam || x.fam !== it.fam).sort((a, b) => (b.sold || 0) - (a.sold || 0)).forEach((x) => { const k = famOf(x); if (!seen[k]) { seen[k] = 1; other.push(x); } });
    const nFam = new Set(all.concat(st === 'yes' ? [it] : []).map(famOf)).size;
    const noun = D.noun, nounAlt = D.nounAlt;
    return {
      st: st, yes: st === 'yes', no: st === 'no', unk: st === 'unk', none: st === 'none',
      rows: rows.map((r) => ({ text: r.text, mark: r.st === 'ok' ? '✓' : r.st === 'no' ? '✗' : '?', markStyle: r.st === 'ok' ? 'color: #1f7a1f' : r.st === 'no' ? 'color: #b3261e' : 'color: #8a6d00', aria: r.st === 'ok' ? L2('Ja', 'Kyllä') : r.st === 'no' ? L2('Nej', 'Ei') : L2('Bekräftas', 'Vahvistetaan') })),
      title: st === 'yes' ? L2('Ja, ' + noun + ' passar dina svar', 'Kyllä, ' + noun + ' sopii vastauksiisi') : st === 'no' ? L2('Nej, ' + noun + ' passar inte', 'Ei, ' + noun + ' ei sovi') : st === 'unk' ? L2('Nästan: en sak bekräftar vi', 'Melkein: yksi asia vahvistetaan') : L2('Inga svar än', 'Ei vielä vastauksia'),
      lead: st === 'yes' ? L2('Du kan lägga det i varukorgen direkt.', 'Voit lisätä sen ostoskoriin heti.') : st === 'no' ? (same.length || other.length ? L2('Här är det som passar dina svar.', 'Nämä sopivat vastauksiisi.') : L2('Inget i sortimentet passar alla svar. Ring oss eller begär offert.', 'Mikään valikoiman tuote ei sovi kaikkiin vastauksiin. Soita tai pyydä tarjous.')) : st === 'unk' ? L2('Ring 0920-52 00 56 så kontrollerar vi, eller välj något som passar alla dina svar.', 'Soita 0920-52 00 56, niin tarkistamme, tai valitse jokin, joka sopii kaikkiin vastauksiisi.') : L2('Svara på frågorna så ser du om ' + noun + ' passar.', 'Vastaa kysymyksiin, niin näet, sopiiko ' + noun + '.'),
      hasSame: st !== 'yes' && same.length > 0, sameH: L2('Samma ' + (gid === 'luckor' ? 'lucka' : 'lock') + ' i en storlek som passar', 'Sama tuote sopivassa koossa'), same: same.slice(0, 6).map((x) => entry(x, true)),
      hasOther: st !== 'yes' && other.length > 0, otherH: same.length ? L2('Andra ' + nounAlt + ' som passar', 'Muut sopivat') : L2(nounAlt.charAt(0).toUpperCase() + nounAlt.slice(1) + ' som passar dina svar', 'Vastauksiisi sopivat'), other: other.slice(0, 4).map((x) => entry(x, false)),
      hasAll: st !== 'none' && nFam > 0, allHref: href(gid, A), allTxt: L2('Visa alla ' + nFam + ' i sortimentet', 'Näytä kaikki ' + nFam + ' valikoimassa')
    };
  };

  // ---------- paneelin näkymä (SvGuidePanel.dc.html) ----------
  // cfg: { gid, A, step, mode: 'list'|'fit', set({ A, step }), close(),
  //        list: { countTxt, showTxt }, fit: { item, items, fmt, pick, buy: { href, onClick, label } } }
  const ost = (on) => 'display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; min-height: 56px; padding: 10px 14px; border-radius: 10px; font: inherit; cursor: pointer; color: #111111; ' + (on ? 'border: 2px solid #111111; background: #f5f5f4' : 'border: 1px solid #bdbdbb; background: #ffffff');
  const panel = (cfg) => {
    const D = DEF[cfg.gid]; if (!D) return {};
    const A = cfg.A || {}, n = D.qs.length, fit = cfg.mode === 'fit';
    const st = fit && cfg.step === 'result' ? n : Math.max(0, Math.min(cfg.step || 0, n - 1));
    const isResult = fit && st === n;
    const q = isResult ? null : D.qs[st];
    const go = (s) => cfg.set({ step: s >= n ? 'result' : s });
    const setA = (v) => cfg.set({ A: Object.assign({}, A, { [q.id]: v }), step: fit ? (st + 1 >= n ? 'result' : st + 1) : Math.min(st + 1, n - 1) });
    // Listatilassa valitun vastauksen klikkaus poistaa sen (kuten ennen); tuotesivulla se vahvistaa vastauksen ja siirtyy eteenpäin
    const opts = !q ? [] : q.sizes ? q.sizes(A).map((v) => ({ v: v, l: v + ' mm', t: '' })) : q.opts;
    const base = {
      isList: !fit, isFit: fit, isQ: !isResult, isResult: isResult, closeTxt: L2('Stäng', 'Sulje'), close: cfg.close,
      stepTxt: isResult ? L2('Resultat', 'Tulos') : L2('Fråga ', 'Kysymys ') + (st + 1) + L2(' av ', ' / ') + n,
      title: q ? q.title : '', help: q ? q.help : '',
      opts: !q ? [] : opts.map((o) => ({ label: o.l, text: o.t, on: String(A[q.id] === o.v), style: ost(A[q.id] === o.v), pick: () => setA(A[q.id] === o.v && !fit ? null : o.v) }))
        .concat([{ label: L2('Vet inte', 'En tiedä'), text: L2('Hoppa över frågan', 'Ohita kysymys'), on: 'false', style: ost(false), pick: () => setA(null) }]),
      hasBack: st > 0, back: () => go(st - 1), backTxt: L2('‹ Föregående fråga', '‹ Edellinen kysymys'),
      hasNext: st < n - 1, next: () => go(st + 1), nextTxt: L2('Nästa fråga', 'Seuraava kysymys')
    };
    if (!fit) return Object.assign(base, { countTxt: cfg.list.countTxt, showTxt: cfg.list.showTxt });
    const f = cfg.fit, v = verdict(cfg.gid, f.item, A, f);
    return Object.assign(base, {
      countTxt: '', showTxt: '', resultTxt: L2('Visa resultat', 'Näytä tulos'), toResult: () => go(n),
      v: v, editTxt: L2('Ändra svaren', 'Muuta vastauksia'), edit: () => go(0),
      hasBuy: v.st === 'yes' && !!f.buy, buy: f.buy || {}
    });
  };

  W.SBFinder = { DEF: DEF, CLS_ORDER: CLS_ORDER, pass: pass, inCat: inCat, matches: matches, forCat: forCat, forItem: forItem, clean: clean, firstOpen: firstOpen,
    params: params, href: href, productHref: productHref, fromParams: fromParams, chips: chips, labelOf: labelOf, verdict: verdict, panel: panel };
})();
