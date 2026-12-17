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

# ---------- Kategoriarakenne: Innosearchin tuotetyyppirakenne (Emelie Sandberg Brandin 4.12.2026, Olli 7.12.2026) ----------
# Lähde: Emelien Sheet, välilehdet "Ny struktur" ja "Meny & sidfot" (vain luku), tallennettu tools/innosearch/*.json.
# Pääkategorian id = uuden URLin ensimmäinen osa, alakategorian id = toinen osa (esim. /brunnslock/betongbrunnar/ -> kat=brunnslock&sub=betongbrunnar).
# Tuotteen ensisijainen kategoria päätellään nykyisen kaupan kategorioista (masterin sarake 14) Emelien "Ersätter nuvarande kategori(er)" -sarakkeen avulla.
INNO = _os.path.join(_os.path.dirname(__file__), 'innosearch')
NY = json.load(open(_os.path.join(INNO, 'ny-struktur.json'), encoding='utf-8'))['values']
MENY = json.load(open(_os.path.join(INNO, 'meny-sidfot.json'), encoding='utf-8'))['values']
CATS = []      # [{id, sv, m (valikon lyhyt nimi), n (Emelien tuotemäärä), subs: [{id, sv, n, sec}]}]
REPL = {}      # nykyisen kaupan kategoriapolku (slug) -> (kat, sub tai '')
for row in NY[1:]:
    main, subn, url, n, kw, filt, repl = (list(row) + [''] * 7)[:7]
    seg = url.strip('/').split('/')
    if main:
        CATS.append(dict(id=seg[0], sv=main, m=main, n=int(n or 0), subs=[]))
        tgt = (seg[0], '')
    else:
        CATS[-1]['subs'].append(dict(id=seg[1], sv=subn, n=int(n or 0), sec='Sekundär' in filt))
        tgt = (seg[0], seg[1])
    for path in re.findall(r'/produkt-kategori/([a-z0-9/-]+)', repl): REPL[path.strip('/')] = tgt
CATD = {c['id']: c for c in CATS}
POPULAR = []   # sidfot: Populära kategorier [(nimi, kat, sub)]
for row in MENY[1:]:
    zone, _o, label, url = (list(row) + [''] * 4)[:4]
    seg = url.strip('/').split('/')
    if zone == 'Huvudmeny' and seg[0] in CATD: CATD[seg[0]]['m'] = label
    if zone.startswith('Sidfot') and 'Populära' in zone and seg[0] in CATD: POPULAR.append((label, seg[0], seg[1] if len(seg) > 1 else ''))
# Kaupan kategoriat, joita Emelien taulukossa ei ole (Olli 7.12.: sijoitettu lähimpään tuotetyyppiin, raportissa)
REPL.setdefault('redskap-och-tillbehor', ('mark-och-anlaggning', ''))
REPL.setdefault('redskap-och-tillbehor/balkdragare', ('mark-och-anlaggning', ''))
# SB:n päätökset (John 7.12.): tools/sb_kategoribeslut.py, luetaan Emelien viennin jälkeen
import sys as _sys; _sys.path.insert(0, _os.path.dirname(__file__)); import sb_kategoribeslut as SB
for _c in CATS:
    _c['subs'] = [x for x in _c['subs'] if _c['id'] + '/' + x['id'] not in SB.REMOVE_SUBS]
    for x in _c['subs']: x['sv'] = SB.sub_name(x['sv'])
POPULAR = [(SB.sub_name(l) if sb else l, k, sb) for l, k, sb in POPULAR]
for _k, _t in list(REPL.items()):
    if '/'.join(_t) in SB.REMOVE_SUBS: REPL[_k] = (_t[0], '')
# Kategorian nimi -> slug-polku (nykyisen kaupan Store API, data/scripts/work/raw/cats*.json)
import html as _h
_RAW = _os.path.join(_os.path.dirname(__file__), '../../data/scripts/work/raw/')
_WC = {}
for _f in ('cats.json', 'cats2.json'):
    for x in json.load(open(_RAW + _f, encoding='utf-8-sig')): _WC[x['id']] = x
def _wcpath(x):
    p = []
    while x: p.insert(0, x); x = _WC.get(x['parent'])
    return p
