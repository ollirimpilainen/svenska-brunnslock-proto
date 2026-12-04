# Poimii tuotedata-master.xlsx:n Products-sheetistä yleisen kategoriasivun datan proto/catalog.js:ään.
# Google Sheetin (SB granskning, yksi totuus 4.12.2026 alkaen) arvot voittavat: tools/sheet/*.json. Raportti: tools/sheet/RAPORTTI.md.
import re, json, sys
from collections import defaultdict, Counter
sys.path.insert(0, __import__('os').path.dirname(__file__))
from xlsx_read import load
names, rows = load(__import__('os').path.join(__import__('os').path.dirname(__file__), '../../data/tuotedata-master.xlsx'), 2)
def na(v): return v is None or str(v).strip() in ('', 'n/a') or str(v).startswith('Not applicable')
def g(r, c): v = r.get(c); return None if na(v) else str(v).strip()
def num(v):
    try: f = float(str(v).replace(',', '.')); return int(f) if f == int(f) else f
    except: return None
def multi(v): return [x.strip() for x in v.split('|')] if v else []

# ---------- Google Sheet "SB granskning (yksi totuus)" (4.12.2026 alkaen ainoa totuus) ----------
# Sheetin välilehdet tallennetaan tools/sheet/*.json (A3:R, BEHÖVS NU -sarakkeet; lukee tuotedata-masterin omistama Sheet, vain luku).
# Sheetin arvo voittaa masterin arvon. Tyhjä solu = masterin arvo. "Gäller inte" = ei arvoa.
import glob as _glob, os as _os
SHEET_DIR = _os.path.join(_os.path.dirname(__file__), 'sheet')
SV_MAT = {'Gjutjärn': 'Cast iron', 'Aluminium': 'Aluminium', 'Stål': 'Steel', 'Varmförzinkat stål': 'Galvanised steel', 'Rostfritt stål': 'Stainless steel',
          'Betong': 'Concrete', 'Plast': 'Plastic', 'Komposit': 'Composite', 'Glasfiber': 'Glass fibre'}
# Sheetin sarake -> catalog.js-kenttä (mitat välilehden mukaan)
SHEET_DIM = {'Passar inv. mått min mm': 'rlo', 'Passar inv. mått max mm': 'rhi', 'Fri öppning B mm': 'ow', 'Fri öppning L mm': 'ol',
             'Fri öppning B eller Ø mm': 'ow', 'Invändigt mått L mm': 'il', 'Invändigt mått B mm': 'iw', 'Höjd mm': 'h'}
SHEET = {}      # id -> {svensk rubrik: värde}
SHEET_TAB = {}  # id -> välilehti
FLYTTA = {}     # id -> rivi (Flytta eller inte)
FAMCODE = {}    # luettava perhenimi -> SF-koodi (_familjer)
SHEET_META = {}
BILDER = {}     # id -> [Bilder (utkast) -rivi]
def _num(v):
    try:
        f = float(str(v).replace(',', '.').replace('\xa0', '').replace(' ', ''))
        return int(f) if f == int(f) else f
    except Exception: return None
def _blank(v): return v is None or str(v).strip() == ''
def _na(v): return str(v).strip().lower() in ('gäller inte', 'n/a')
for fp in sorted(_glob.glob(_os.path.join(SHEET_DIR, '*.json'))):
    d = json.load(open(fp, encoding='utf-8'))
    slug = _os.path.basename(fp)[:-5]
    vals = d.get('values') or []
    SHEET_META[slug] = dict(tab=d.get('tab'), fetched=d.get('fetched'), rows=len(vals))
    if slug == 'familjer':
        for row in vals[1:]:
            if len(row) >= 2 and row[1].strip(): FAMCODE.setdefault(row[1].strip(), row[0].strip())
        continue
    if slug == 'bilder':
        # Bilder (utkast): valmistajan luonnoskuvat (Olli 4.12.: protossa luonnoksena lähdemerkinnällä, ei tuotantoon ilman SB:n kirjallista lupaa)
        hdr = vals[0] if vals else []
        for row in vals[1:]:
            r = dict(zip(hdr, row))
            if str(r.get('ID', '')).strip().isdigit() and str(r.get('Bild (URL)', '')).startswith('http'):
                BILDER.setdefault(str(r['ID']).strip(), []).append(r)
        continue
    if slug == 'flytta':
        hdr = vals[0] if vals else []
        for row in vals[1:]:
            if row and str(row[0]).strip().isdigit(): FLYTTA[str(row[0]).strip()] = dict(zip(hdr, row))
        continue
    hdr = vals[0] if vals else []
    for row in vals[1:]:
        if not row or not str(row[0]).strip().isdigit(): continue
        rid = str(row[0]).strip()
        SHEET[rid] = {h: (row[i] if i < len(row) else '') for i, h in enumerate(hdr)}
        SHEET_TAB[rid] = d.get('tab')

