// Fraktlabbet in Node: node tests/fraktlabbet-compare.js
// Compares the shop's rule (SBCart.freight + cart page rule 1) with the independent implementation
// (fraktlabbet/independent.js, written from rahtimalli.md only) on the scenarios, last year's orders and 20 000 random carts.
// Reports every disagreement. Exit code 1 if a scenario differs from the hand-read expectation or the implementations disagree.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const noop = () => {};
const el = { style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop }, querySelector: () => null, querySelectorAll: () => [] };
const ctx = { console, Math, setTimeout: () => 0, clearTimeout: noop, localStorage: { getItem: () => null, setItem: noop }, location: { search: '', pathname: '/x', href: '' }, navigator: { userAgent: '' },
  document: Object.assign({}, el, { readyState: 'complete', documentElement: el, body: el, head: el, createElement: () => Object.assign({}, el), createDocumentFragment: () => Object.assign({}, el), getElementById: () => null }),
  addEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), CustomEvent: function () {}, dispatchEvent: noop };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['catalog.js', 'support.js', 'fraktlabbet/independent.js', 'fraktlabbet/lab-core.js']) {
  try { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); } catch (e) { if (!/support/.test(f)) throw e; }
}
const FL = ctx.FL;
let bad = 0;
const show = (x) => `rule ${x.rule} ${FL.fmtP(x.price)}${x.pallets ? ' ' + x.pallets + ' pallets' : ''}`;

console.log('1 Scenarios');
for (const s of FL.scenarios) {
  const r = FL.run(FL.lines(s.items));
  const e = FL.checkExpect(r.shop, s.expect);
  const ok = r.agree && (!e || !e.length);
  if (!ok) bad++;
  console.log(`  ${ok ? 'ok  ' : 'DIFF'} ${s.t}: shop ${show(r.shop)} | independent ${show(r.indep)}${r.agree ? '' : ' | DISAGREE ' + r.why.join(', ')}${e && e.length ? ' | EXPECTED ' + e.join(', ') : ''}`);
}

console.log('\n2 Last year\'s orders');
const orders = FL.parseOrders(fs.readFileSync(path.join(ROOT, 'fraktlabbet/orders-12m.txt'), 'utf8'));
const buckets = {}; let total = 0, rows = 0; const dis = [];
for (const o of orders) {
  const r = FL.replayOne(o, { trace: false });
  buckets[r.bucket] = (buckets[r.bucket] || 0) + o.n; total += o.n; rows++;
  if (r.r && !r.r.agree) dis.push(`${o.n} x [${o.items.map(i => i[1] + '*' + i[0]).join('+')}] ${r.r.why.join(', ')}`);
}
console.log(`  ${total} orders in ${rows} rows:`, JSON.stringify(buckets));
console.log(`  Disagreements: ${dis.length} rows`); dis.slice(0, 30).forEach(d => console.log('    ' + d));
if (dis.length) bad++;

console.log('\n3 Random carts');
const rnd = FL.rng(20261130), pool = FL.pool(); let n = 0, diff = 0; const sig = {};
while (n < 20000) {
  const items = FL.randomCart(rnd, pool); if (!items.length) continue; n++;
  const r = FL.run(FL.lines(items), { trace: false });
  if (!r.agree) { diff++; const k = `shop rule ${r.shop.rule} / independent rule ${r.indep.rule}: ${r.why.map(w => w.replace(/[\d.]+ kr/g, 'N kr').replace(/\d+ pallets/g, 'N pallets')).join(', ')}`; (sig[k] = sig[k] || []).push(items); }
}
console.log(`  ${n} carts, ${diff} disagreements`);
for (const k in sig) console.log(`    ${sig[k].length} x ${k}  e.g. ${JSON.stringify(sig[k][0])}`);
if (diff) bad++;
process.exitCode = bad ? 1 : 0;
