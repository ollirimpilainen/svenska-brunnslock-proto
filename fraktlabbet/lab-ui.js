/* Fraktlabbet UI. All numbers come from FL (lab-core.js), which calls the prototype's SBCart.freight and independent.js. */
(function () {
  'use strict';
  var FL = window.FL, $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var nf = function (n) { return (Math.round(n * 10) / 10).toLocaleString('sv-SE'); };
  var kr = function (p) { return p == null ? 'no price' : Math.round(p).toLocaleString('sv-SE') + ' kr'; };
  var PROFILE = { ombud: 'small', skrym: 'large', pall: 'pallet goods', plint: 'plinth', offert: 'quote product' };
  var STATE = { summary: {} };

  // ---------- shared renderers ----------
  function ruleTag(rule) {
    var r = FL.RULES[rule];
    return '<span class="rt r' + rule + '">' + (rule == null ? '?' : rule) + '</span> ' + esc(r ? r.name : 'unknown');
  }
  function palletTxt(x) {
    if (!x.palletTypes) return '';
    return Object.keys(x.palletTypes).filter(function (k) { return x.palletTypes[k]; }).map(function (k) { return x.palletTypes[k] + ' ' + FL.PALLET_NAMES[k] + (x.palletTypes[k] > 1 ? 's' : ''); }).join(' + ');
  }
  function linesTable(lines) {
    return '<table class="lines"><thead><tr><th>Qty</th><th>Product</th><th>Profile</th><th class="n">kg each</th><th class="n">kg total</th></tr></thead><tbody>' +
      lines.map(function (l) {
        var pt = l.pt ? ' <span class="muted">(' + esc(FL.PALLET_NAMES[l.pt]) + ', ' + l.per + ' per pallet)</span>' : '';
        return '<tr><td>' + l.qty + '</td><td>' + esc(l.name) + (l.price == null ? ' <span class="flag">no shop price</span>' : '') + '</td><td>' + esc(PROFILE[l.fr] || l.fr) + pt + '</td><td class="n">' +
          (l.kg == null ? '<span class="flag">missing</span>' : nf(l.kg)) + '</td><td class="n">' + (l.kg == null ? '' : nf(l.kg * l.qty)) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function shopTrace(t) {
    return '<ol class="trace">' + (t || []).map(function (s) {
      var st = s.hit === true ? '<b class="yes">match</b>' : s.hit === false ? '<span class="no">no</span>' : '<span class="info">calc</span>';
      return '<li><span class="tr-rule">' + (s.rule ? 'Rule ' + esc(s.rule) : 'Data') + '</span><span class="tr-check">' + esc(s.check) + '<br><span class="tr-val">' + esc(s.values) + '</span></span><span class="tr-st">' + st + '</span></li>';
    }).join('') + '</ol>';
  }
  function indepTrace(steps) { return '<ol class="trace plain">' + (steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>'; }
  function resultBlock(title, x) {
    return '<div class="res"><div class="res-h">' + title + '</div><div class="res-r">' + ruleTag(x.rule) + '</div><div class="res-p">' + kr(x.price) +
      (x.rule === 2 ? ' <span class="muted">(home 590 kr)</span>' : '') + '</div>' + (x.pallets ? '<div class="muted">' + esc(palletTxt(x) || x.pallets + ' pallets') + '</div>' : '') + '</div>';
  }
  function runDetail(r, opts) {
    opts = opts || {};
    var t = r.totals;
    return linesTable(r.lines) +
      '<p class="totals"><span>Total weight <b>' + nf(t.kg) + ' kg</b>' + (t.missing ? ' <span class="flag">' + t.missing + ' line(s) without weight</span>' : '') + '</span><span>Large items <b>' + t.large + '</b></span></p>' +
      '<div class="two">' + resultBlock('Prototype (SBCart.freight)', r.shop) + resultBlock('Independent implementation', r.indep) + '</div>' +
      (r.agree ? '<p class="ok-line">Both implementations give the same rule, price and pallets.</p>' : '<p class="bad-line">Implementations disagree: ' + esc(r.why.join(', ')) + '</p>') +
      (r.shop.rule === 0 && r.shop.rest && r.shop.rest.label != null ? '<p class="muted">If the customer removes the quote products, the prototype cart gives ' + esc(r.shop.rest.label || 'no freight') + ', ' + kr(r.shop.rest.price) + ' for the rest.</p>' : '') +
      '<div class="two traces"><div><h4>Prototype trace, in code order</h4>' + shopTrace(r.shop.trace) + '</div><div><h4>Independent trace</h4>' + indepTrace(r.indep.steps) + '</div></div>';
  }
  function openDialog(title, html) {
    var d = $('#dlg');
    $('#dlg-title').textContent = title;
    $('#dlg-body').innerHTML = html;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  $('#dlg-close').addEventListener('click', function () { var d = $('#dlg'); if (d.close) d.close(); else d.removeAttribute('open'); });
  $('#dlg').addEventListener('click', function (e) { if (e.target === this && this.close) this.close(); });

  // ---------- 1 Scenarios ----------
  function scenarios() {
    var html = '', pass = 0, total = 0, agree = 0;
    Object.keys(FL.GROUPS).forEach(function (g) {
      html += '<h3 class="grp">' + esc(FL.GROUPS[g]) + '</h3><div class="cards">';
      FL.scenarios.filter(function (s) { return s.g === g; }).forEach(function (s, i) {
        var lines = FL.lines(s.items);
        if (!lines) { html += '<div class="card bad"><b>' + esc(s.t) + '</b><p>Product missing from the catalog: ' + esc(JSON.stringify(s.items)) + '</p></div>'; return; }
        var r = FL.run(lines), e = FL.checkExpect(r.shop, s.expect);
        if (r.agree) agree++;
        if (e) { total++; if (!e.length) pass++; }
        var exp = !s.expect ? '<span class="pill grey">document leaves this open</span>'
          : !e.length ? '<span class="pill green">matches the document (' + kr(s.expect.price) + ')</span>'
          : '<span class="pill red">differs from the document: ' + esc(e.join(', ')) + '</span>';
        html += '<article class="card' + (r.agree && (!e || !e.length) ? '' : ' warn') + '">' +
          '<header><h4>' + esc(s.t) + '</h4><p class="muted">' + esc(s.note) + '</p></header>' +
          '<ul class="items">' + lines.map(function (l) { return '<li>' + l.qty + ' x ' + esc(l.name) + ' <span class="muted">' + (l.kg == null ? 'no weight' : nf(l.kg) + ' kg') + ', ' + esc(PROFILE[l.fr] || l.fr) + '</span></li>'; }).join('') + '</ul>' +
          '<dl class="kv"><div><dt>Total</dt><dd>' + nf(r.totals.kg) + ' kg' + (r.totals.missing ? ' + missing' : '') + '</dd></div><div><dt>Large</dt><dd>' + r.totals.large + '</dd></div>' +
          '<div><dt>Rule</dt><dd>' + ruleTag(r.shop.rule) + '</dd></div><div><dt>Freight</dt><dd class="big">' + kr(r.shop.price) + '</dd></div>' +
          (r.shop.pallets ? '<div class="wide"><dt>Pallets</dt><dd>' + esc(palletTxt(r.shop) || r.shop.pallets) + '</dd></div>' : '') + '</dl>' +
          '<div class="pills">' + (r.agree ? '<span class="pill green">independent agrees</span>' : '<span class="pill red">independent: ' + esc(r.why.join(', ')) + '</span>') + exp + '</div>' +
          '<details><summary>Trace line by line</summary>' + runDetail(r) + '</details></article>';
      });
      html += '</div>';
    });
    $('#scen-list').innerHTML = html;
    $('#scen-sum').innerHTML = FL.scenarios.length + ' carts. Implementations agree on <b>' + agree + '</b> of ' + FL.scenarios.length + '. Hand-read expectation from rahtimalli.md met in <b>' + pass + '</b> of ' + total + ' (' + (FL.scenarios.length - total) + ' carts the document leaves open).';
    STATE.summary.scen = { agree: agree, n: FL.scenarios.length, pass: pass, total: total };
  }

  // ---------- 2 Quantity slider ----------
  function slider() {
    var c = FL.cat(), ids = FL.pool().priced;
    var groups = { ombud: [], skrym: [], pall: [], plint: [] };
    ids.forEach(function (id) { var p = c['w' + id]; (groups[p.fr] || (groups[p.fr] = [])).push({ id: id, n: p.sv[0], kg: p.kg }); });
    var G = { ombud: 'Small (pickup point)', skrym: 'Large (no pickup point)', pall: 'Pallet goods', plint: 'Plinths' };
    $('#sl-prod').innerHTML = Object.keys(G).map(function (g) {
      return '<optgroup label="' + G[g] + '">' + groups[g].sort(function (a, b) { return a.n.localeCompare(b.n, 'sv'); }).map(function (p) {
        return '<option value="' + p.id + '">' + esc(p.n) + (p.kg == null ? ' (no weight)' : ' (' + nf(p.kg) + ' kg)') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('#sl-prod').value = '1286';
    var curve;
    function draw() {
      var id = $('#sl-prod').value, q = +$('#sl-qty').value;
      $('#sl-qty-out').textContent = q;
      curve = curve && curve.id === id ? curve : { id: id, pts: FL.curve(id, 100) };
      var pts = curve.pts, p = c['w' + id];
      var pa = p.pt ? ', ' + FL.PALLET_NAMES[p.pt] + ' ' + p.per + ' per pallet' : '';
      $('#sl-facts').textContent = 'Profile ' + (PROFILE[p.fr] || p.fr) + ', ' + (p.kg == null ? 'no weight in the catalog' : nf(p.kg) + ' kg each') + pa + '.';
      $('#sl-chart').innerHTML = chart(pts, q, function (d) { return d.price; }, function (d) { return d.indepPrice; }, 'Freight for the whole cart (kr)') +
        chart(pts, q, function (d) { return d.price == null ? null : d.price / d.qty; }, function (d) { return d.indepPrice == null ? null : d.indepPrice / d.qty; }, 'Freight per unit (kr)');
      var cur = pts[q - 1];
      $('#sl-now').innerHTML = '<b>' + q + ' x ' + esc(p.sv[0]) + '</b>: ' + ruleTag(cur.rule) + ', ' + kr(cur.price) + (cur.price != null ? ' (' + nf(cur.price / q) + ' kr per unit)' : '') + (cur.pallets ? ', ' + cur.pallets + ' pallet(s)' : '') +
        (cur.agree ? ' <span class="pill green">independent agrees</span>' : ' <span class="pill red">independent: rule ' + cur.indepRule + ', ' + kr(cur.indepPrice) + '</span>') +
        ' <button type="button" class="link" id="sl-trace">Show trace</button>';
      $('#sl-trace').onclick = function () { openDialog(q + ' x ' + p.sv[0], runDetail(FL.run(FL.lines([[id, q]])))); };
      var jumps = [];
      for (var i = 1; i < pts.length; i++) if (pts[i].rule !== pts[i - 1].rule || pts[i].price !== pts[i - 1].price)
        jumps.push('<tr><td class="n">' + pts[i - 1].qty + ' to ' + pts[i].qty + '</td><td>' + kr(pts[i - 1].price) + ' to ' + kr(pts[i].price) + '</td><td>rule ' + pts[i - 1].rule + ' to ' + pts[i].rule + '</td><td>' + (pts[i].pallets ? pts[i].pallets + ' pallet(s)' : '') + '</td></tr>');
      var dis = pts.filter(function (d) { return !d.agree; }).length;
      $('#sl-jumps').innerHTML = '<p class="muted">' + jumps.length + ' jump(s) between 1 and 100 units. ' + (dis ? '<b class="bad-t">Implementations disagree at ' + dis + ' quantities (red ticks).</b>' : 'Implementations agree at all 100 quantities.') + '</p>' +
        (jumps.length ? '<table class="lines"><thead><tr><th class="n">Units</th><th>Freight</th><th>Rule</th><th>After the jump</th></tr></thead><tbody>' + jumps.join('') + '</tbody></table>' : '');
    }
    $('#sl-prod').addEventListener('change', draw);
    $('#sl-qty').addEventListener('input', draw);
    draw();
  }
  function chart(pts, q, f, g, title) {
    var W = 720, H = 220, L = 56, R = 12, T = 26, B = 28;
    var vals = pts.map(f).concat(pts.map(g)).filter(function (v) { return v != null; });
    var max = vals.length ? Math.max.apply(null, vals) : 1; max = max <= 0 ? 1 : niceMax(max);
    var x = function (n) { return L + (n - 0.5) * (W - L - R) / pts.length; }, y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="' + esc(title) + '"><text x="' + L + '" y="14" class="ct">' + esc(title) + '</text>';
    for (var k = 0; k <= 4; k++) { var v = max * k / 4; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + Math.round(v).toLocaleString('sv-SE') + '</text>'; }
    [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].forEach(function (n) { s += '<text x="' + x(n) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + n + '</text>'; });
    pts.forEach(function (d, i) {
      if (f(d) != null) return;
      s += '<rect x="' + x(d.qty - 0.5) + '" y="' + T + '" width="' + (x(1.5) - x(0.5) + 0.6) + '" height="' + (H - T - B) + '" class="nop"/>';
      if (i === 0 || f(pts[i - 1]) != null || pts[i - 1].rule !== d.rule) s += '<text x="' + (x(d.qty - 0.5) + 6) + '" y="' + (T + 16) + '" class="ax">rule ' + d.rule + ': ' + esc(FL.RULES[d.rule] ? FL.RULES[d.rule].short : '') + '</text>';
    });
    var path = function (fn, cls) {
      var dd = '', pen = false;
      pts.forEach(function (d) { var v = fn(d); if (v == null) { pen = false; return; } dd += (pen ? 'L' : 'M') + x(d.qty - 0.5) + ' ' + y(v) + 'L' + x(d.qty + 0.5) + ' ' + y(v); pen = true; });
      return '<path d="' + dd + '" class="' + cls + '"/>';
    };
    s += path(f, 'line-a') + path(g, 'line-b');
    pts.forEach(function (d) { if (!d.agree) s += '<line x1="' + x(d.qty) + '" x2="' + x(d.qty) + '" y1="' + (H - B) + '" y2="' + (H - B - 8) + '" class="dis"/>'; });
    s += '<line x1="' + x(q) + '" x2="' + x(q) + '" y1="' + T + '" y2="' + (H - B) + '" class="cur"/>';
    return s + '</svg>';
  }
  function niceMax(v) { var e = Math.pow(10, Math.floor(Math.log10(v))); var m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e * (m === 1 || m === 2 || m === 5 || m === 10 ? 1.1 : 1); }

  // ---------- 3 Last year's orders ----------
  function replay(text) {
    var orders = FL.parseOrders(text), res = orders.map(function (o) { return FL.replayOne(o); });
    var B = {}, total = 0, dis = 0, oldSum = 0, newSum = 0;
    res.forEach(function (r) {
      B[r.bucket] = (B[r.bucket] || 0) + r.o.n; total += r.o.n;
      if (r.r && !r.r.agree) dis += r.o.n;
      if (r.bucket === 'same' || r.bucket === 'more' || r.bucket === 'less') { oldSum += r.o.paid * r.o.n; newSum += r.r.shop.price * r.o.n; }
    });
    STATE.replay = res;
    var order = ['same', 'more', 'less', 'calc', 'quote', 'missing'];
    $('#rp-bar').innerHTML = order.map(function (k) { var v = B[k] || 0; return v ? '<button type="button" class="seg s-' + k + '" data-b="' + k + '" style="flex:' + v + '" title="' + esc(FL.BUCKETS[k]) + '"></button>' : ''; }).join('');
    $('#rp-legend').innerHTML = order.map(function (k) { var v = B[k] || 0;
      return '<button type="button" class="lg" data-b="' + k + '"><i class="s-' + k + '"></i><b>' + v.toLocaleString('sv-SE') + '</b> ' + esc(FL.BUCKETS[k]) + ' <span class="muted">' + Math.round(100 * v / total) + ' %</span></button>'; }).join('');
    $('#rp-sum').innerHTML = '<b>' + total.toLocaleString('sv-SE') + '</b> orders in ' + orders.length + ' distinct carts, from <code>data/rahti-korit-12kk.txt</code> (products and quantities only). ' +
      'Old freight = what the order paid, excl. VAT x 1.25. The earlier count of 1 593 orders left out 46 (removed products, quote products, 0 kr freight); here they are in their own groups. For the ' + ((B.same || 0) + (B.more || 0) + (B.less || 0)).toLocaleString('sv-SE') + ' orders priced in both: old ' + kr(oldSum) + ', new ' + kr(newSum) + '. ' +
      (dis ? '<b class="bad-t">Implementations disagree on ' + dis + ' orders.</b>' : 'Implementations agree on every order that both can calculate.');
    STATE.summary.replay = { total: total, dis: dis };
    var filter = null;
    function list() {
      var rows = res.filter(function (r) { return filter ? r.bucket === filter : (r.diff != null && r.diff !== 0) || r.bucket === 'quote'; });
      rows.sort(function (a, b) { return (Math.abs(b.diff || 0) - Math.abs(a.diff || 0)) || (b.o.n - a.o.n); });
      $('#rp-title').textContent = filter ? FL.BUCKETS[filter] + ': ' + rows.length + ' carts' : 'Largest differences: ' + rows.length + ' carts where the freight changes';
      $('#rp-rows').innerHTML = rows.slice(0, 80).map(function (r) {
        var items = r.o.items.map(function (it) { var p = FL.cat()['w' + it[0]]; return it[1] + ' x ' + (p ? p.sv[0] : 'id ' + it[0] + ' (not in catalog)'); }).join(', ');
        return '<tr data-i="' + r.o.idx + '"><td class="n">' + r.o.n + '</td><td>' + esc(items) + '</td><td>' + esc(FL.OLD_CLASSES[r.o.cls] || r.o.cls) + ' ' + kr(r.o.paid) + '</td><td>' + (r.r ? ruleTag(r.r.shop.rule) + ' ' + kr(r.r.shop.price) : 'n/a') + '</td><td class="n ' + (r.diff > 0 ? 'up' : r.diff < 0 ? 'down' : '') + '">' + (r.diff == null ? '' : (r.diff > 0 ? '+' : '') + r.diff.toLocaleString('sv-SE')) + '</td><td>' + (r.r ? (r.r.agree ? '<span class="pill green">agree</span>' : '<span class="pill red">disagree</span>') : '') + '</td></tr>';
      }).join('') + (rows.length > 80 ? '<tr><td colspan="6" class="muted">' + (rows.length - 80) + ' more not shown (sorted by size of difference).</td></tr>' : '');
    }
    document.querySelectorAll('#rp-bar [data-b], #rp-legend [data-b]').forEach(function (b) { b.addEventListener('click', function () { filter = filter === b.dataset.b ? null : b.dataset.b; list(); }); });
    $('#rp-all').addEventListener('click', function () { filter = null; list(); });
    $('#rp-rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-i]'); if (!tr) return;
      var r = res.filter(function (x) { return x.o.idx === +tr.dataset.i; })[0];
      if (!r.r) { openDialog('Cart not in the catalog', '<p>These product ids are not in the prototype catalog (removed products): ' + esc(r.missingIds.join(', ')) + '</p>'); return; }
      openDialog(r.o.n + ' order(s), old: ' + (FL.OLD_CLASSES[r.o.cls] || r.o.cls) + ' ' + kr(r.o.paid), runDetail(r.r));
    });
    list();
  }

  // ---------- 4 Integrity checks ----------
  function checks() {
    var out = $('#ck-list'), rnd = FL.rng(20261130), rnd2 = FL.rng(20261131), pool = FL.pool(), N = 20000, n = 0;
    var c = FL.cat(), withKg = pool.priced.filter(function (id) { return c['w' + id].kg != null; });
    var agg = { dis: [], sig: {}, rules: {}, mono: 0, monoEx: [], monoTested: 0, toNoPrice: 0, oneRule: 0 };
    $('#ck-prog').textContent = 'Running 0 / ' + N;
    function chunk() {
      var stop = Math.min(N, n + 1000);
      for (; n < stop; n++) {
        var items = FL.randomCart(rnd, pool); if (!items.length) { n--; continue; }
        var lines = FL.lines(items), r = FL.run(lines);
        agg.rules[r.shop.rule] = (agg.rules[r.shop.rule] || 0) + 1;
        if (!(r.shop.rule >= 0 && r.shop.rule <= 6)) agg.oneRule++;
        if (!r.agree) { agg.dis.push(items); var k = 'Prototype rule ' + r.shop.rule + ', independent rule ' + r.indep.rule; agg.sig[k] = (agg.sig[k] || 0) + 1; }
        // Monotonicity: add one unit of a priced product that has a weight; a priced cart must not get cheaper
        if (r.shop.price != null) {
          var add = withKg[Math.floor(rnd2() * withKg.length)], it2 = items.map(function (x) { return [x[0], x[1]]; }), h = it2.filter(function (x) { return x[0] === add; })[0];
          if (h) h[1]++; else it2.push([add, 1]);
          var s2 = FL.shop(FL.lines(it2)); agg.monoTested++;
          if (s2.price == null) agg.toNoPrice++;
          else if (s2.price < r.shop.price) { agg.mono++; if (agg.monoEx.length < 20) agg.monoEx.push([items, it2, r.shop.price, s2.price]); }
        }
      }
      $('#ck-prog').textContent = n < N ? 'Running ' + n.toLocaleString('sv-SE') + ' / ' + N.toLocaleString('sv-SE') : 'Done: ' + N.toLocaleString('sv-SE') + ' random carts';
      if (n < N) setTimeout(chunk, 0); else finish();
    }
    function finish() {
      // Product card text vs cart, one unit of every priced product
      var unitBad = [], unitN = 0;
      pool.priced.forEach(function (id) {
        var p = c['w' + id], one = FL.shop(FL.lines([[id, 1]])); unitN++;
        var txt = ''; try { txt = String(window.SBFreight.unit(Object.assign({ id: 'w' + id }, p), 'sv', 'inkl')); } catch (e) { txt = 'error'; }
        var ok = one.price == null ? /beräknas|offert|offereras/i.test(txt) && !/(^|\D)0 kr/.test(txt) : txt.replace(/\s/g, ' ').indexOf(Math.round(one.price).toLocaleString('sv-SE').replace(/\s/g, ' ')) >= 0;
        if (!ok) unitBad.push(p.sv[0] + ': cart ' + kr(one.price) + ', product card "' + txt + '"');
      });
      var S = STATE.summary;
      var limits = FL.scenarios.filter(function (s) { return s.g === 'limits'; }).map(function (s) {
        var r = FL.run(FL.lines(s.items)), e = FL.checkExpect(r.shop, s.expect);
        return { ok: e && !e.length && r.agree, t: s.t + ': ' + kr(r.shop.price) + ', rule ' + r.shop.rule + (e && e.length ? ' (' + e.join(', ') + ')' : '') + (r.agree ? '' : ' (independent: ' + r.why.join(', ') + ')') };
      });
      var rows = [
        { ok: limits.every(function (x) { return x.ok; }), h: 'Limits: ' + limits.filter(function (x) { return x.ok; }).length + ' of ' + limits.length + ' limit carts give the rule and price the document gives', d: limits.map(function (x) { return (x.ok ? 'ok: ' : 'FAIL: ') + x.t; }) },
        { ok: agg.mono === 0, h: 'Adding a product never lowers the freight: ' + agg.mono + ' cases out of ' + agg.monoTested.toLocaleString('sv-SE') + ' priced carts tested', d: ['One unit of a random priced product with a weight was added to each priced random cart.', agg.toNoPrice + ' carts moved from a price to no price (SB calculates or quote) when the product was added; that is not counted as cheaper.'].concat(agg.monoEx.map(function (m) { return JSON.stringify(m[0]) + ' ' + m[2] + ' kr, then ' + JSON.stringify(m[1]) + ' ' + m[3] + ' kr'; })) },
        { ok: agg.dis.length === 0, h: N.toLocaleString('sv-SE') + ' random carts, prototype vs independent: ' + (N - agg.dis.length).toLocaleString('sv-SE') + ' agree, ' + agg.dis.length.toLocaleString('sv-SE') + ' disagree', d: ['Rule mix in the prototype: ' + Object.keys(agg.rules).sort().map(function (k) { return 'rule ' + k + ' ' + agg.rules[k]; }).join(', ') + '.', 'Carts are real catalog products, 1 to 5 lines, quantities 1 to 4, one line in five up to 80. A line is a quote-only product with probability 3 %, a priced product without weight 4 %, otherwise a priced product with a weight. Seed 20261130, so every run gives the same carts.'].concat(Object.keys(agg.sig).map(function (k) { return k + ': ' + agg.sig[k] + ' carts'; })) },
        { ok: agg.oneRule === 0, h: 'Every random cart lands in exactly one rule (0 to 6): ' + (agg.oneRule ? agg.oneRule + ' did not' : 'all did'), d: [] },
        { ok: unitBad.length === 0, h: 'Product card freight text matches the cart for one unit: ' + (unitN - unitBad.length) + ' of ' + unitN + ' priced products', d: unitBad.slice(0, 20) },
        { ok: S.scen.agree === S.scen.n, h: 'Scenario cards: implementations agree on ' + S.scen.agree + ' of ' + S.scen.n, d: [] },
        { ok: !S.replay || S.replay.dis === 0, h: 'Last year\'s orders: ' + (S.replay ? (S.replay.dis ? S.replay.dis + ' orders where the implementations disagree' : 'implementations agree on every order') : 'not loaded'), d: [] }
      ];
      out.innerHTML = rows.map(function (r) {
        return '<li class="' + (r.ok ? 'ok' : 'bad') + '"><span class="mark">' + (r.ok ? 'PASS' : 'DIFF') + '</span><div><b>' + esc(r.h) + '</b>' + (r.d.length ? '<ul>' + r.d.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div></li>';
      }).join('');
      // every disagreement, clickable
      var dl = $('#ck-dis'), shown = 0;
      $('#ck-dis-h').textContent = 'All ' + agg.dis.length.toLocaleString('sv-SE') + ' random carts where the implementations disagree';
      function more() {
        var html = agg.dis.slice(shown, shown + 100).map(function (items, i) {
          return '<li><button type="button" class="link" data-k="' + (shown + i) + '">' + esc(items.map(function (x) { var p = c['w' + x[0]]; return x[1] + ' x ' + p.sv[0]; }).join(', ')) + '</button></li>'; }).join('');
        dl.insertAdjacentHTML('beforeend', html); shown += 100;
        $('#ck-more').hidden = shown >= agg.dis.length;
      }
      dl.innerHTML = ''; more();
      $('#ck-more').onclick = more;
      dl.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; openDialog('Random cart ' + (+b.dataset.k + 1), runDetail(FL.run(FL.lines(agg.dis[+b.dataset.k])))); };
      var allOk = rows.every(function (r) { return r.ok; });
      var nOk = rows.filter(function (r) { return r.ok; }).length;
      $('#top-status').innerHTML = (allOk ? '<span class="pill green">All ' + rows.length + ' checks pass</span>' : '<span class="pill green">' + nOk + ' checks pass</span> <span class="pill red">' + (rows.length - nOk) + ' show differences</span>') +
        ' <a href="#checks">See the checks</a>';
    }
    setTimeout(chunk, 30);
  }

  function assumptions() {
    var c = FL.cat(), pr = FL.pool().priced, noKg = pr.filter(function (id) { return c['w' + id].kg == null; }).length;
    $('#as-nokg').textContent = noKg + ' of ' + pr.length;
    var qu = FL.pool().quote; $('#as-qnokg').textContent = qu.filter(function (id) { return c['w' + id].kg == null; }).length + ' of ' + qu.length;
    var A = window.independentFreight.assumptions || [];
    $('#as-indep').innerHTML = A.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
  }

  scenarios();
  slider();
  assumptions();
  fetch('fraktlabbet/orders-12m.txt').then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (t) { replay(t); })
    .catch(function (e) { $('#rp-sum').textContent = 'Could not load the order file (' + e.message + '). Open the page over http, not as a local file.'; })
    .then(checks);
})();