CATS = [
 ('lock', 'Brunnslock och luckor', 'Kaivonkannet ja luukut', 'Brunnslock och luckor', [
   ('latta','Lätta brunnslock','Kevyet kaivonkannet'), ('plastbrunn','Lätta lock för plastbrunnar','Kevyet kannet muovikaivoihin'), ('plast','Brunnslock i plast','Muovikannet'),
   ('betong','Betonglock','Betonikannet'), ('gjutjarn','Lock och sil i gjutjärn','Valurautakannet ja sihdit'), ('luckor','Luckor','Luukut'),
   ('golv','Golv- och krypgrundsluckor','Lattia- ja ryömintätilan luukut'), ('sakerhet','Säkerhets- och evakueringsluckor','Turva- ja poistumisluukut'),
   ('kund','Kundanpassade luckor','Mittatilausluukut'), ('tillbehor','Locköppnare och tillbehör','Kannennostimet ja tarvikkeet')]),
 ('el', 'Elinfrastruktur', 'Sähköinfra', 'Elinfrastruktur', [
   ('kabelbrunn','Kabelbrunnar','Kaapelikaivot'), ('skarv','Skarv- och optobrunnar','Jatkos- ja optokaivot'), ('rannor','Kabelrännor','Kaapelikourut'),
   ('skyddsror','Kabelskyddsrör','Kaapelinsuojaputket'), ('flerfack','Flerfackskanaler','Monikanavaputket')]),
 ('bygg', 'Bygg', 'Rakentaminen', 'Bygg', [
   ('plintar','Betongplintar','Betoniplintit'), ('stolp','Stolpfundament och stolpskor','Pylväsperustukset ja pylväskengät'), ('markskruv','Markskruvar','Maaruuvit'),
   ('stegar','Glasfiberstegar','Lasikuitutikkaat'), ('fallskydd','Fallskydd','Putoamissuojaus')]),
 ('trafik', 'Trafik', 'Liikenne', 'Trafik', [
   ('gjutjarn','Gjutjärnsbetäckningar och gatugods','Valurautakannet ja katuvalut'), ('flyg','Betäckningar för flygplatser och hamnar','Lentokenttien ja satamien kannet'),
   ('trumogon','Trumögon','Rumpusilmät'), ('stolpar','Stolpar för bullerskärmar','Meluesteiden pylväät')]),
 ('jvg', 'Järnväg', 'Rautatie', 'Järnväg', [
   ('lock','Kabelbrunnslock i aluminium och durkplåt','Alumiini- ja ruutulevykannet'), ('fundament','Betongfundament och stolprör','Betoniperustukset ja pylväsputket'),
   ('planering','Planeringslåda för makadam','Sepelilaatikot'), ('stegjarn','Stegjärn och nedstigning','Kiipeilyraudat ja laskeutumistikkaat'),
   ('profiler','Profiler','Profiilit'), ('grod','Grod- och kräldjursevakuering','Sammakko- ja matelijaesteet'), ('ovrigt','Övrigt för kabelbrunnar','Muut kaapelikaivotarvikkeet')]),
 ('ent', 'Entreprenad och mark', 'Urakointi ja maarakennus', 'Entreprenad och mark', [
   ('brunnar','Brunnar för vatten och avlopp','Vesi- ja viemärikaivot'), ('pump','Pumpar och pumphus','Pumppaamot ja pumput'), ('avskiljare','Fett- och oljeavskiljare','Rasva- ja öljynerottimet'),
   ('tankar','Glasfibertankar','Lasikuitusäiliöt'), ('tryckror','Tryckrör','Paineputket'), ('forhojning','Förhöjningsringar','Korotusrenkaat'), ('stodmurar','Stödmurar','Tukimuurit'),
   ('geo','Geotextiler och markgaller','Geotekstiilit ja maaritilät'), ('spont','Plastspont och sjöledningsvikter','Muoviponttilevyt ja vesijohtopainot'), ('redskap','Redskap för hjullastare och grävmaskin','Työlaitteet pyöräkuormaajiin ja kaivinkoneisiin')]),
]
IA = {c[3]: c[0] for c in CATS}