NAME2SLUG = {' > '.join(_h.unescape(y['name']).strip() for y in _wcpath(x)): '/'.join(y['slug'] for y in _wcpath(x)) for x in _WC.values()}
# Kun tuote on monessa kategoriassa: tarkin kauppakategoria (alakategoria) voittaa, sitten tämä järjestys.
PRIO = ['brunnslock/tunga-betackningar', 'kabelbrunnar/komposit', 'kabelbrunnar/betong', 'brunnstillbehor/lockoppnare', 'brunnstillbehor/tatning-ventiler',
        'betonglock/med-lucka', 'betonglock/betongringar', 'betonglock/forhojningsringar', 'brunnslock/betongbrunnar', 'brunnslock/korbara-betackningar', 'brunnslock/plastbrunnar',
        'luckor/sakerhetsluckor', 'luckor/kundanpassade', 'luckor/krypgrundsluckor', 'luckor/inspektionsluckor', 'luckor/golvluckor', 'luckor/durkplatsluckor', 'luckor/korbara', 'luckor/markluckor',
        'kabelbrunnar/kabelrannor', 'kabelbrunnar/kabelskyddsror']
NAME_RULE = [(r'(?i)kräldjur', ('mark-och-anlaggning', 'grodevakuering'))]
# Jos tuote on vain pääkategoriatasolla (esim. kaupan Luckor > Aluminiumluckor), alakategoria tästä
FALLBACK = {'luckor': 'markluckor', 'kabelbrunnar': 'tillbehor', 'brunnslock': 'korbara-betackningar', 'betonglock': 'ej-korbara', 'vatten-och-avlopp': 'pumpar',
            'fundament': 'stolpfundament', 'mark-och-anlaggning': 'geotextil', 'brunnstillbehor': 'tatning-ventiler'}
