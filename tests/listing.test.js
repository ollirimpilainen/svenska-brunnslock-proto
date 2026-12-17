// Kategoriasivun suodatinmäärien testit: node tests/listing.test.js (ei riippuvuuksia)
// Sääntö (facettihaku): suodattimen sisällä TAI, suodattimien välillä JA. Arvon määrä = tuoteperheet, jotka täyttävät
// MUIDEN suodattimien valinnat ja joilla on tämä arvo. Määrä 0 = ei valittavissa (paitsi jos valittu). Arvojen järjestys ei muutu.
// Listan määrä, mobiilin "Visa N" ja tuoteapurin paneelin määrä = lista. Testit vertaavat sivun logiikkaa erilliseen viitetoteutukseen.
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const { listing } = require('./listing-harness');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), ctx);
const C = ctx.SB_CATALOG;

// ---------- viitetoteutus ----------
// Toissijainen kategoria (i.sec, esim. 'brunnslock/plast-och-komposit') kuuluu listaukseen ensisijaisen lisäksi.
const inSec = (i, kat, sub) => (i.sec || []).some((x) => sub ? x === kat + '/' + sub : x.split('/')[0] === kat);
const scopeOf = (kat, sub) => C.items.filter((i) => (i.cat === kat && (!sub || i.sub === sub)) || inSec(i, kat, sub));
const fam = (i) => i.fam || 'p' + i.id;
const fams = (items) => new Set(items.map(fam)).size;
const MATCH = {
  cls: (i, v) => (i.cls || []).indexOf(v) >= 0,
  mat: (i, v) => (i.mat || []).indexOf(v) >= 0,
  well: (i, v) => i.well === v,
  ring: (i, v) => i.rlo != null && +v >= i.rlo && +v <= (i.rhi != null ? i.rhi : i.rlo),
  open: (i, v) => !!(i.ow && i.ol) && (v === i.ow + '×' + i.ol || v === i.ol + '×' + i.ow)
};
const sel = (f, k) => (Array.isArray(f[k]) ? f[k] : f[k] != null ? [String(f[k])] : []);
const passes = (i, f, skip) => Object.keys(f).every((k) => k === skip || !sel(f, k).length || sel(f, k).some((v) => MATCH[k](i, v)));
const expectList = (kat, sub, f) => fams(scopeOf(kat, sub).filter((i) => passes(i, f, null)));
const expectValue = (kat, sub, f, k, v) => fams(scopeOf(kat, sub).filter((i) => passes(i, f, k) && MATCH[k](i, v)));
const VAL = { cls: (o) => o.label, mat: null, well: null, ring: (o) => o.label, open: (o) => o.label };
const MATV = { Komposit: 'Composite', Plast: 'Plastic', Betong: 'Concrete', Gjutjärn: 'Cast iron', 'Varmförzinkat stål': 'Galvanised steel', 'Rostfritt stål': 'Stainless steel', Aluminium: 'Aluminium', Stål: 'Steel', Glasfiber: 'Glass fibre' };
const WELLV = { Betongbrunn: 'betong', Plastbrunn: 'plast' };
const rawValue = (k, o) => (k === 'mat' ? MATV[o.label] : k === 'well' ? WELLV[o.label] : o.label);

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL ' + msg); } };

function check(name, kat, sub, f) {
  const v = listing({ kat: kat, sub: sub || '', f: f });
  const base = listing({ kat: kat, sub: sub || '', f: {} });
  const n = expectList(kat, sub, f);
  ok(v.countLabel === n + (n === 1 ? ' produkt' : ' produkter'), name + ': listan määrä ' + v.countLabel + ', odotettu ' + n);
  ok(v.cards.length === n, name + ': kortteja ' + v.cards.length + ', odotettu ' + n);
  ok(v.showLabel === 'Visa ' + n + (n === 1 ? ' produkt' : ' produkter'), name + ': mobiilin Visa-painike ' + v.showLabel);
  v.filters.forEach((flt) => {
    const b = base.filters.find((x) => x.id === flt.id);
    ok(b && b.opts.map((o) => o.label).join('|') === flt.opts.map((o) => o.label).join('|'), name + ': ' + flt.id + ' arvojen järjestys muuttui');
    flt.opts.forEach((o) => {
      const raw = rawValue(flt.id, o);
      if (!MATCH[flt.id] || raw == null) return;
      const e = expectValue(kat, sub, f, flt.id, raw);
      ok(o.count === '(' + e + ')', name + ': ' + flt.id + ' ' + o.label + ' ' + o.count + ', odotettu (' + e + ')');
      ok(o.off === (e === 0 && !o.on), name + ': ' + flt.id + ' ' + o.label + ' off=' + o.off);
    });
  });
  return v;
}

