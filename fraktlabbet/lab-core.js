/*
 * Fraktlabbet core: scenarios, replay and checks for the freight rule.
 * Uses the shop's own window.SBCart.freight and catalog (support.js, catalog.js). No copy of the rule here.
 * The only rule code in this folder is independent.js, written separately from rahtimalli.md only.
 * Runs in the browser (Fraktlabbet.html) and in Node (tests/fraktlabbet-compare.js).
 */
(function (root) {
  'use strict';
  var FL = {};

  // SBFreight result key -> rule number of rahtimalli.md 3.2
  var RULE_OF_KEY = { calc: 1, ombud: 2, skrym: 3, tung: 4, pall: 5, offert: 6 };
  FL.RULES = {
    0: { name: 'Quote request', short: 'Quote request' },
    1: { name: 'Missing weight or profile, quote request', short: 'Quote (no weight)' },
    2: { name: 'Pickup point parcel', short: 'Pickup point' },
    3: { name: 'Parcel home', short: 'Parcel home' },
    4: { name: 'Heavy home delivery', short: 'Heavy home' },
    5: { name: 'Pallet', short: 'Pallet' },
    6: { name: 'Over 5 pallets, freight in quote', short: 'Pallets, quote' }
  };
  FL.PALLET_NAMES = { plint: 'plinth pallet', betong1000: 'Betonglock 1000 pallet', betong1200: 'Betonglock 1200 pallet', general: 'general pallet' };

  function cat() { return root.SBCart.catalog; }
  FL.cat = cat;

  // One cart line from a catalog product (WooCommerce id) and quantity, same fields the cart page uses
  FL.line = function (wid, qty) {
    var c = cat()['w' + wid];
    if (!c) return null;
    return { id: 'w' + wid, wid: String(wid), qty: qty, name: c.sv[0], fr: c.fr, kg: c.kg, price: c.price, pt: c.pt, per: c.per };
  };
  FL.lines = function (items) {
    var out = [];
    for (var i = 0; i < items.length; i++) { var l = FL.line(items[i][0], items[i][1]); if (!l) return null; out.push(l); }
    return out;
  };

  FL.totals = function (lines) {
    var kg = 0, large = 0, missing = 0, units = 0;
    lines.forEach(function (l) { units += l.qty; if (l.kg == null) missing++; else kg += l.kg * l.qty; if (l.fr === 'skrym') large += l.qty; });
    return { kg: Math.round(kg * 1000) / 1000, large: large, missing: missing, units: units };
  };

  // The shop's decision exactly as the cart page (SvVarukorg.dc.html) makes it:
  // a product without a shop price turns the cart into a quote request (rule 0); otherwise SBCart.freight decides.
  FL.shop = function (lines) {
    var trace = true; // the trace also carries the pallet types
    var priced = lines.filter(function (l) { return l.price != null; });
    var hasQuote = priced.length < lines.length;
    var f = priced.length ? root.SBCart.freight(priced.map(function (l) {
      return { id: l.id, name: l.name, fr: l.fr || 'skrym', kg: l.kg, pt: l.pt, per: l.per, qty: l.qty };
    }), 'sv', { trace: trace }) : { price: 0, trace: [] };
    if (hasQuote) {
      var q = lines.filter(function (l) { return l.price == null; }).map(function (l) { return l.qty + ' x ' + l.name; }).join(', ');
      return { rule: 0, price: null, pallets: null, palletTypes: null, label: 'Quote request',
        trace: [{ rule: '0', check: 'Any product without a shop price? (checked by the cart page before SBCart.freight)', values: q, hit: true }],
        rest: f, raw: f };
    }
    var rule = f.noKg ? 1 : RULE_OF_KEY[f.key];
    return { rule: rule == null ? null : rule, price: f.price == null ? null : f.price, pallets: f.pallets || null, palletTypes: f.palletTypes || null,
      label: f.label || '', trace: f.trace || [], raw: f };
  };

  // The independent implementation (independent.js), same lines
  FL.indep = function (lines) {
    var r = root.independentFreight(lines.map(function (l) {
      return { qty: l.qty, kg: l.kg == null ? null : l.kg, fr: l.fr, name: l.name, offer: l.price == null };
    }));
    return { rule: r.rule, price: r.price, pallets: r.palletCount || null, palletTypes: r.pallets || null, steps: r.steps, raw: r };
  };

  function sameTypes(a, b) {
    a = a || {}; b = b || {};
    var keys = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { keys[k] = 1; });
    return Object.keys(keys).every(function (k) { return (a[k] || 0) === (b[k] || 0); });
  }
  FL.agree = function (s, i) {
    var why = [];
    if (s.rule !== i.rule) why.push('rule ' + s.rule + ' vs ' + i.rule);
    if ((s.price == null ? null : s.price) !== (i.price == null ? null : i.price)) why.push('price ' + fmtP(s.price) + ' vs ' + fmtP(i.price));
    if ((s.pallets || 0) !== (i.pallets || 0)) why.push('pallets ' + (s.pallets || 0) + ' vs ' + (i.pallets || 0));
    else if ((s.rule === 5 || s.rule === 6) && !sameTypes(s.palletTypes, i.palletTypes)) why.push('pallet types ' + JSON.stringify(s.palletTypes) + ' vs ' + JSON.stringify(i.palletTypes));
    return why;
  };
  FL.run = function (lines, opts) {
    var s = FL.shop(lines), i = FL.indep(lines);
    var why = FL.agree(s, i);
    return { lines: lines, totals: FL.totals(lines), shop: s, indep: i, agree: why.length === 0, why: why };
  };
  function fmtP(p) { return p == null ? 'no price' : p + ' kr'; }
  FL.fmtP = fmtP;

  // ---------- 1 Scenarios ----------
  // expect: what Genero reads from rahtimalli.md 3.2 by hand (a third, written reference). null = the document leaves it open.
  FL.scenarios = [
    { g: 'common', t: 'Most common cart last year', note: '348 orders: one Lätt Brunnslock 750 Composite', items: [[1263, 1]], expect: { rule: 2, price: 172 } },
    { g: 'common', t: 'One large Composite lid', note: '95 orders: one Lätt Brunnslock 1050 Composite', items: [[1266, 1]], expect: { rule: 3, price: 590 } },
    { g: 'common', t: 'One 1150 Composite', note: '59 orders', items: [[1267, 1]], expect: { rule: 3, price: 590 } },
    { g: 'common', t: 'Two 750 Composite', note: '47 orders, 16 kg', items: [[1263, 2]], expect: { rule: 2, price: 172 } },
    { g: 'common', t: 'Lid and sealing ring', note: '18 orders. The sealing ring has no weight in the catalog', items: [[1263, 1], [3658, 1]], expect: { rule: 1, price: null } },

    { g: 'limits', t: '20.0 kg, small items only', note: 'Rule 2 limit, inclusive', items: [[7615, 2]], expect: { rule: 2, price: 172 } },
    { g: 'limits', t: '20.1 kg, small items only', note: '0.1 kg over the pickup point limit', items: [[7615, 1], [15290, 1], [1138, 1]], expect: { rule: 3, price: 590 } },
    { g: 'limits', t: '30.0 kg', note: 'Rule 3 limit, inclusive', items: [[14430, 2]], expect: { rule: 3, price: 590 } },
    { g: 'limits', t: '30.1 kg', note: '0.1 kg over the parcel limit', items: [[1286, 1], [15290, 1], [1263, 1]], expect: { rule: 4, price: 1240 } },
    { g: 'limits', t: '150.0 kg', note: 'Rule 4 limit, inclusive', items: [[16964, 1], [9387, 1]], expect: { rule: 4, price: 1240 } },
    { g: 'limits', t: '150.1 kg', note: '0.1 kg over the heavy home delivery limit', items: [[16964, 1], [15283, 1], [1138, 1]], expect: { rule: 5, price: 1480, pallets: 1 } },
    { g: 'limits', t: '10 large items', note: '100 kg, at most 10 large allowed in rules 3 and 4', items: [[1266, 10]], expect: { rule: 4, price: 1240 } },
    { g: 'limits', t: '11 large items', note: '110 kg, light but more than 10 large', items: [[1266, 11]], expect: { rule: 5, price: 2960, pallets: 2 } },
    { g: 'limits', t: '5 pallets', note: '100 x TP 600 at 20 per pallet', items: [[12808, 100]], expect: { rule: 5, price: 12000, pallets: 5 } },
    { g: 'limits', t: '6 pallets', note: '101 x TP 600', items: [[12808, 101]], expect: { rule: 6, price: null, pallets: 6 } },

    { g: 'mixed', t: 'Plinths and a cast iron lid', note: 'Document example: the lid rides on the plinth pallet', items: [[12808, 3], [1706, 1]], expect: { rule: 5, price: 2400, pallets: 1 } },
    { g: 'mixed', t: '10 TP 600 and 10 TP 200', note: 'Document example: 10/20 + 10/30 = 0.83 pallet', items: [[12808, 10], [12787, 10]], expect: { rule: 5, price: 2400, pallets: 1 } },
    { g: 'mixed', t: '12 TP 600 and one Composite 1050', note: 'Document example', items: [[12808, 12], [1266, 1]], expect: { rule: 5, price: 2400, pallets: 1 } },
    { g: 'mixed', t: 'Concrete lids and light goods', note: '2 Betonglock 1000/600 and 4 light lids', items: [[7161, 2], [1263, 4]], expect: { rule: 5, price: 2080, pallets: 1 } },
    { g: 'mixed', t: 'Plinths and a Betonglock 1200/600', note: 'Pallet types do not mix', items: [[12808, 3], [7162, 1]], expect: { rule: 5, price: 5150, pallets: 2 } },
    { g: 'mixed', t: '9 KP 600 plinths', note: 'KP capacity 8 per pallet is a placeholder', items: [[12826, 9]], expect: { rule: 5, price: 4800, pallets: 2 } },
    { g: 'mixed', t: '20 Composite 1050', note: 'Document example: 10 large per pallet', items: [[1266, 20]], expect: { rule: 5, price: 2960, pallets: 2 } },
    { g: 'mixed', t: '57 Composite 1340', note: 'The case found on 26.11.: 798 kg, but 57 large lids', items: [[1286, 57]], expect: { rule: 6, price: null, pallets: 6 } },
    { g: 'mixed', t: 'Two Betonglock 1000 till brunnsring', note: 'Document is open: does every 1000 lid get the Betonglock 1000 pallet, or only 1000/600?', items: [[2563, 2]], expect: null },

    { g: 'data', t: 'Lätt Brunnslock 800 PE', note: 'The document example says 5 kg and 172 kr, but the catalog has no weight', items: [[1120, 1]], expect: { rule: 1, price: null } },
    { g: 'data', t: 'Lätt Brunnslock 1100 PE', note: '30 orders last year, no weight in the catalog', items: [[1122, 1]], expect: { rule: 1, price: null } },
    { g: 'data', t: 'Quote product and a light lid', note: 'Pumpbrunn SVB 2500 has no shop price and no weight. The quote product wins (decided 1.12.)', items: [[7561, 1], [1263, 1]], expect: { rule: 0, price: null } },
    { g: 'data', t: 'Quote product and a product without weight', note: 'The quote product wins over the missing weight (decided 1.12.)', items: [[7561, 1], [3658, 1]], expect: { rule: 0, price: null } },
    { g: 'data', t: 'Körbar lucka 900×900', note: 'Catalog weight 9 400 kg looks like a data error', items: [[4082, 1]], expect: { rule: 6, price: null } }
  ];
  FL.GROUPS = { common: 'Common orders', limits: 'Limits', mixed: 'Mixed carts', data: 'Missing weight and quote products' };
  FL.checkExpect = function (r, e) {
    if (!e) return null;
    var why = [];
    if (r.rule !== e.rule) why.push('rule ' + r.rule + ', expected ' + e.rule);
    if ((r.price == null ? null : r.price) !== e.price) why.push(fmtP(r.price) + ', expected ' + fmtP(e.price));
    if (e.pallets != null && (r.pallets || 0) !== e.pallets) why.push((r.pallets || 0) + ' pallets, expected ' + e.pallets);
    return why;
  };

  // ---------- 2 Quantity slider ----------
  FL.curve = function (wid, max) {
    var out = [];
    for (var q = 1; q <= (max || 100); q++) {
      var lines = FL.lines([[wid, q]]);
      var r = FL.run(lines, { trace: false });
      out.push({ qty: q, rule: r.shop.rule, price: r.shop.price, pallets: r.shop.pallets, indepPrice: r.indep.price, indepRule: r.indep.rule, agree: r.agree });
    }
    return out;
  };

  // ---------- 3 Last year's orders ----------
  // Row format: count|oldclass:paid_excl_vat;id*qty+id*qty
  FL.parseOrders = function (text) {
    return text.trim().split(/\s+/).map(function (tok, i) {
      var p = tok.split('|'), n = +p[0], r = p[1].split(';'), m = r[0].split(':');
      return { idx: i, n: n, cls: m[0], paidEx: +m[1], paid: Math.round(+m[1] * 1.25), items: r[1].split('+').map(function (x) { var a = x.split('*'); return [a[0], +a[1]]; }) };
    });
  };
  FL.OLD_CLASSES = { O: 'Ombud', HS: 'Hemleverans skrymmande', P: 'Pall', SP: 'Stor pall', HP: 'Hemleverans pall', H: 'Hemleverans' };
  FL.replayOne = function (o, opts) {
    var lines = FL.lines(o.items);
    if (!lines) return { o: o, bucket: 'missing', missingIds: o.items.filter(function (x) { return !cat()['w' + x[0]]; }).map(function (x) { return x[0]; }) };
    var r = FL.run(lines, opts);
    var p = r.shop.price, bucket;
    if (r.shop.rule === 1) bucket = 'calc';
    else if (r.shop.rule === 0 || r.shop.rule === 6) bucket = 'quote';
    else if (p === o.paid) bucket = 'same';
    else if (p > o.paid) bucket = 'more';
    else bucket = 'less';
    return { o: o, r: r, bucket: bucket, diff: p == null ? null : p - o.paid };
  };
  FL.BUCKETS = {
    same: 'Same freight', more: 'More expensive', less: 'Cheaper', calc: 'Quote request (missing weight)',
    quote: 'Quote (quote product or over 5 pallets)', missing: 'Product no longer in the catalog'
  };

  // ---------- 4 Integrity checks ----------
  // Seeded random number generator so every run gives the same carts
  FL.rng = function (seed) { var s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  // All catalog products, split into priced and quote-only (no shop price)
  FL.pool = function () {
    var c = cat(), ids = Object.keys(c).filter(function (k) { return /^w\d+$/.test(k); }).map(function (k) { return k.slice(1); });
    var priced = ids.filter(function (id) { return c['w' + id].price != null; });
    return { priced: priced, quote: ids.filter(function (id) { return c['w' + id].price == null; }),
      kg: priced.filter(function (id) { return c['w' + id].kg != null; }), noKg: priced.filter(function (id) { return c['w' + id].kg == null; }) };
  };
  // A random cart of real catalog products: 1 to 5 lines, mostly small quantities, sometimes up to 80.
  // A line is a quote-only product with probability 3 %, a priced product without weight 4 %, otherwise a priced product with a weight.
  // (Picking evenly from the whole catalog would put most carts in rule 1, because many products have no weight.)
  FL.randomCart = function (rnd, pool) {
    var n = 1 + Math.floor(rnd() * 5), items = [], seen = {};
    for (var i = 0; i < n; i++) {
      var u = rnd(), p = u < 0.03 ? pool.quote : u < 0.07 ? pool.noKg : pool.kg;
      var id = p[Math.floor(rnd() * p.length)];
      if (seen[id]) continue; seen[id] = 1;
      var big = rnd() < 0.2;
      items.push([id, 1 + Math.floor(rnd() * (big ? 80 : 4))]);
    }
    return items;
  };

  root.FL = FL;
  if (typeof module !== 'undefined') module.exports = FL;
})(typeof window !== 'undefined' ? window : globalThis);
