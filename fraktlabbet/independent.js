/*
 * Independent reference implementation of the Svenska Brunnslock freight rule.
 * Source: service-design/rahtimalli.md, section 3.2 "Korin laskusaanto" (with 3.1 and 4 as context).
 * Written from the document only, without looking at any other implementation.
 * 1.12.2026: rule order changed with the document (D24 decided): quote product is now rule 0, missing weight rule 1.
 */
(function (root) {
  'use strict';

  // Example values from section 3.2 / section 4 of the document.
  var LIMIT_OMBUD_KG = 20;      // rule 2
  var LIMIT_HOME_KG = 30;       // rule 3
  var LIMIT_HEAVY_KG = 150;     // rule 4
  var LARGE_PER_PALLET = 10;    // rules 3, 4, 5 and pallet step 2/3
  var KG_PER_PALLET = 800;      // general pallet, step 2/3
  var KG_RIDING_FREE = 1000;    // other goods on plinth and Betonglock pallets, step 2
  var MAX_PALLETS = 5;          // rule 6

  var PRICE_OMBUD = 172;
  var PRICE_HOME = 590;
  var PRICE_HEAVY = 1240;
  var PRICE_PALLET = {
    plint: 2400,
    betong1000: 2080,
    betong1200: 2750,
    general: 1480
  };

  // Plinth capacities, expressed in "units" out of 120 per pallet so that
  // fractions of the same pallet type can be summed exactly (LCM of 30, 20, 8, 4 = 120).
  var PLINT_UNITS_PER_PALLET = 120;

  function isNum(x) {
    return typeof x === 'number' && isFinite(x);
  }

  function round6(x) {
    return Math.round(x * 1e6) / 1e6;
  }

  // Returns { type: 'plint', perPallet: n } | { type: 'betong1000'|'betong1200', perPallet: 2 } | null
  function specialPallet(line) {
    if (line.fr !== 'pall' && line.fr !== 'plint') return null;
    var name = String(line.name || '');
    var m;
    if (/Betongplint\s+KP\s*\+/i.test(name)) {
      return { type: 'plint', perPallet: 4, label: 'KP+' };
    }
    if (/Betongplint\s+KP\b/i.test(name)) {
      return { type: 'plint', perPallet: 8, label: 'KP' };
    }
    m = /Betongplint\s+TP\s*(\d+)/i.exec(name);
    if (m) {
      var size = parseInt(m[1], 10);
      return { type: 'plint', perPallet: size <= 300 ? 30 : 20, label: 'TP ' + size };
    }
    if (/Betonglock\s+1000\s*\/\s*600/i.test(name)) {
      return { type: 'betong1000', perPallet: 2, label: 'Betonglock 1000/600' };
    }
    if (/Betonglock\s+1200\s*\/\s*600/i.test(name)) {
      return { type: 'betong1200', perPallet: 2, label: 'Betonglock 1200/600' };
    }
    return null;
  }

  function independentFreight(lines) {
    lines = lines || [];
    var steps = [];
    var i, l, qty;

    var totalKg = 0;
    var largeCount = 0;
    var missingWeight = false;
    var hasOffer = false;
    var onlySmall = true;

    for (i = 0; i < lines.length; i++) {
      l = lines[i];
      qty = isNum(l.qty) ? l.qty : 0;
      if (l.kg === null || l.kg === undefined || !isNum(l.kg)) {
        missingWeight = true;
      } else {
        totalKg += qty * l.kg;
      }
      if (l.offer === true || l.fr === 'offert') hasOffer = true;
      if (l.fr === 'skrym') largeCount += qty;
      if (l.fr !== 'ombud') onlySmall = false;
    }
    totalKg = round6(totalKg);

    var out = {
      rule: null,
      delivery: null,
      price: null,
      homeAlternative: null,
      pallets: null,
      palletCount: null,
      totalKg: totalKg,
      largeCount: largeCount,
      steps: steps
    };

    steps.push('Cart: ' + lines.length + ' line(s), total ' + totalKg + ' kg, ' + largeCount + ' large item(s).');

    // Rule 0
    if (hasOffer) {
      steps.push('Rule 0: cart has a quote-only product or an Offertfrakt product, so the cart is sent as a quote request and freight comes in the quote.');
      out.rule = 0; out.delivery = 'quote';
      return out;
    }
    steps.push('Rule 0: no quote-only or Offertfrakt product, no match.');

    // Rule 1
    if (missingWeight) {
      steps.push('Rule 1: a product has no weight, so the shop cannot calculate the freight and the cart is sent as a quote request (Olli 4.12.).');
      out.rule = 1; out.delivery = 'quote';
      return out;
    }
    steps.push('Rule 1: every product has a weight, no match.');

    // Rule 2
    if (onlySmall && totalKg <= LIMIT_OMBUD_KG) {
      steps.push('Rule 2: only small products and ' + totalKg + ' kg <= ' + LIMIT_OMBUD_KG + ' kg, so pickup point ' + PRICE_OMBUD + ' kr (home ' + PRICE_HOME + ' kr).');
      out.rule = 2; out.delivery = 'ombud'; out.price = PRICE_OMBUD; out.homeAlternative = PRICE_HOME;
      return out;
    }
    steps.push('Rule 2: ' + (onlySmall ? 'only small products but ' + totalKg + ' kg > ' + LIMIT_OMBUD_KG + ' kg' : 'cart has a product that is not small') + ', no match.');

    // Rule 3
    if (totalKg <= LIMIT_HOME_KG && largeCount <= LARGE_PER_PALLET) {
      steps.push('Rule 3: ' + totalKg + ' kg <= ' + LIMIT_HOME_KG + ' kg and ' + largeCount + ' large <= ' + LARGE_PER_PALLET + ', so parcel home ' + PRICE_HOME + ' kr.');
      out.rule = 3; out.delivery = 'home'; out.price = PRICE_HOME;
      return out;
    }
    steps.push('Rule 3: ' + totalKg + ' kg vs ' + LIMIT_HOME_KG + ' kg, ' + largeCount + ' large vs ' + LARGE_PER_PALLET + ', no match.');

    // Rule 4
    if (totalKg <= LIMIT_HEAVY_KG && largeCount <= LARGE_PER_PALLET) {
      steps.push('Rule 4: ' + totalKg + ' kg <= ' + LIMIT_HEAVY_KG + ' kg and ' + largeCount + ' large <= ' + LARGE_PER_PALLET + ', so heavy home delivery ' + PRICE_HEAVY + ' kr.');
      out.rule = 4; out.delivery = 'heavy'; out.price = PRICE_HEAVY;
      return out;
    }
    steps.push('Rule 4: ' + totalKg + ' kg vs ' + LIMIT_HEAVY_KG + ' kg, ' + largeCount + ' large vs ' + LARGE_PER_PALLET + ', no match.');

    // Rule 5: pallet count
    steps.push('Rule 5: ' + totalKg + ' kg > ' + LIMIT_HEAVY_KG + ' kg or ' + largeCount + ' large > ' + LARGE_PER_PALLET + ', so pallets.');

    var plintUnits = 0;
    var betong1000Qty = 0;
    var betong1200Qty = 0;
    var otherKg = 0;
    var otherLarge = 0;

    for (i = 0; i < lines.length; i++) {
      l = lines[i];
      qty = isNum(l.qty) ? l.qty : 0;
      var sp = specialPallet(l);
      if (sp && sp.type === 'plint') {
        plintUnits += qty * (PLINT_UNITS_PER_PALLET / sp.perPallet);
        steps.push('  ' + qty + ' x ' + (l.name || sp.label) + ': plinth pallet, ' + sp.perPallet + ' per pallet (' + qty + '/' + sp.perPallet + ').');
      } else if (sp && sp.type === 'betong1000') {
        betong1000Qty += qty;
        steps.push('  ' + qty + ' x ' + (l.name || sp.label) + ': Betonglock 1000 pallet, 2 per pallet.');
      } else if (sp && sp.type === 'betong1200') {
        betong1200Qty += qty;
        steps.push('  ' + qty + ' x ' + (l.name || sp.label) + ': Betonglock 1200 pallet, 2 per pallet.');
      } else {
        otherKg += qty * l.kg;
        if (l.fr === 'skrym') otherLarge += qty;
      }
    }
    otherKg = round6(otherKg);

    var nPlint = Math.ceil(plintUnits / PLINT_UNITS_PER_PALLET);
    var nB1000 = Math.ceil(betong1000Qty / 2);
    var nB1200 = Math.ceil(betong1200Qty / 2);
    var hasSpecial = (nPlint + nB1000 + nB1200) > 0;
    var nGeneral;

    if (hasSpecial) {
      steps.push('  Step 1: plinth pallets ' + nPlint + ' (sum of shares ' + round6(plintUnits / PLINT_UNITS_PER_PALLET) + ', rounded up), Betonglock 1000 pallets ' + nB1000 + ', Betonglock 1200 pallets ' + nB1200 + '.');
      var excessKg = Math.max(0, otherKg - KG_RIDING_FREE);
      var excessLarge = Math.max(0, otherLarge - LARGE_PER_PALLET);
      var byKg = Math.ceil(round6(excessKg / KG_PER_PALLET));
      var byLarge = Math.ceil(excessLarge / LARGE_PER_PALLET);
      nGeneral = Math.max(byKg, byLarge);
      steps.push('  Step 2: other goods ' + otherKg + ' kg and ' + otherLarge + ' large ride free up to ' + KG_RIDING_FREE + ' kg and ' + LARGE_PER_PALLET + ' large; excess ' + round6(excessKg) + ' kg needs ' + byKg + ', excess ' + excessLarge + ' large needs ' + byLarge + ', so ' + nGeneral + ' extra general pallet(s).');
    } else {
      var gKg = Math.ceil(round6(otherKg / KG_PER_PALLET));
      var gLarge = Math.ceil(otherLarge / LARGE_PER_PALLET);
      nGeneral = Math.max(gKg, gLarge, 1);
      steps.push('  Step 3: no plinths or Betonglock pallets; ' + otherKg + ' kg needs ' + gKg + ', ' + otherLarge + ' large needs ' + gLarge + ', minimum 1, so ' + nGeneral + ' general pallet(s).');
    }

    var pallets = {};
    if (nPlint > 0) pallets.plint = nPlint;
    if (nB1000 > 0) pallets.betong1000 = nB1000;
    if (nB1200 > 0) pallets.betong1200 = nB1200;
    if (nGeneral > 0) pallets.general = nGeneral;
    var palletCount = nPlint + nB1000 + nB1200 + nGeneral;
    out.pallets = pallets;
    out.palletCount = palletCount;

    // Rule 6
    if (palletCount > MAX_PALLETS) {
      steps.push('Rule 6: ' + palletCount + ' pallets > ' + MAX_PALLETS + ', so freight comes in a quote (no price in the shop).');
      out.rule = 6; out.delivery = 'pallet-quote'; out.price = null;
      return out;
    }

    var price = nPlint * PRICE_PALLET.plint + nB1000 * PRICE_PALLET.betong1000 +
      nB1200 * PRICE_PALLET.betong1200 + nGeneral * PRICE_PALLET.general;
    steps.push('  Step 4: price ' + nPlint + ' x ' + PRICE_PALLET.plint + ' + ' + nB1000 + ' x ' + PRICE_PALLET.betong1000 + ' + ' + nB1200 + ' x ' + PRICE_PALLET.betong1200 + ' + ' + nGeneral + ' x ' + PRICE_PALLET.general + ' = ' + price + ' kr.');
    steps.push('Rule 6: ' + palletCount + ' pallets <= ' + MAX_PALLETS + ', no match; result is rule 5.');
    out.rule = 5; out.delivery = 'pallet'; out.price = price;
    return out;
  }

  independentFreight.assumptions = [
    'Rule order is applied literally: 0, 1, 2, 3, 4, 5, then 6. Rule 6 can only be reached after rule 5 matches (rule 5 covers everything rule 4 does not), so rule 6 is treated as an override of rule 5: pallets are counted first and if there are more than 5 the result is rule 6 (pallet-quote, price null). The document examples (57 Composite 1340, 120 TP 600) confirm this reading.',
    'Rule 0 (quote product) is checked before rule 1 (missing weight), so a cart with a quote-only or Offertfrakt product returns rule 0 (quote) even if it also contains a weightless product.',
    'Missing weight means kg is null, undefined or not a finite number. kg = 0 counts as a known weight of 0 kg.',
    'Rule 0 matches when any line has offer === true or fr === "offert".',
    'Small ("Pieni") = fr "ombud". Large ("Iso", the "isoa tuotetta" counted in rules 3, 4, 5 and the pallet steps) = fr "skrym" only. Pallet goods (pall, plint) are never counted as large items, even when bulky. largeCount is the sum of qty over skrym lines.',
    'Rule 2 requires every line to be fr "ombud" and total weight <= 20 kg (limits are inclusive: "enintaan"). An empty cart vacuously satisfies "only small products" and returns rule 2.',
    'Rules 3 and 4 have no profile condition: any cart (including pallet goods such as a light cast iron lid or AP plinth, or concrete plinths) that is <= 30 kg (rule 3) or <= 150 kg (rule 4) with <= 10 large items gets parcel home or heavy home delivery. Rule 3 thereby also catches small-only carts between 20 and 30 kg.',
    'All weight limits are on the total cart weight (sum of qty * kg), as section 3.2 says, not per parcel. Weights are rounded to 6 decimals before comparisons to avoid floating point noise.',
    'Own pallet types (step 1) are decided from the Swedish product name, for lines with fr "pall" or "plint": "Betongplint KP+..." (with or without a space after the plus) = plinth pallet, 4 per pallet; "Betongplint KP ..." = plinth pallet, 8 per pallet; "Betongplint TP n" = plinth pallet, 30 per pallet when n <= 300 (TP 200, 300) and 20 per pallet otherwise (TP 400 to 600; sizes outside the listed ones fall into the nearest bucket by that threshold).',
    'TP, KP and KP+ share one pallet type (plinttilava, 2 400 kr) and their shares are summed and rounded up together (the document example 10 TP 600 + 10 TP 200 = 1 pallet). The sum is computed exactly in 1/120 pallet units.',
    'AP plinths ("Betongplint AP ...") are not in the list of products with their own pallet type (only TP, KP, KP+ and Betonglock 1000/1200 are), and section 1 / 3.1 put them in the Pall class, so they are general pallet goods counted by weight. The same applies to any fr "plint" line whose name is not TP, KP or KP+.',
    'Only the gardspump concrete lids get their own Betonglock pallet type: "Betonglock 1000/600 ..." = Betonglock 1000 pallet (2 080 kr, 2 per pallet) and "Betonglock 1200/600 ..." = Betonglock 1200 pallet (2 750 kr, 2 per pallet). Reason: sections 1 and 3.1 say the Betonglock 1000 and 1200 classes hold exactly these two products, while the other concrete lids (34) are in the Pall class. So "Betonglock 1000 till brunnsring.", "Betonglock 1200 med manhal", "Betonglock 1000 Korbart" and other concrete lids are general pallet goods counted by weight. AMBIGUITY: section 3.2 says "plinteilla ja betonikansilla on oma lavatyyppi" and lists "Betonglock 1000 ja 1200: 2", which could also be read as covering every 1000 or 1200 Betonglock.',
    'Betonglock 1000 and Betonglock 1200 are separate pallet types (different prices) and do not mix with each other or with plinth pallets ("Lavatyypit eivat sekoitu").',
    'All other goods (small, large, general pall goods, AP plinths, other concrete lids, unrecognised pall/plint names) form the "other goods" pool, measured by their weight and by the count of large (skrym) items. Plinth and Betonglock weight is not part of this pool.',
    'With plinth or Betonglock pallets present, the free allowance for other goods is 1 000 kg and 10 large items in total for the whole cart (not per special pallet; the text gives one allowance). Extra general pallets = max(ceil(excess kg / 800), ceil(excess large / 10)), where excess is the amount over the allowance; 0 when within it.',
    'Without plinth or Betonglock pallets: general pallets = max(ceil(other kg / 800), ceil(large / 10), 1).',
    'Pallet price = 2 400 per plinth pallet + 2 080 per Betonglock 1000 pallet + 2 750 per Betonglock 1200 pallet + 1 480 per general pallet. The old rule "1 480 kr per 8 kpl" for the Pall class is not used: the new model counts general pallets by weight and large items only.',
    'Unknown fr codes are treated as general pallet goods (not small, not large).',
    'qty that is not a finite number is treated as 0. Prices are SEK incl. VAT as in the document.'
  ];

  root.independentFreight = independentFreight;
  if (typeof module !== 'undefined') module.exports = independentFreight;
})(typeof window !== 'undefined' ? window : globalThis);