// 1. Lätta brunnslock: A15 + Komposit (Ollin esimerkki: Plast ei saa näyttää 4)
// Slutlig struktur 17.12.: Lätta brunnslock = yksi alakategoria, brunnstyp suodattimena
const v1 = check('lätta brunnslock betong + A15', 'brunnslock', 'latta-brunnslock', { well: ['betong'], cls: ['A15'] });
const v1b = check('lätta brunnslock betong', 'brunnslock', 'latta-brunnslock', { well: ['betong'] });
const plast = v1b.filters.find((x) => x.id === 'well').opts.find((o) => o.label === 'Plastbrunn');
ok(plast && plast.count !== '(0)' && !plast.off, 'lätta brunnslock: Plastbrunn valittavissa betongin rinnalla (TAI-ehto)');
// 2. Saman suodattimen valinnat TAI-ehdolla: A15 tai B125
check('lätta brunnslock A15|B125', 'brunnslock', 'latta-brunnslock', { cls: ['A15', 'B125'] });
check('lätta brunnslock rengas 600 + plast', 'brunnslock', 'latta-brunnslock', { ring: '600', well: ['plast'] });
// 3. Luckor: pääkategoriassa luokka ja materiaali, alakategoriassa myös aukon koko
check('luckor D400', 'luckor', '', { cls: ['D400'] });
check('markluckor D400 + 600×600', 'luckor', 'markluckor', { cls: ['D400'], open: ['600×600'] });
// 3b. Betäckningar i gjutjärn
check('betäckningar i gjutjärn ilman valintoja', 'brunnslock', 'betackningar-gjutjarn', {});
check('betäckningar i gjutjärn D400', 'brunnslock', 'betackningar-gjutjarn', { cls: ['D400'] });
// 4. Pääkategoriat (koko listaus)
check('brunnslock Plast', 'brunnslock', '', { mat: ['Plastic'] });
check('brunnslock D400 + Gjutjärn', 'brunnslock', '', { cls: ['D400'], mat: ['Cast iron'] });
check('betonglock D400', 'brunnslock', 'betonglock', { cls: ['D400'] });
check('stödmurar ilman valintoja', 'stodmurar-och-markforstarkning', '', {});
check('kabelbrunnar ilman valintoja', 'kabelbrunnar', '', {});
check('brunnstillbehor ilman valintoja', 'brunnstillbehor', '', {});
// 5. Tuoteapurin paneelin määrä = lista
const g = listing({ kat: 'brunnslock', sub: '', f: {}, gId: 'brunnslock', gA: { typ: 'betong', last: 'B125' }, gOpen: true, gStep: 2 });
ok(g.g.countTxt === g.cards.length + ' produkter passar' && g.countLabel === g.cards.length + ' produkter', 'apurin paneeli: ' + g.g.countTxt + ' / ' + g.countLabel);

// 6. Yhteinen tuoteapuri (finder.js): tuotesivun tulos "passar" = tuote on kategorian listassa samoilla vastauksilla
const fctx = {}; fctx.window = fctx; vm.createContext(fctx);
for (const f of ['catalog.js', 'finder.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), fctx);
const SBF = fctx.SBFinder;
const ANS = { brunnslock: [{ typ: 'betong' }, { typ: 'betong', last: 'B125', mm: 600 }, { typ: 'plast', mm: 400 }, { last: 'D400', mm: 900 }],
  luckor: [{ plats: 'mark' }, { plats: 'mark', last: 'B125', mm: 600 }, { plats: 'golv', mm: 600 }, { last: 'E600' }] };
Object.keys(ANS).forEach((gid) => ANS[gid].forEach((A) => {
  const lv = listing({ kat: gid, sub: '', f: {}, gId: gid, gA: A, gOpen: true, gStep: 0 });
  const inList = new Set(SBF.matches(gid, A, C.items).map((i) => i.id));
  ok(lv.cards.length === new Set(SBF.matches(gid, A, C.items).map((i) => i.fam || 'p' + i.id)).size, 'apuri ' + gid + ' ' + JSON.stringify(A) + ': listan kortit = apurin osumat');
  C.items.filter((i) => SBF.forItem(i) === gid).forEach((i) => {
    const v = SBF.verdict(gid, i, A, {});
    ok(v.yes === inList.has(i.id), 'apuri ' + gid + ' ' + JSON.stringify(A) + ': tuote ' + i.id + ' tulos ' + v.st + ', listassa ' + inList.has(i.id));
  });
}));

console.log(fail ? fail + ' epäonnistui, ' + pass + ' ok' : 'Kaikki ' + pass + ' tarkistusta ok');
process.exit(fail ? 1 : 0);
