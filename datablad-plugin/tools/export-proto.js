// Test data for the plugin preview: the prototype's 553 products as plugin product arrays.
// Source: catalog.js and catalog-product.js in the repository root (data/tuotedata-master.xlsx and SB granskning Sheet).
// Run: node tools/export-proto.js  ->  tools/proto-products.json
// In WordPress the same values come from the product's fields (config/fields.php), not from here.
const fs = require('fs'), path = require('path');
const PROTO = path.resolve(__dirname, '../..');
global.window = {};
require(path.join(PROTO, 'catalog.js'));
require(path.join(PROTO, 'catalog-product.js'));
const C = window.SB_CATALOG, P = window.SB_PRODUCT;

// Swedish values for the master's English terms: the VAL map of SvProdukt.dc.html
const html = fs.readFileSync(path.join(PROTO, 'SvProdukt.dc.html'), 'utf8');
const i0 = html.indexOf('const VAL = ') + 'const VAL = '.length;
let d = 0, i = i0;
for (; i < html.length; i++) { if (html[i] === '{') d++; else if (html[i] === '}' && --d === 0) break; }
const VAL = Function('return ' + html.slice(i0, i + 1))();
const sv = (s) => String(s).split(/\s*[|,]\s*/).map((x) => (VAL[x] ? VAL[x][0] : x)).join(', ');

// master column -> field key (two keys for a pair column)
const COL = { 60: 'sku', 64: 'sales_unit', 66: 'ean', 68: 'e_number', 70: 'rsk', 74: 'per_pallet', 88: 'load_class', 90: 'load_capacity',
  92: 'material', 94: 'weight', 96: 'standard', 98: 'trafikverket', 103: 'well_type', 105: ['fits_min', 'fits_max'], 109: 'outer_d',
  111: 'cover_type', 113: 'lockable', 115: 'lock_type', 117: 'features', 119: 'size', 121: 'location', 123: 'shape', 125: ['open_w', 'open_l'],
  129: ['outer_w', 'outer_l'], 133: 'mounting', 135: 'environment', 137: 'features', 139: 'fire_rating', 141: 'adjust', 143: 'use',
  145: ['inner_l', 'inner_w'], 149: 'height', 151: 'modular', 153: 'max_duct', 155: 'lid_included', 157: 'series', 159: 'model', 161: 'height',
  163: ['base_w', 'base_l'], 167: 'fixing', 169: 'size', 171: ['frame_open_w', 'frame_open_l'], 175: ['frame_outer_w', 'frame_outer_l'],
  179: 'frame_h', 181: 'flow_area', 183: 'hinged', 185: 'outer_diameter', 187: 'length_m', 189: 'pressure_class', 191: 'colour',
  193: 'volume', 195: 'ns', 197: 'profile_type', 199: 'length_m' };
const NUM = new Set(['load_capacity', 'weight', 'per_pallet', 'fits_min', 'fits_max', 'outer_d', 'open_w', 'open_l', 'outer_w', 'outer_l', 'adjust',
  'inner_l', 'inner_w', 'height', 'max_duct', 'base_w', 'base_l', 'frame_open_w', 'frame_open_l', 'frame_outer_w', 'frame_outer_l', 'frame_h',
  'flow_area', 'outer_diameter', 'length_m', 'volume', 'ns']);
const MULTI = new Set(['load_class', 'standard', 'features', 'material']);
// fields the Sheet marks as not checked (nc) are left empty, as they would be in WooCommerce
const NC = { cls: ['load_class'], mat: ['material'], kg: ['weight'], h: ['height'], il: ['inner_l'], iw: ['inner_w'] };
// extra rows that are really a field: fill the field instead of adding a row
const EXTRA_FIELD = { 'RSK-nummer': 'rsk', Standard: 'standard', Vikt: 'weight', Belastningsklass: 'load_class', 'Yttermått lock': 'outer_d', Höjd: 'height', Färg: 'colour', 'Bärförmåga': 'load_capacity', 'Nominell storlek (NS)': 'ns', 'Nominell storlek': 'ns', Volym: 'volume', 'Låsning': 'lock_type' };
const DOC = { montering: 'Monteringsanvisning', ritning: 'Måttritning' };

function group(it, v) {
  if (it.tpl === 'kannet') return 'kannet';
  if (it.tpl === 'luukut') return 'luukut';
  if (it.tpl === 'plintar') return 'plintar';
  if (it.tpl === 'kabel') return 'kabelbrunnar';
  if (v.volume || v.ns) return 'avskiljare';
  if (v.profile_type) return 'jarnvag';
  if (v.frame_open_w || v.frame_outer_w || v.flow_area) return 'gatugods';
  if (v.outer_diameter || v.pressure_class || (v.length_m && v.colour)) return 'ror';
  if (v.fits_min || v.well_type) return 'kannet';
  return 'allmant';
}
function extraGroup(label) {
  if (/mått|höjd|bredd|längd|diameter|utlopp|djup|tjocklek|volym|area|storlek|justering|dimension/i.test(label)) return 'Mått';
  if (/klass|standard|material|kvalitet|last|hållfasthet|godkänn|livslängd|betong|cement|exponering|densitet|armering|svets|bärförmåga|tryck|stenstorlek|jordtryck|excentricitet/i.test(label)) return 'Klass och material';
  return 'Utförande';
}
function lead(p, name) {
  const n = name.toLowerCase();
  for (const s0 of p.s || []) {
    const s = s0.replace(/\s+/g, ' ').trim();
    if (s.length < 40 || s.toLowerCase().startsWith(n) || /^(vikt|höjd|bredd|se |produktblad)/i.test(s)) continue;
    if (s.length <= 260) return s;
    const cut = s.slice(0, 260), dot = cut.lastIndexOf('. ');
    return dot > 80 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '.';
  }
  return '';
}

const out = [];
for (const it of C.items) {
  const p = P[it.id] || {};
  const v = {};
  for (const r of p.t || []) {
    const k = COL[r[0]];
    if (!k) continue;
    if (Array.isArray(k)) { v[k[0]] = r[1]; if (r[2] != null && r[2] !== '') v[k[1]] = r[2]; }
    else if (MULTI.has(k)) v[k] = sv(r[1]).split(', ');   // several terms, as a pa_ attribute gives them
    else v[k] = NUM.has(k) ? r[1] : sv(r[1]);
  }
  if (!v.sku && it.sku && it.sku !== it.u.split('/').filter(Boolean).pop()) v.sku = it.sku;
  for (const f of it.nc || []) for (const k of NC[f] || []) delete v[k];
  const extra = [];
  for (const x of p.x || []) {
    const fk = EXTRA_FIELD[x[0]];
    if (fk) { if (v[fk] == null || v[fk] === '') v[fk] = x[1]; continue; }
    extra.push([x[0], x[1], extraGroup(x[0])]);
  }
  const slug = it.u.split('/').filter(Boolean).pop();
  out.push({
    id: it.id, name: it.n, slug, url: 'https://www.svenskabrunnslock.se' + it.u, lead: lead(p, it.n),
    image: (p.img || [])[0] || '', image_alt: it.n, group: group(it, v), quote: !!it.q,
    values: v, extra, docs: (p.doc || []).map((x) => DOC[x[0]]).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i),
    edition: 1, date: '2026-12-09', category: it.cat,
  });
}
fs.writeFileSync(path.join(__dirname, 'proto-products.json'), JSON.stringify(out, null, 1));
const g = {}; out.forEach((p) => (g[p.group] = (g[p.group] || 0) + 1));
console.log(out.length, 'products', JSON.stringify(g));