def sub_of(cat, c0, name, mat, allc=''):
    n = name.lower()
    if cat == 'lock':
        if 'Avluftningsventil' in c0 or 'Locköppnare' in c0: return 'tillbehor'
        # Moni tuote on useassa kategoriassa; kevyiden kansien kategoria voittaa, vaikka se ei olisi ensimmäinen
        if re.search(r'Lätta Brunnslock > (Lätta brunnslock för betongbrunnar|Betongring)', allc): return 'latta'
        if c0.startswith('Lätta Brunnslock'): return 'latta'
        if c0.startswith('Gjutjärns betäckningar'): return 'latta' if 'Composite' in mat else 'gjutjarn'
        if c0.startswith('Brunnslock plast'): return 'plastbrunn' if re.search(r'rör|korrug|slät', n) else 'plast'
        if c0.startswith('Betonglock') or 'Betonglock med ingjuten' in c0: return 'betong'
        if c0.startswith('Lock och sil'): return 'gjutjarn'
        if re.search(r'Golvlucka|Inspektionsluckor|Krypgrund', c0): return 'golv'
        if 'Evakuering' in c0: return 'sakerhet'
        if 'Kundanpassade' in c0: return 'kund'
        return 'luckor'
    if cat == 'el':
        if 'Skarvlåda' in c0: return 'skarv'
        if c0.startswith('Kabelbrunnar'): return 'kabelbrunn'
        if 'Flerfack' in c0: return 'flerfack'
        if 'Broränna' in c0 or c0.startswith('Kabelrännor'): return 'rannor'
        return 'skyddsror'
    if cat == 'bygg':
        if 'Stolpskor' in c0: return 'stolp'
        if c0.startswith('Betongplintar'): return 'plintar'
        if c0.startswith('Markskruvar'): return 'markskruv'
        if c0.startswith('Glasfiberstegar'): return 'stegar'
        return 'fallskydd'
    if cat == 'trafik':
        if 'flygplatser' in c0: return 'flyg'
        if 'Trumögon' in c0: return 'trumogon'
        if 'bullerskärm' in c0: return 'stolpar'
        return 'gjutjarn'
    if cat == 'jvg':
        if re.search(r'Brunnslock i (Durkplåt|Aluminium)', c0): return 'lock'
        if re.search(r'Betong ?fundament|Fundament för 60', c0): return 'fundament'
        if 'Planeringslåda' in c0: return 'planering'
        if 'Stegjärn' in c0: return 'stegjarn'
        if re.search(r'profiler|Pendelskena', c0): return 'profiler'
        if 'Grod' in c0: return 'grod'
        return 'ovrigt'
    if cat == 'ent':
        for k, pat in [('brunnar','Brunnar Vatten'),('pump','Brunnsöverbyggnad|Pumpar'),('avskiljare','AVSKILJARE'),('tankar','Glasfibertankar'),('tryckror','Tryckrör'),
                       ('forhojning','Förhöjningsringar'),('stodmurar','Stödmurar'),('geo','Geotextil|Markgaller'),('spont','Plastspont|Sjöledning'),('redskap','Redskap')]:
            if re.search(pat, c0): return k
        return 'redskap'

def fr_of(cl, quote, model):
    if quote: return 'offert'
    if not cl: return 'ombud'
    if cl.startswith('Paket'): return 'skrym'
    if cl.startswith('Betongplintar'): return 'plint'
    return 'pall'