SECONDARY = {c['id'] + '/' + s['id'] for c in CATS for s in c['subs'] if s['sec']}
CLOG = {'fallback': [], 'unmapped': Counter(), 'multi': Counter(), 'name': [], 'sb': []}
def cat_of(name, allc):
    """(kat, sub, toissijaiset) tuotteen nykyisistä kauppakategorioista."""
    cands, sec = [], []
    for c in [x.strip() for x in (allc or '').split(' | ') if x.strip()]:
        slug = NAME2SLUG.get(c)
        t = REPL.get(slug) if slug else None
        if not t: CLOG['unmapped'][c] += 1; continue
        if '/'.join(t) in SECONDARY: sec.append('/'.join(t)); continue
        spec = 0 if not t[1] else (2 if '/' in slug else 1)
        cands.append((spec, t))
    for pat, t in NAME_RULE:
        if re.search(pat, name or ''): CLOG['name'].append((name, '/'.join(t))); return t[0], t[1], sec
    if not cands: return None, None, sec
    rank = lambda t: PRIO.index('/'.join(t)) if '/'.join(t) in PRIO else len(PRIO)
    spec, t = sorted(cands, key=lambda x: (-x[0], rank(x[1])))[0]
    if len({x[1] for x in cands if x[1][1]}) > 1: CLOG['multi'][' + '.join(sorted({'/'.join(x[1]) for x in cands if x[1][1]})) + ' -> ' + '/'.join(t)] += 1
    if not t[1]:
        CLOG['fallback'].append((name, t[0] + '/' + FALLBACK[t[0]])); t = (t[0], FALLBACK[t[0]])
    return t[0], t[1], [x for x in sec if x.split('/')[0] == t[0]]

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
    name = g(r, 1)
    cat, sub, sec = cat_of(name, g(r, 14))
    _pid = str(g(r, 0))
    if _pid in SB.PRODUCT:
        cat, sub = SB.PRODUCT[_pid][:2]; sec = [x for x in sec if x.split('/')[0] == cat]; CLOG['sb'].append((name, cat + '/' + sub, SB.PRODUCT[_pid][2]))
    if sub == 'grodevakuering' and _pid not in SB.GROD_ONLY: CLOG['sb'].append((name, 'EI Grod (SB 7.12.)', 'tarkista'))
    sec = [x for x in sec if x != 'mark-och-anlaggning/grodevakuering' or _pid in SB.GROD_ONLY]
    if not cat: CLOG['unmapped']['(ei kategoriaa) ' + str(g(r, 0)) + ' ' + str(name)] += 1; continue
    mat = multi(g(r, 92))
    quote = g(r, 62) == 'Quote'
    price = num(g(r, 10)) or num(g(r, 9))
    if not price: quote = True
    kg = num(g(r, 94)) or (num(g(r, 16)) or None)
    it = dict(id=g(r, 0), n=name, sku=g(r, 60) or g(r, 6), cat=cat, sub=sub, sec=sec,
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
# Sivuilla näytettävät nimet: ajatusviivat on poistettu jo Sheetin viennissä (tools/innosearch). fi = sv, koska proto on vain ruotsiksi (Fi-sivut poistettu 4.12.).
# ---------- Slutlig kategoristruktur 17.12.2026 (Innosearch, John och Kenneth godkände): korvaa yllä olevan 7.12.-rakenteen ----------
# tools/kategori_17_12.py sijoittaa tuotteet dokumentin listojen mukaan; ei toissijaisia paikkoja (jokainen tuote yhdessä paikassa).
import kategori_17_12 as K17
PLACE17 = {}
for it in items:
    k, s, how = K17.place(it)
    if it.get('sub') in ('betongbrunnar', 'plastbrunnar'): it['well'] = 'plast' if it['sub'] == 'plastbrunnar' else 'betong'  # brunnstyp-filter (dokumentet 17.12.)
    PLACE17[it['id']] = (it['cat'] + '/' + (it.get('sub') or ''), k + '/' + s, how)
    it['cat'], it['sub'] = k, s
    it.pop('sec', None)
CATS = [dict(id=c['id'], sv=c['sv'], m=c['m'], n=sum(len(x['p']) for x in c['subs']), subs=[dict(id=x['id'], sv=x['sv'], n=len(x['p']), sec=False) for x in c['subs'] if x['id']]) for c in K17.S['cats']]
CATD = {c['id']: c for c in CATS}
POPULAR = [('Lätta brunnslock', 'brunnslock', 'latta-brunnslock'), ('Betonglock', 'brunnslock', 'betonglock'), ('Betäckningar i gjutjärn', 'brunnslock', 'betackningar-gjutjarn'),
           ('Markluckor', 'luckor', 'markluckor'), ('Kabelbrunnar', 'kabelbrunnar', 'kabelbrunnar'), ('Betongplintar', 'fundament', 'betongplintar')]
cats = [dict(id=c['id'], sv=c['sv'], fi=c['sv'], m=c['m'], subs=[dict(id=x['id'], sv=x['sv'], fi=x['sv']) for x in c['subs']]) for c in CATS]
popular = [dict(sv=l, kat=k, sub=sb) for l, k, sb in POPULAR]
branscher = K17.S['branscher']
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

# ---------- PDF-data (tools/pdf-data.json, python3 tools/pdf_merge.py) ----------
# Vanhan kaupan PDF:ien (datablad, ritning, montering, toimittajan kortit) tekninen data HTML-tekstinä tuotesivun Teknisk data -taulukkoon.
# Säännöt: Sheetin ja masterin arvo voittaa, PDF täyttää vain tyhjän kentän. Ristiriidat eivät mene sivulle, vaan tools/pdf-RAPORTTI.md:hen.
# Matala varmuus (low) ei mene sivulle. Rikkinäisiä PDF-linkkejä (404) ei näytetä Dokument-osiossa.
_PDFP = _os.path.join(_os.path.dirname(__file__), 'pdf-data.json')
PDF = json.load(open(_PDFP, encoding='utf-8')) if _os.path.exists(_PDFP) else {}
PDFP, PDFSRC, PDFBROKEN = PDF.get('products', {}), PDF.get('sources', {}), {b['url'] for b in PDF.get('broken', [])}
# PDF-avain -> masterin sarakkeet (täytetty kenttä estää PDF:n täyttämästä) ja Sheetin otsikko
KEYCOLS = {'material': [92], 'standard': [96], 'belastningsklass': [88], 'vikt_kg': [94], 'antal_per_pall': [74], 'rsk': [70], 'justeringsman': [141], 'brandklass': [139],
           'farg': [191], 'volym_l': [193], 'hojd_mm': [149, 161, 179], 'langd_mm': [187, 199], 'diameter_mm': [185], 'invandigt_matt': [145], 'utvandigt_matt': [129, 175, 109],
           'fri_oppning': [125, 171], 'tryckklass': [189]}
KEYSHEET = {'material': 'Material', 'belastningsklass': 'Belastningsklass', 'vikt_kg': 'Vikt kg/st', 'antal_per_pall': 'Antal per pall', 'hojd_mm': 'Höjd mm', 'volym_l': 'Volym liter'}
XCOLS = {'Genomströmningsarea': [181]}
MAT_SV = {'Concrete': 'betong', 'Cast iron': 'gjutjärn', 'Galvanised steel': 'varmförzinkat stål', 'Plastic': 'plast', 'Composite': 'komposit', 'Glass fibre': 'glasfiber',
          'Stainless steel': 'rostfritt stål', 'Aluminium': 'aluminium', 'Steel': 'stål'}
DOC_SV = {'datablad': 'datablad', 'ritning': 'ritning', 'montering': 'monteringsanvisning', 'katalog': 'katalog', 'certifikat': 'certifikat'}
def _nums(v): return [float(x.replace(',', '.')) for x in re.findall(r'\d+(?:[.,]\d+)?', str(v))]
def _matcat(v):
    v = str(v).lower(); c = set()
    if 'järn' in v or 'iron' in v: c.add('iron')
    if re.search(r'stål|steel|\bs\d{3}', v): c.add('steel')
    if 'betong' in v or 'concrete' in v: c.add('concrete')
    if re.search(r'plast|\bp[ep]\b|pvc|pur|hdpe|polyeten|polymer', v): c.add('plastic')
    if re.search(r'komposit|composite|grp|glasfiber|frp', v): c.add('composite')
    if 'alumin' in v: c.add('alu')
    return c or {v.strip()}
def _agree(k, a, b):
    """Samaa mieltä? a = PDF-arvo, b = masterin tai Sheetin arvo."""
    if k == 'material': return bool(_matcat(a) & _matcat(b))
    if k == 'belastningsklass':
        x, y = set(re.findall(r'[A-F]\d+', str(a).upper())), set(re.findall(r'[A-F]\d+', str(b).upper()))
        return not x or not y or x <= y or y <= x
    if k == 'standard':
        x, y = set(re.findall(r'\d{3,}', str(a))), set(re.findall(r'\d{3,}', str(b)))
        return (x & y) if x and y else re.sub(r'\W', '', str(a).lower()) == re.sub(r'\W', '', str(b).lower())
    if k == 'rsk': return re.sub(r'\D', '', str(a)) in re.sub(r'\D', '', str(b)) or re.sub(r'\D', '', str(b)) in re.sub(r'\D', '', str(a))
    na_, nb_ = _nums(a), _nums(b)
    if k == 'tryckklass' and len(na_) >= 2 and nb_: return any(min(na_) <= x <= max(na_) for x in nb_)
    if k == 'langd_mm' and nb_ and nb_[0] < 100: nb_ = [nb_[0] * 1000]  # masterin Längd on metreinä
    if k in ('vikt_kg', 'antal_per_pall', 'volym_l', 'hojd_mm', 'langd_mm', 'diameter_mm') and na_ and nb_:
        return abs(na_[0] - nb_[0]) <= max(0.02 * abs(nb_[0]), 0.5 if k == 'vikt_kg' else 0)
    if na_ and nb_ and k in ('invandigt_matt', 'utvandigt_matt', 'fri_oppning', 'justeringsman'):
        return set(nb_) <= set(na_) or set(na_) <= set(nb_) or sorted(na_) == sorted(nb_)
    return re.sub(r'[\s,.]', '', str(a).lower()) == re.sub(r'[\s,.]', '', str(b).lower())
def _show(a):
    v, u = str(a['v']), a.get('u') or ''
    if u == 'kg' or a['k'] == 'vikt_kg': v = v.replace('.', ',')
    if u and not re.search(r'[A-Za-zåäö]{2,}', v) and not v.endswith(u): v += ' ' + u
    return v[0].upper() + v[1:] if v and v[0].isalpha() and a['k'] in ('material', 'farg', 'ytbehandling') else v
PDFLOG = dict(conflicts=[], low=[], shown=Counter(), withdata=set(), broken=[], nodata=[], filled=Counter())
def pdf_rows(r, pid, name):
    """PDF:n arvot, jotka täyttävät tyhjän kentän. Palauttaa [[otsikko, arvo, lähde]]."""
    rows_out, order = [], list(LABEL_PDF)
    attrs = sorted((PDFP.get(pid) or {}).get('attrs', []), key=lambda a: (order.index(a['k']) if a['k'] in order else 99, a.get('label', '')))
    for a in attrs:
        k = a['k']; label = a.get('label') if k == 'x' else LABEL_PDF[k]
        src = PDFSRC.get(a['src'], {})
        if a.get('c') == 'low': PDFLOG['low'].append((pid, name, label, _show(a), a['src'])); continue
        cols = XCOLS.get(label, []) if k == 'x' else KEYCOLS.get(k, [])
        mval, mver = None, False
        for c in cols:
            if g(r, c) is not None:
                v = g(r, c) if c not in PAIRS or g(r, PAIRS[c]) is None else g(r, c) + ' ' + g(r, PAIRS[c])
                if k == 'material': v = MAT_SV.get(v, v)
                mval = v + (' m' if k == 'langd_mm' and re.fullmatch(r'[\d.,]+', str(v)) and float(str(v).replace(',', '.')) < 100 else ''); mver = 'NEEDS HUMAN CHECK' not in str(r.get(c + 1) or ''); break
        sh = SHEET.get(pid, {}).get(KEYSHEET.get(k, '#'), '') if k != 'x' else ''
        sv = None if _blank(sh) or _na(sh) else str(sh).strip()
        if k == 'x': pass
        show = False
        if mver: other = ('master', mval); conflict = not _agree(k, a['v'], mval)
        elif sv is not None: other = ('Sheet', sv); conflict = not _agree(k, a['v'], sv); show = not conflict
        elif mval is not None: other = ('master (NEEDS HUMAN CHECK)', mval); conflict = not _agree(k, a['v'], mval); show = not conflict
        else: other = None; conflict = False; show = True
        if conflict:
            PDFLOG['conflicts'].append(dict(id=pid, name=name, label=label, pdf=_show(a), other=other, src=a['src'], url=src.get('url', ''), c=a.get('c')))
            continue
        if not show: continue
        rows_out.append([label, _show(a), DOC_SV.get(src.get('doc'), 'dokument')])
        PDFLOG['shown'][k if k != 'x' else label] += 1
        if other is None: PDFLOG['filled'][k if k != 'x' else label] += 1
    if rows_out: PDFLOG['withdata'].add(pid)
    return rows_out
from pdf_merge_labels import LABEL as LABEL_PDF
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
    docs = [[k, u.strip()] for k, c in (('datablad', 76), ('ritning', 78), ('montering', 80), ('certifikat', 82), ('epd', 84)) if g(r, c) for u in str(g(r, c)).split(' | ') if u.strip().startswith('http') and u.strip() not in PDFBROKEN]
    for k, c in (('datablad', 76), ('ritning', 78), ('montering', 80)):
        for u in (str(g(r, c)).split(' | ') if g(r, c) else []):
            if u.strip() in PDFBROKEN: PDFLOG['broken'].append((pid, g(r, 1), k, u.strip()))
    xrows = pdf_rows(r, pid, g(r, 1))
    imgs = [i.get('src') for i in st.get('images', []) if i.get('src')][:6]
    prod[pid] = {k: v for k, v in dict(s=paras(st.get('short_description')), d=paras(st.get('description')), img=imgs, doc=docs, t=tech, x=xrows).items() if v}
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

# ---------- PDF-datan raportti (tools/pdf-RAPORTTI.md) ----------
_dp = {i['id']: i for i in items}
_pdfprod = {pid for pid in PDFP if pid in prod}
_linked = {pid for pid in prod if any(d[0] in ('datablad', 'ritning', 'montering') for d in prod[pid].get('doc', []))}
_nm = lambda pid: (_dp.get(pid) or {}).get('n') or next((g(r, 1) for r in P if g(r, 0) == pid), '')
Rr = ['# PDF-data tuotesivuilla (generoitu: python3 tools/build-catalog.py, lähde tools/pdf-data.json)', '',
      'Vanhan kaupan PDF:ien tekninen data Teknisk data -taulukossa. Sheetin ja masterin arvo voittaa, PDF täyttää vain tyhjän kentän. Masteriin ja Sheetiin ei ole kirjoitettu.', '',
      '## Kattavuus', '',
      '- siirrettäviä tuotteita: %d' % len(P),
      '- PDF-osoitteita masterissa: %d (luettu tekstinä %d, rikki %d, skannattu kuva %d, ei haettu %d)' % tuple(PDF.get('coverage', {}).get(k, 0) for k in ('pdf_urls', 'text', 'broken', 'scanned', 'notfetched')),
      '- masterin tuotteita, joilla on PDF-linkki missä tahansa sarakkeessa (28, 30, 76, 78, 80): %d, joista luettavaa tekstiä %d' % (PDF.get('coverage', {}).get('products_with_pdf_link', 0), PDF.get('coverage', {}).get('products_with_readable_text', 0)),
      '- tuotteita, joilla on PDF-linkki (datablad, ritning tai montering): %d' % len(_linked),
      '- tuotteita, joille PDF antoi sivulla näkyvää dataa: %d' % len(PDFLOG['withdata']),
      '- tuotteita, joilla on PDF mutta ei näkyvää PDF-dataa: %d' % len(_linked - PDFLOG['withdata']),
      '- sivulle tulleita rivejä: %d, joista tyhjän kentän täyttöjä %d (loput täydentävät Sheetin tai tarkistamattoman masterin arvoa tai ovat lisärivejä)' % (sum(PDFLOG['shown'].values()), sum(PDFLOG['filled'].values())), '',
      '| Kenttä | Rivejä sivulla | Tyhjän kentän täyttöjä |', '|---|---:|---:|']
for k, n in PDFLOG['shown'].most_common(): Rr.append('| %s | %d | %d |' % (LABEL_PDF.get(k, k), n, PDFLOG['filled'].get(k, 0)))
Rr += ['', '## Ristiriidat (PDF vs master tai Sheet): päätös Ollille', '',
       'Ei korjattu eikä näytetä sivulla. "master (NEEDS HUMAN CHECK)" = masterin arvo on tekoälyn lukema ja tarkistamatta.', '',
       '| ID | Tuote | Kenttä | PDF | Muu lähde | PDF-lähde |', '|---|---|---|---|---|---|']
for c in PDFLOG['conflicts']: Rr.append('| %s | %s | %s | %s | %s: %s | %s |' % (c['id'], c['name'], c['label'], c['pdf'], c['other'][0], c['other'][1], c['url']))
if not PDFLOG['conflicts']: Rr.append('| | ei ristiriitoja | | | | |')
pc = PDF.get('pdf_conflicts', [])
Rr += ['', '## Ristiriidat PDF:ien välillä (korkeimman varmuuden arvo valittu)', '']
Rr += ['- %s %s: %s' % (c['id'], c['label'] or c['k'], '; '.join('%s (%s, %s)' % tuple(v) for v in c['values'])) for c in pc] or ['- ei yhtään']
_bk = PDF.get('broken', [])
Rr += ['', '## Rikkinäiset PDF-linkit (404), ei näytetä sivulla (%d osoitetta, %d tuotetta)' % (len(_bk), len({p['id'] for b in _bk for p in b['products']})), '',
       'Linkit ovat masterin kuvauksissa (sarakkeet 28 ja 30), joista sivulle tulee vain teksti ilman linkkejä; Dokument-osio ei näytä niitä. Master ei ole muuttunut. Osalle tuotteista on toimiva vaihtoehto (rskdatabasen.se, sarake 76).', '']
Rr += ['- %s: %s' % (b['url'], '; '.join('%s %s (%s)' % (p['id'], p['name'], p['kind']) for p in b['products'])) for b in _bk]
Rr += ['', '## Ei luettavissa (skannattu kuva, ei tekstikerrosta)', ''] + ['- ' + u for u in PDF.get('scanned', [])]
Rr += ['', '## Matalan varmuuden arvot, ei sivulla (%d)' % len(PDFLOG['low']), ''] + ['- %s %s: %s %s (%s)' % (a[0], a[1], a[2], a[3], a[4]) for a in PDFLOG['low']]
open(os.path.join(_HERE, 'pdf-RAPORTTI.md'), 'w', encoding='utf-8').write('\n'.join(Rr) + '\n')
print('PDF-data:', len(PDFLOG['withdata']), 'tuotetta sai dataa,', len(PDFLOG['conflicts']), 'ristiriitaa,', len(_bk), 'rikkinäistä osoitetta')
out = 'window.SB_CATALOG = ' + json.dumps(dict(cats=cats, popular=popular, branscher=branscher, fams=fam_out, items=items), ensure_ascii=False, separators=(',', ':')) + ';\n'
# Tuotekorttien kuva (canvaksen sb-shop: window.SB_IMG, tuote-id -> kuva): protossa kaupan ensimmäinen tuotekuva
out += 'window.SB_IMG = ' + json.dumps({i['id']: prod[i['id']]['img'][0] for i in items if prod.get(i['id'], {}).get('img')}, ensure_ascii=False, separators=(',', ':')) + ';\n'
out += 'window.SB_IMG_DRAFT = ' + json.dumps(DRAFT, ensure_ascii=False, separators=(',', ':')) + ';\n'
hdr = '// Yleisen kategoriasivun data: data/tuotedata-master.xlsx (Products) ja sen päällä Google Sheet SB granskning (tools/sheet/, haettu ' + ', '.join(sorted(set(m['fetched'] or '' for m in SHEET_META.values()))) + ').\n// Siirrettävät: masterin sarake 216 (Yes tai Check), Sheetin Flytta eller inte -päätös voittaa.\n// Generoitu: python3 tools/build-catalog.py. Älä muokkaa käsin.\n'
open(__import__('os').path.join(__import__('os').path.dirname(__file__), '../catalog.js'), 'w').write(hdr + out)
print(len(items), 'items', len(fam_out), 'families', round(len(out)/1024), 'kB')
# raportti
cnt = Counter((i['cat'], i.get('sub', '')) for i in items)
for c in CATS:
    print(c['sv'], {x['id']: cnt[(c['id'], x['id'])] for x in c['subs']})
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

# ---------- Kategoriarakenne: vertailu Emelien lukuihin (tools/innosearch/RAPORTTI.md) ----------
secn = Counter(x for i in items for x in i.get('sec', []))
K = ['# Kategoriarakenne protossa vs Innosearchin Ny struktur (generoitu: python3 tools/build-catalog.py)', '',
     'Proto: ensisijainen kategoria per siirrettävä tuote (' + str(len(items)) + ' tuotetta). Emelie: "Antal produkter (primär)", ' + str(sum(c['n'] for c in CATS)) + ' tuotetta.', '',
     '| Kategoria | Proto | Emelie | Ero |', '|---|---:|---:|---:|']
for c in CATS:
    pn = sum(1 for i in items if i['cat'] == c['id'])
    K.append('| **%s** | %d | %d | %+d |' % (c['sv'], pn, c['n'], pn - c['n']))
    for x in c['subs']:
        sn = cnt[(c['id'], x['id'])]
        K.append('| %s%s | %s | %d | %+d |' % (x['sv'], ' (toissijainen)' if x['sec'] else '', str(sn) + (' + ' + str(secn[c['id'] + '/' + x['id']]) + ' toissijaisena' if x['sec'] else ''), x['n'], sn - x['n']))
K += ['', '## Monen kategorian tuotteet: valittu ensisijainen', '', 'Kaupan tarkin alakategoria voittaa, sitten PRIO-järjestys (build-catalog.py).', '']
K += ['- %d kpl: %s' % (v, k) for k, v in CLOG['multi'].most_common()]
K += ['', '## SB:n päätökset (tools/sb_kategoribeslut.py, John 7.12.)', ''] + ['- %s -> %s (%s)' % x for x in CLOG['sb']]
K += ['', '## Epävarmat luukut (Ollille)', ''] + ['- %s: %s' % x for x in SB.LUCKOR_OSAKRA.items()]
K += ['', '## Nimisääntö', ''] + ['- %s -> %s' % x for x in CLOG['name']]
K += ['', '## Vain pääkategoriassa kaupassa, alakategoria FALLBACK-taulusta', ''] + ['- %s -> %s' % x for x in CLOG['fallback']]
K += ['', '## Kaupan kategoriat, joille ei löytynyt paikkaa', ''] + (['- %s (%d)' % (k, v) for k, v in CLOG['unmapped'].items()] or ['- ei yhtään'])
K = ['# Kategoriarakenne protossa: slutlig struktur 17.12.2026 (generoitu: python3 tools/build-catalog.py)', '',
     'Lähde: tools/innosearch/slutlig-struktur-17-12.json (Innosearchin dokumentti 17.12., John ja Kenneth hyväksyivät). Proto: ' + str(len(items)) + ' siirrettävää tuotetta, dokumentti: ' + str(sum(c['n'] for c in CATS)) + ' tuoteriviä.', '',
     '| Kategoria | Proto | Dokumentti | Ero |', '|---|---:|---:|---:|']
for c in CATS:
    pn = sum(1 for i in items if i['cat'] == c['id'])
    K.append('| **%s** | %d | %d | %+d |' % (c['sv'], pn, c['n'], pn - c['n']))
    for x in c['subs']:
        sn = cnt[(c['id'], x['id'])]
        K.append('| %s | %d | %d | %+d |' % (x['sv'], sn, x['n'], sn - x['n']))
_how = Counter(v[2].split(' ')[0] for v in PLACE17.values())
K += ['', '## Miten tuote sijoitettiin', '', '- ' + ', '.join('%s: %d' % kv for kv in _how.most_common()), '',
      '## Dokumentti listaa nämä kahdessa paikassa (protossa yksi paikka)', ''] + ['- %s: %s' % (k, ', '.join('/'.join(t) for t in v)) for k, v in K17.DUPES.items()]
K += ['', '## Varapaikka: protonimeä ei löytynyt dokumentista, paikka vanhan protokategorian mukaan', '']
K += ['- %s %s: %s -> %s' % (i['id'], i['n'], PLACE17[i['id']][0], PLACE17[i['id']][1]) for i in items if PLACE17[i['id']][2].startswith('vara')]
_names = {K17.norm(i['n']) for i in items}
K += ['', '## Dokumentin nimet, joita ei löytynyt protosta nimellä (voivat olla protossa toisella nimellä tai ei siirrettäviä)', '']
K += ['- %s/%s: %s' % (c['id'], x['id'], p) for c in K17.S['cats'] for x in c['subs'] for p in x['p'] if K17.norm(p) not in _names]
open(os.path.join(_HERE, 'innosearch', 'RAPORTTI.md'), 'w', encoding='utf-8').write('\n'.join(K) + '\n')

# ---------- Headerin kategoriavalikko (SvHeader.dc.html): generoitu lohko merkkien välissä ----------
# Määrä = tuoteperheet (fam tai yksittäinen tuote) kuten kategoriasivun listassa, toissijainen kategoria mukana.
# SvHeader laskee määrät ajossa uudelleen window.SB_CATALOGista, jos sivu lataa catalog.js:n; tämä lohko on varalla.
HP = os.path.join(_HERE, '../SvHeader.dc.html')
hs = open(HP, encoding='utf-8').read()
A, B = '    // <sb-cats> generoitu: python3 tools/build-catalog.py (tools/innosearch). Älä muokkaa käsin.\n', '    // </sb-cats>\n'
def _js(v): return json.dumps(v, ensure_ascii=False)
def _fams(xs): return len(set(i.get('fam') or 'p' + str(i['id']) for i in xs))
def _in(i, k, sub=''): return (i['cat'] == k and (not sub or i.get('sub', '') == sub)) or any((x == k + '/' + sub) if sub else x.split('/')[0] == k for x in i.get('sec', []))
lines = ['    const CATS = [']
for n, c in enumerate(cats):
    subs = [[x['id'], x['sv'], _fams([i for i in items if _in(i, c['id'], x['id'])])] for x in c['subs']]
    subs = [x for x in subs if x[2]]
    lines.append('      { id: %s, nav: %s, title: %s, n: %d, subs: %s }%s' % (_js(c['id']), _js(c['m']), _js(c['sv']), _fams([i for i in items if _in(i, c['id'])]), _js(subs), ',' if n < len(cats) - 1 else ''))
lines.append('    ];')
# Branscher (Innosearch 17.12.): oma valikko Sortimentin viereen, 5 toimialasivua (SvBransch.dc.html?b=id); linkit kategorioihin
def _lab(ref):
    k, sb = (ref.split('/') + [''])[:2]
    c = CATD[k]
    return c['sv'] if not sb else [x['sv'] for x in c['subs'] if x['id'] == sb][0]
def _href(ref):
    k, sb = (ref.split('/') + [''])[:2]
    return 'SvSortiment.dc.html?kat=' + k + ('&sub=' + sb if sb else '')
lines.append('    const BR = ' + _js([dict(id=b['id'], nav=b['sv'], links=[[_href(r), _lab(r)] for r in b['links']]) for b in branscher]) + ';')
blk = A + '\n'.join(lines) + '\n' + B
assert A in hs and B in hs, 'SvHeader: generoidun lohkon merkit puuttuvat'
hs = hs[:hs.index(A)] + blk + hs[hs.index(B) + len(B):]
open(HP, 'w', encoding='utf-8').write(hs)
print('kategoriat: tools/innosearch/RAPORTTI.md, SvHeader.dc.html kategoriavalikko')
