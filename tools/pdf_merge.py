# PDF-lukujen yhdistäminen: data/pdf-cache/out/*.json (kortit skriptillä, muut agentin lukemina tekstistä) -> proto/tools/pdf-data.json
# Käyttö: python3 tools/pdf_merge.py   (jälkeen: python3 tools/build-catalog.py)
# Rakenne: products[id] = {sku, name, attrs:[{k, label?, v, u?, c, src}]}, sources[slug] = {url, doc, note, status}, broken = [url].
# Ei kirjoita masteriin eikä Sheetiin. Yhdistämissäännöt masterin ja Sheetin kanssa ovat build-catalog.py:ssä.
import os, re, json, glob, collections
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '../../data/pdf-cache')
man = json.load(open(os.path.join(CACHE, 'manifest.json')))
bySlug = {v['slug']: (u, v) for u, v in man.items() if v['slug']}
LABEL = {'material': 'Material', 'standard': 'Standard', 'belastningsklass': 'Belastningsklass', 'vikt_kg': 'Vikt', 'langd_mm': 'Längd', 'bredd_mm': 'Bredd', 'hojd_mm': 'Höjd',
         'diameter_mm': 'Diameter', 'tjocklek_mm': 'Tjocklek', 'invandigt_matt': 'Invändigt mått', 'utvandigt_matt': 'Utvändigt mått', 'fri_oppning': 'Fri öppning',
         'volym_l': 'Volym', 'tryckklass': 'Tryckklass', 'ringstyvhet': 'Ringstyvhet', 'brandklass': 'Brandklass', 'farg': 'Färg', 'ytbehandling': 'Ytbehandling',
         'justeringsman': 'Justeringsmån', 'antal_per_pall': 'Antal per pall', 'barforman_kn': 'Bärförmåga', 'rsk': 'RSK-nummer'}
UNIT = {'vikt_kg': 'kg', 'langd_mm': 'mm', 'bredd_mm': 'mm', 'hojd_mm': 'mm', 'diameter_mm': 'mm', 'tjocklek_mm': 'mm', 'invandigt_matt': 'mm', 'utvandigt_matt': 'mm',
        'fri_oppning': 'mm', 'volym_l': 'l', 'justeringsman': 'mm', 'barforman_kn': 'kN'}
CONF = {'high': 3, 'medium': 2, 'low': 1}
def nodash(s): return s.replace('–', '-').replace('—', '-') if isinstance(s, str) else s

prods = collections.defaultdict(list)
src = {}
log = collections.Counter()
for fp in sorted(glob.glob(os.path.join(CACHE, 'out/*.json'))):
    data = json.load(open(fp, encoding='utf-8'))
    for e in data:
        slug = e['slug']
        u, v = bySlug[slug]
        linked = {p['id']: p for p in v['products']}
        src[slug] = dict(url=u, doc=e.get('doc'), note=nodash(e.get('note') or ''), kinds=sorted({p['kind'] for p in v['products']}))
        per = {p['id']: list(p.get('attrs') or []) for p in e.get('products') or []}
        for pid in linked:
            per.setdefault(pid, [])
        shared = e.get('shared') or []
        for pid, attrs in per.items():
            if pid not in linked:
                log['kohdistettu tuotteelle, jota PDF ei linkitä (ohitettu)'] += 1; continue
            own = {(a['k'], a.get('label')) for a in attrs}
            for a in attrs + [s for s in shared if (s['k'], s.get('label')) not in own]:
                k = a['k']
                if k != 'x' and k not in LABEL: log['tuntematon avain ' + k] += 1; continue
                if not str(a.get('v', '')).strip(): continue
                d = dict(k=k, v=nodash(str(a['v']).strip()), c=a.get('c', 'medium'), src=slug)
                if k == 'x': d['label'] = nodash(a.get('label') or '')
                if a.get('u') or UNIT.get(k): d['u'] = a.get('u') or UNIT.get(k)
                if a.get('ev'): d['ev'] = nodash(a['ev'])[:120]
                prods[pid].append(d)
# Yhteensopivuus: sama avain (ja x-tyypillä sama label) useasta PDF:stä: korkein varmuus voittaa, eriävät arvot merkitään ristiriidaksi PDF:ien välillä.
out = {}
pdfconf = []
for pid, attrs in prods.items():
    by = collections.defaultdict(list)
    for a in attrs: by[(a['k'], a.get('label', ''))].append(a)
    keep = []
    for key, lst in by.items():
        lst.sort(key=lambda a: -CONF.get(a['c'], 0))
        best = lst[0]
        norm = lambda s: re.sub(r'[\s,]', '', str(s).lower())
        def same(a, b):
            if key[0] == 'material':
                cat = lambda v: ('iron' if 'järn' in v.lower() else '') + ('plast' if re.search(r'plast|komposit|grp|glasfiber|polym|polyeten|pe\b', v.lower()) else '') + ('stal' if re.search(r'stål|\bs\d{3}', v.lower()) else '') + ('betong' if 'betong' in v.lower() else '')
                return cat(a) == cat(b)
            if key[0] == 'standard': return set(re.findall(r'\d{3,}', a)) & set(re.findall(r'\d{3,}', b)) != set()
            if key[0] == 'ytbehandling' or key[1] in ('Certifiering',): return True
            return norm(a) == norm(b)
        diff = [a for a in lst[1:] if not same(a['v'], best['v'])]
        if diff: pdfconf.append(dict(id=pid, k=key[0], label=key[1], values=[(a['v'], a['src'], a['c']) for a in lst]))
        keep.append(best)
    out[pid] = dict(attrs=keep)
broken = [dict(url=u, products=[dict(id=p['id'], name=p['name'], kind=p['kind']) for p in v['products']]) for u, v in sorted(man.items()) if v['status'] == 'broken']
nofetch = sorted(u for u, v in man.items() if v['status'] == 'not-fetched')
scanned = sorted(u for u, v in man.items() if v['status'] == 'scanned')
allp = {p['id'] for v in man.values() for p in v['products']}
textp = {p['id'] for v in man.values() if v['status'] == 'text' for p in v['products']}
cov = dict(products_with_pdf_link=len(allp), products_with_readable_text=len(textp), products_with_extracted_data=len(out),
           pdf_urls=len(man), text=sum(1 for v in man.values() if v['status'] == 'text'), broken=len(broken), scanned=len(scanned), notfetched=len(nofetch))
res = dict(_info='Generoitu: python3 tools/pdf_merge.py (lähteet data/pdf-cache/out/*.json). Älä muokkaa käsin. c = varmuus (high, medium, low), src = lähde-PDF (sources), ev = lainaus PDF:stä.',
           coverage=cov, products=out, sources=src, broken=broken, notfetched=nofetch, scanned=scanned, pdf_conflicts=pdfconf)
json.dump(res, open(os.path.join(HERE, 'pdf-data.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'tuotetta, attribuutteja', sum(len(v['attrs']) for v in out.values()), '; rikki', len(broken), 'skannattu', len(scanned), 'ei haettu', len(nofetch), '; PDF-PDF-ristiriitoja', len(pdfconf), dict(log))