# Rahtiprofiili: Sheetin Fraktprofil (Generon keltainen ehdotus on oletus, SB:n korjaus voittaa; Olli 4.12. F8).
# Tyhjä: masterin Shipping class (sarake 72), sitten F9-jako painosta: Liten enintään 20 kg, Stor enintään 30 kg, muuten Pallgods.
FR_SV = {'Liten': 'ombud', 'Stor': 'skrym', 'Pallgods': 'pall', 'Offertfrakt': 'offert'}
FR_EN = {'Small parcel': 'ombud', 'Large parcel': 'skrym', 'Pallet goods': 'pall', 'Quote freight': 'offert'}
STAT = Counter()
LOG = {'name': [], 'type': [], 'fr': [], 'kg': [], 'notfit': Counter(), 'flytta': []}
def ship_of(name, quote, kg, sheet_v, master_v, old):
    if quote: return 'offert', 'quote'
    v = (sheet_v or '').strip()
    src = 'sheet'
    k = FR_SV.get(v)
    if not k:
        k, src = FR_EN.get((master_v or '').strip()), 'master'
    if not k and kg is not None:
        k, src = ('ombud' if kg <= 20 else 'skrym' if kg <= 30 else 'pall'), 'F9'
    if not k:
        k, src = old, 'old'
    if k == 'pall' and re.match(r'(?i)betongplint', name or ''): k = 'plint'
    return k, src

def sheet_apply(it, r):
    """Sheetin arvot tuotteen päälle. Palauttaa muokatun it:n."""
    s = SHEET.get(it['id'])
    if not s:
        STAT['ei Sheetissä'] += 1
        return it
    STAT['Sheetissä'] += 1
    nm = (s.get('Produkt (länk)') or '').strip()
    if nm and nm != it['n']:
        LOG['name'].append((it['id'], it['n'], nm)); it['n'] = nm
    ty = (s.get('Köp eller offert') or '').strip()
    if ty in ('Köp', 'Offert'):
        q = ty == 'Offert'
        if not q and it.get('price') is None and not it.get('_price'):
            LOG['type'].append((it['id'], it['n'], 'Köp ilman hintaa, jää offertiksi')); q = True
        if q != it['q']: LOG['type'].append((it['id'], it['n'], ty))
        it['q'] = q
        if q: it['price'] = None
        elif it.get('_price') is not None: it['price'] = it['_price']
    v = s.get('Belastningsklass')
    if not _blank(v): it['cls'] = [] if _na(v) else [x.strip() for x in str(v).split('|') if x.strip() and not _na(x)]
    v = s.get('Material')
    if not _blank(v): it['mat'] = [] if _na(v) else [SV_MAT.get(x.strip(), x.strip()) for x in str(v).split('|') if x.strip()]
    v = s.get('Vikt kg/st')
    if not _blank(v):
        kg = None if _na(v) else _num(v)
        if kg != it.get('kg'): LOG['kg'].append((it['id'], it['n'], it.get('kg'), kg))
        it['kg'] = kg
    v = s.get('Antal per pall')
    if not _blank(v) and not _na(v) and _num(v): it['perPall'] = _num(v)
    v = s.get('Säljs per')
    if not _blank(v) and v.strip() not in ('Styck',) and not _na(v): it['su'] = v.strip()
    for h, k in SHEET_DIM.items():
        v = s.get(h)
        if not _blank(v): it[k] = None if _na(v) else _num(v)
    fam = s.get('Storleksfamilj')
    if not _blank(fam):
        if _na(fam): it.pop('fam', None); it.pop('sz', None); it.pop('dflt', None)
        else:
            code = FAMCODE.get(fam.strip())
            if code: it['fam'] = code
            it['famName'] = fam.strip()
            sz = s.get('Storlek (knapp)')
            if not _blank(sz) and not _na(sz): it['sz'] = sz.strip()
            it['dflt'] = (s.get('Förvald storlek') or '').strip() == 'Ja'
    for h in s:
        if h not in ('ID', 'Produkt (länk)', 'Sålda st totalt', 'Köp eller offert', 'Belastningsklass', 'Material', 'Vikt kg/st', 'Antal per pall',
                     'Fraktprofil', 'Säljs per', 'Storleksfamilj', 'Storlek (knapp)', 'Förvald storlek') and h not in SHEET_DIM and not _blank(s.get(h)):
            LOG['notfit'][h] += 1
    return it

# Siirrettävät: masterin sarake 216 (Yes tai Check), mutta Sheetin Flytta eller inte -välilehden SB:n päätös voittaa
def _migrate(r):
    fl = FLYTTA.get(str(r.get(0)))
    b = (fl or {}).get('Beslut', '').strip()
    if b == 'Flytta inte':
        LOG['flytta'].append((str(r.get(0)), r.get(1), 'Flytta inte', (fl.get('Kommentar') or '').strip())); return False
    if b == 'Flytta': return True
    return (r.get(216) or '').startswith(('Yes', 'Check'))
P = [r for r in rows[2:] if _migrate(r)]
# Tuoteperheen pohja (sarake 57) ja avaintietokenttien tarkistussarakkeet
TPL = {'Covers and lids (3.1)': 'kannet', 'Hatches (3.2)': 'luukut', 'Cable wells (3.3)': 'kabel', 'Foundations and plinths (3.4)': 'plintar'}
NC = {'cls': 88, 'mat': 92, 'kg': 94, 'rlo': 105, 'rhi': 107, 'ow': 125, 'ol': 127, 'il': 145, 'iw': 147, 'h': 161}
items = []
for r in P:
    cat = IA[g(r, 56)]
    c0 = (g(r, 14) or '').split(' | ')[0]
    name = g(r, 1)
    mat = multi(g(r, 92))
    quote = g(r, 62) == 'Quote'
    price = num(g(r, 10)) or num(g(r, 9))
    if not price: quote = True
    kg = num(g(r, 94)) or (num(g(r, 16)) or None)
    it = dict(id=g(r, 0), n=name, sku=g(r, 60) or g(r, 6), cat=cat, sub=sub_of(cat, c0, name, mat, g(r, 14) or ''),
              cls=multi(g(r, 88)), mat=mat, price=None if quote else price, q=quote, kg=kg,
              rlo=num(g(r, 105)), rhi=num(g(r, 107)), ow=num(g(r, 125)), ol=num(g(r, 127)), il=num(g(r, 145)), iw=num(g(r, 147)),
              model=g(r, 159), h=num(g(r, 161)), fam=g(r, 207), sz=g(r, 209), dflt=g(r, 213) == 'Yes', sold=num(g(r, 215)) or 0,
              fr=fr_of(g(r, 20), quote, g(r, 159)), _price=price, _ship=g(r, 72),
              u=(g(r, 3) or '').replace('https://www.svenskabrunnslock.se', ''), tpl=TPL.get(g(r, 57), 'muut'),
              nc=[k for k, c in NC.items() if 'NEEDS HUMAN CHECK' in str(r.get(c + 1) or '')])
    old_fr = it['fr']
    it = sheet_apply(it, r)
    fs = (SHEET.get(it['id']) or {}).get('Fraktprofil')
    it['fr'], src = ship_of(it['n'], it['q'], it.get('kg'), fs, it.pop('_ship'), old_fr)
    STAT['rahtiprofiili: ' + src] += 1
    if it['fr'] != old_fr: LOG['fr'].append((it['id'], it['n'], old_fr, it['fr'], src))
    it.pop('_price', None)
    items.append({k: v for k, v in it.items() if v not in (None, [], False, '') or k in ('price',)})

def famname(pat, d, lst):
    # Kuvion #-kohdat: arvo pidetään, jos se on sama kaikilla perheen tuotteilla, muuten pudotetaan
    pt = re.sub(r'^SF\d+\s+', '', pat).split()
    toks = [x['n'].split() for x in lst]
    ref = d['n'].split()
    out = []
    for i, t in enumerate(pt):
        if '#' not in t:
            out.append(ref[i] if len(toks[0]) == len(pt) and i < len(ref) and ref[i].lower() == t.lower() else t); continue
        if all(len(tk) == len(pt) for tk in toks) and len(set(tk[i] for tk in toks)) == 1:
            out.append(ref[i])
    s = ' '.join(out)
    s = re.sub(r'\(\s*\)', '', s); s = re.sub(r'\s+mm\b', '', s); s = re.sub(r'\s{2,}', ' ', s).strip(' ,-.:')
    words = {w.lower(): w for w in ref}
    s = ' '.join(words.get(w.lower(), w) for w in s.split(' '))
    if s.count('(') < s.count(')'): s = re.sub(r'\s*\S*\)', '', s).strip()
    if len(s.split()) < 2: s = d['n']
    return s[:1].upper() + s[1:]
fams = {}
for it in items:
    if it.get('fam'):
        fams.setdefault(it['fam'], []).append(it)
fam_out = {}
for f, lst in fams.items():
    d = next((x for x in lst if x.get('dflt')), None) or max(lst, key=lambda x: x.get('sold', 0))
    # Perheen nimi: Sheetin luettava Storleksfamilj (sama kuin SB näkee), muuten kuviosta päätelty
    sn = set(x.get('famName') for x in lst if x.get('famName'))
    fam_out[f] = dict(name=sn.pop() if len(sn) == 1 else famname(f, d, lst), dflt=d['id'])
for it in items: it.pop('famName', None)
cats = [dict(id=c[0], sv=c[1], fi=c[2], subs=[dict(id=s[0], sv=s[1], fi=s[2]) for s in c[4]]) for c in CATS]
import html as _html, glob, os
_HERE = os.path.dirname(__file__)
store = {}
for f in sorted(glob.glob(os.path.join(_HERE, '../../data/scripts/work/raw/store_*.json'))):
    for x in json.load(open(f, encoding='utf-8-sig')): store[str(x['id'])] = x
def paras(h):
    # HTML -> kappaleet. Ajatusviivat (Ollin sääntö): rivin alussa luetelmamerkiksi, muualla yhdysmerkiksi.
    if not h: return []
    # WordPress-shortcodet pois (nykyisen kaupan [themify_button ...]...[/themify_button], [print-me ...])
    h = re.sub(r'(?is)\[themify_button[^\]]*\].*?\[/themify_button\]', '', h)
    h = re.sub(r'(?i)\[/?[a-z]+[_-][a-z0-9_-]*(?:\s[^\]]*)?\]', '', h)
    h = re.sub(r'(?i)(?<!>)(?<!^)<strong', '\n<strong', h)  # lihavoitu väliotsikko omalle rivilleen
    h = re.sub(r'(?i)<br\b[^>]*>', '\n', h); h = re.sub(r'(?i)</(p|div|li|h\d)>', '\n\n', h); h = re.sub(r'(?i)<li[^>]*>', '\n• ', h)
    t = _html.unescape(re.sub(r'<[^>]+>', '', h)).replace('\xa0', ' ')
    out = []
    for blk in re.split(r'\n\s*\n', t):
        lines = [re.sub(r'^[\u2013\u2014-]\s+', '• ', l.strip()) for l in blk.split('\n') if l.strip()]
        # Välit (1000 to 1100) yhdysmerkillä, välilyönnein erotettu viiva pilkuksi, muut yhdysmerkiksi
        lines = [re.sub(r'(?<=\w)[\u2013\u2014](?=\w)', '-', l) for l in lines]
        lines = [re.sub(r'\s+[\u2013\u2014]\s+', ', ', l).replace('\u2013', '-').replace('\u2014', '-') for l in lines]
        if lines: out.append('\n'.join(lines))
    return out
# Tekninen data: tuoteperheen rivit sarakejärjestyksessä (yleiset kentät, sitten perheen osio). Parit yhdistetään yhdeksi riviksi.
SECTIONS = {'kannet': range(103, 121, 2), 'luukut': range(121, 143, 2), 'kabel': range(143, 157, 2), 'plintar': range(157, 171, 2),
            'Street castings and gratings (3.5)': range(171, 185, 2), 'Pipes and channels (3.6)': range(185, 193, 2),
            'Separators, tanks and pumps (3.7)': range(193, 197, 2), 'Railway profiles (3.8)': range(197, 201, 2)}
GLOBAL = [60, 64, 66, 68, 70, 74, 86, 88, 90, 92, 94, 96, 98]
PAIRS = {105: 107, 125: 127, 129: 131, 145: 147, 163: 165, 171: 173, 175: 177}
PAIRED = set(PAIRS.values())
prod = {}
for r in P:
    pid = g(r, 0); st = store.get(pid, {})
    fam57 = g(r, 57); tpl = TPL.get(fam57, 'muut')
    cols = GLOBAL + list(SECTIONS.get(tpl if tpl != 'muut' else fam57, []))
    tech = []
    ok = lambda c: g(r, c) is not None and 'NEEDS HUMAN CHECK' not in str(r.get(c + 1) or '')
    for c in cols:
        if c in PAIRED or not ok(c): continue
        if c in PAIRS and ok(PAIRS[c]): tech.append([c, g(r, c), g(r, PAIRS[c])])
        else: tech.append([c, g(r, c)])
    # Useampi " | "-eroteltu osoite samassa solussa: jokainen omaksi linkikseen
    docs = [[k, u.strip()] for k, c in (('datablad', 76), ('ritning', 78), ('montering', 80), ('certifikat', 82), ('epd', 84)) if g(r, c) for u in str(g(r, c)).split(' | ') if u.strip().startswith('http')]
    imgs = [i.get('src') for i in st.get('images', []) if i.get('src')][:6]
    prod[pid] = {k: v for k, v in dict(s=paras(st.get('short_description')), d=paras(st.get('description')), img=imgs, doc=docs, t=tech).items() if v}
# Valmistajan luonnoskuvat (Bilder (utkast)): Ollin päätös 4.12., SB:n oma kuva voittaa. Valmistajan kuva vain
# tuotteelle, jolla ei ole omaa kuvaa; lähde näytetään kuvan alla (support.js, SB_IMG_DRAFT).
DRAFT = {}
for pid, rows in BILDER.items():
    if prod.get(pid, {}).get('img'): continue
    for r in rows:
        # Lähde voi olla muotoa "https://lektar.com (artikel 4883160)": linkiksi vain osoiteosa.
        src = next((w for w in str(r.get('Källa (tillverkarens sida)', '')).split() if w.startswith('http')), '')
        DRAFT[r['Bild (URL)']] = dict(m=r.get('Tillverkare', ''), s=src)
    prod.setdefault(pid, {})['img'] = list(dict.fromkeys(r['Bild (URL)'] for r in rows))[:6]
pout = 'window.SB_PRODUCT = ' + json.dumps(prod, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(_HERE, '../catalog-product.js'), 'w').write('// Tuotesivun data: lyhyt kuvaus ja kuvaus (nykyinen kauppa, Store API 25.11.2026), kuvat, dokumentit (tuotedata-master) ja tekninen data.\n// Generoitu: python3 tools/build-catalog.py. Älä muokkaa käsin.\n' + pout)
print('product data', round(len(pout) / 1024), 'kB, store matches', sum(1 for r in P if g(r, 0) in store))
out = 'window.SB_CATALOG = ' + json.dumps(dict(cats=cats, fams=fam_out, items=items), ensure_ascii=False, separators=(',', ':')) + ';\n'
# Tuotekorttien kuva (canvaksen sb-shop: window.SB_IMG, tuote-id -> kuva): protossa kaupan ensimmäinen tuotekuva
out += 'window.SB_IMG = ' + json.dumps({i['id']: prod[i['id']]['img'][0] for i in items if prod.get(i['id'], {}).get('img')}, ensure_ascii=False, separators=(',', ':')) + ';\n'
out += 'window.SB_IMG_DRAFT = ' + json.dumps(DRAFT, ensure_ascii=False, separators=(',', ':')) + ';\n'
hdr = '// Yleisen kategoriasivun data: data/tuotedata-master.xlsx (Products) ja sen päällä Google Sheet SB granskning (tools/sheet/, haettu ' + ', '.join(sorted(set(m['fetched'] or '' for m in SHEET_META.values()))) + ').\n// Siirrettävät: masterin sarake 216 (Yes tai Check), Sheetin Flytta eller inte -päätös voittaa.\n// Generoitu: python3 tools/build-catalog.py. Älä muokkaa käsin.\n'
open(__import__('os').path.join(__import__('os').path.dirname(__file__), '../catalog.js'), 'w').write(hdr + out)
print(len(items), 'items', len(fam_out), 'families', round(len(out)/1024), 'kB')
# raportti
cnt = Counter((i['cat'], i['sub']) for i in items)
for c in CATS:
    print(c[1], {s[0]: cnt[(c[0], s[0])] for s in c[4]})
for f, v in fam_out.items(): print(f, '->', v['name'], len(fams[f]))

# ---------- raportti: mitä Sheetistä tuli ja mikä ei mahtunut protoon ----------
R = ['# Sheetin data protossa (generoitu: python3 tools/build-catalog.py)', '',
     'Lähde: Google Sheet "SB granskning (yksi totuus)", välilehdet A3:R (BEHÖVS NU), haettu ' + ', '.join(sorted(set(m['fetched'] or '' for m in SHEET_META.values()))) + '. Sheetin arvo voittaa masterin arvon; tyhjä solu = master.', '',
     '## Luvut', '']
R += ['- ' + k + ': ' + str(v) for k, v in sorted(STAT.items())]
R += ['- tuotteita catalog.js:ssä: ' + str(len(items)), '- kokoperheitä: ' + str(len(fam_out)), '']
R += ['## Ei siirretä (Flytta eller inte: SB:n päätös Flytta inte)', ''] + ['- ' + a + ' ' + str(b) + (': ' + d if d else '') for a, b, c, d in LOG['flytta']] + ['']
R += ['## Nimet Sheetistä (' + str(len(LOG['name'])) + ')', ''] + ['- ' + a + ': ' + str(b) + ' -> ' + c for a, b, c in LOG['name'][:80]] + ['']
R += ['## Köp tai Offert muuttui (' + str(len(LOG['type'])) + ')', ''] + ['- ' + a + ' ' + str(b) + ': ' + c for a, b, c in LOG['type']] + ['']
R += ['## Paino muuttui (' + str(len(LOG['kg'])) + ')', ''] + ['- ' + a + ' ' + str(b) + ': ' + str(c) + ' -> ' + str(d) for a, b, c, d in LOG['kg'][:120]] + ['']
R += ['## Rahtiprofiili muuttui vanhasta kaupan rahtiluokasta (' + str(len(LOG['fr'])) + ')', '',
      'ombud = Liten, skrym = Stor, pall/plint = Pallgods, offert = tarjous. Lähde: sheet = Sheetin Fraktprofil, master = masterin sarake 72, F9 = painosta, quote = tarjoustuote.', '']
R += ['- ' + a + ' ' + str(b) + ': ' + c + ' -> ' + d + ' (' + e + ')' for a, b, c, d, e in LOG['fr'][:200]] + ['']
R += ['## Sheetin sarakkeet, jotka eivät näy protossa', '',
      'Täytettyjä soluja sarakkeittain. Syy: prototyypin sivuilla ei ole näille paikkaa tai ne ovat SB:n työkenttiä.', '']
WHY = {'Status': 'kaupan julkaisutila, protossa kaikki siirrettävät näytetään', 'Dokument': 'vain dokumenttityyppi, ei osoitetta; dokumenttilinkit tulevat masterista (catalog-product.js)',
       'Granskad (Ja)': 'SB:n tarkistusmerkintä', 'Kommentar för Genero': 'SB:n kommentti Generolle, ei asiakkaalle', 'Passar på': 'tarvikkeen yhteensopivuus: protossa SB_ACCESSORIES (support.js) käsin, Sheetin arvo ei vielä kytketty',
       'Bärförmåga kg': 'ei BEHÖVS NU -sarake muilla välilehdillä, tuotesivun tekninen data tulee masterista', 'Volym liter': 'tekninen data tulee masterista', 'Nominell storlek NS l/s': 'tekninen data tulee masterista',
       'Profiltyp': 'tekninen data tulee masterista', 'Längd m': 'tekninen data tulee masterista', 'Ytterdiameter mm': 'tekninen data tulee masterista', 'Måttbeställning möjlig': 'ei käytössä prototyypin sivuilla'}
R += ['- ' + h + ' (' + str(n) + '): ' + WHY.get(h, 'ei käytössä prototyypin sivuilla') for h, n in LOG['notfit'].most_common()] + ['']
R += ['## Ei Sheetissä, tulee masterista', '', '- Hinnat (ordinarie pris, reapris), artikelnumero, kategoriat, kuvaukset, kuvat, dokumenttilinkit, tekninen data (SENARE-sarakkeet).',
      '- Säljs per -arvo (Meter, Pall, Set) on catalog.js:ssä kenttänä su, mutta sivut näyttävät hinnan aina kappalehintana.', '']
open(os.path.join(_HERE, 'sheet', 'RAPORTTI.md'), 'w', encoding='utf-8').write('\n'.join(R) + '\n')
print('raportti tools/sheet/RAPORTTI.md;', dict(STAT))
