# Mardamin ja RSK-tietokannan tuotekorttien (MIA-betäckningar) jäsennys skriptillä: data/pdf-cache/txt/<slug>.txt -> data/pdf-cache/out/cards.json
# Sama muoto kuin agenttien tulokset (data/pdf-cache/SPEC.md). Kortti koskee yhtä tuotetta; RSK-numero tulee kortista (masterin RSK-sarake 70 on näillä tyhjä).
import os, re, json, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from xlsx_read import load
ROOT = os.path.join(HERE, '../..')
CACHE = os.path.join(ROOT, 'data/pdf-cache')
man = json.load(open(os.path.join(CACHE, 'manifest.json')))
names, rows = load(os.path.join(ROOT, 'data/tuotedata-master.xlsx'), 2)
RSK = {str(r.get(0)): str(r.get(70) or '') for r in rows[1:]}
MAT = [('segjärn', 'segjärn'), ('segjarn', 'segjärn')]

def clean(s): return re.sub(r'\s+', ' ', s).strip()
def dash(s): return s.replace('\u2013', '-').replace('\u2014', '-')
def rowval(txt, label):
    m = re.search(r'^\s*' + label + r':?\s{2,}(.+?)\s*$', txt, re.M)
    return clean(m.group(1)) if m else None

def parse_rsk_card(t):
    """MIA-kortti: rivit 'Etikett   arvo' ja FÖRPACKNING-taulukko."""
    a = []
    def add(k, v, ev, u=None, label=None):
        if v is None or v in ('-', 'n/a', 'Nej', ''): return
        d = dict(k=k, v=v, c='high', ev=ev[:110])
        if u: d['u'] = u
        if label: d['label'] = label
        a.append(d)
    mat = rowval(t, 'Material')
    if mat:
        mm = mat.lower()
        parts = [x.strip() for x in mm.replace('iso 1083/js/500-7', '').split(',') if x.strip()]
        txt = ', '.join(dict.fromkeys(parts)) if parts else None
        if txt: txt = txt.replace('pp', 'PP').replace('pur', 'PUR').replace('segjärn', 'segjärn')
        add('material', txt, 'Material ' + mat)
        if 'iso 1083' in mm: add('x', 'ISO 1083/JS/500-7', 'Material ' + mat, label='Gjutjärnskvalitet')
    std = rowval(t, 'Standard')
    if std and std.lower() not in ('n/a', '-'): add('standard', re.sub(r'^EN-?\s?124$', 'EN 124', std), 'Standard ' + std)
    pk = rowval(t, 'Packning')
    if pk and pk.lower() != 'nej': add('x', pk[0].upper() + pk[1:], 'Packning ' + pk, label='Packning')
    lk = rowval(t, 'Låsning')
    if lk and lk.lower() != 'nej': add('x', lk[0].upper() + lk[1:], 'Låsning ' + lk, label='Låsning')
    ym = rowval(t, 'Yttermått lock')
    if ym: add('x', re.sub(r'ø\s*', 'Ø', ym).replace(' mm', ''), 'Yttermått lock ' + ym, u='mm', label='Yttermått lock')
    bo = rowval(t, 'Bottenutlopp')
    if bo: add('x', re.sub(r'ø\s*', 'Ø', bo).replace(' mm', ''), 'Bottenutlopp ' + bo, u='mm', label='Bottenutlopp')
    ga = rowval(t, 'Genomströmningsarea')
    if ga and re.match(r'\d', ga): add('x', ga.replace(' cm2', '').replace(' cm²', ''), 'Genomströmningsarea ' + ga, u='cm²', label='Genomströmningsarea')
    jm = rowval(t, 'Justeringsmån')
    if jm:
        m = re.match(r'Hmin=(\d+)\s*mm,\s*Hmax=(\d+)\s*mm', jm)
        if m: add('justeringsman', m.group(1) + '-' + m.group(2), 'Justeringsmån ' + jm, u='mm')
    # FÖRPACKNING: rivi 'RSK-NUMMER Belastningsklass Vikt/st Förpackning' ja sen jälkeen arvorivi
    m = re.search(r'RSK-NUMMER\s+Belastningsklass\s+Vikt/st\s+F.rpackning\s*\n\s*(\d+)\s+(\S+)\s+([\d.,]+)\s*kg\s+(\d+)\s*st/pall', t)
    rsk = None
    if m:
        rsk = m.group(1)
        if m.group(2).lower() not in ('n/a', '-'): add('belastningsklass', m.group(2), 'Belastningsklass ' + m.group(2))
        add('vikt_kg', m.group(3), 'Vikt/st ' + m.group(3) + ' kg', u='kg')
        add('antal_per_pall', m.group(4), m.group(4) + ' st/pall')
    return a, rsk

def parse_mardam_card(t):
    """Mardamin vanha kortti: 'RSK: n  Antal/pall: n st / Material: .. Vikt/st: n kg / Standard .. Belastningsklass: .. / Genomströmningsarea: n cm2'."""
    a = []
    def add(k, v, ev, u=None, label=None, c='high'):
        d = dict(k=k, v=v, c=c, ev=ev[:110])
        if u: d['u'] = u
        if label: d['label'] = label
        a.append(d)
    m = re.search(r'RSK:\s+(\d+)\s+Antal/pall:\s+(\d+)\s*st', t)
    rsk = m.group(1) if m else None
    if m: add('antal_per_pall', m.group(2), 'Antal/pall: ' + m.group(2) + ' st')
    m = re.search(r'Material:\s+(.+?)\s{2,}Vikt/st:\s+([\d.,]+)\s*kg', t)
    if m:
        add('vikt_kg', m.group(2), 'Vikt/st: ' + m.group(2) + ' kg', u='kg')
        mat = clean(m.group(1))
        if 'ISO 1083' in mat: add('material', 'segjärn', 'Material: ' + mat); add('x', 'ISO 1083/JS/500-7', 'Material: ' + mat, label='Gjutjärnskvalitet')
    m = re.search(r'Standard\s+(EN-?\s?\d+)', t)
    if m: add('standard', re.sub(r'EN-?\s?(\d+)', r'EN \1', m.group(1)), 'Standard ' + m.group(1))
    m = re.search(r'Belastningsklass:\s*([A-F]\d+)', t)
    if m: add('belastningsklass', m.group(1), 'Belastningsklass: ' + m.group(1))
    m = re.search(r'Genomströmningsarea:\s+(\d+)\s*cm2', t)
    if m: add('x', m.group(1), 'Genomströmningsarea: ' + m.group(1) + ' cm2', u='cm²', label='Genomströmningsarea')
    # Ø-mitat piirroksesta ('H=170 mm' kuvauksessa): vain kuvauksen H, ei piirroksen irtonumeroita
    m = re.search(r'H=(\d+)\s*mm', t)
    if m: add('hojd_mm', m.group(1), 'Beskrivning: H=' + m.group(1) + ' mm', u='mm', c='medium')
    # Telescopic: Hmin/Hmax kuvauksessa
    m = re.search(r'Justeringsm.n:\s*Hmin=(\d+)\s*mm,\s*Hmax=(\d+)\s*mm', t)
    if m: add('justeringsman', m.group(1) + '-' + m.group(2), 'Justeringsmån: Hmin=' + m.group(1) + ' mm, Hmax=' + m.group(2) + ' mm', u='mm')
    m = re.search(r'Teleskopfunktion\s+(\d+)\s*mm', t)
    if m: add('x', m.group(1), 'Teleskopfunktion ' + m.group(1) + ' mm', u='mm', label='Teleskopfunktion')
    return a, rsk

CARDS = {'n%02d' % i for i in range(1, 27)} | {'n33', 'n34', 'o023', 'o024'}
out = []; log = []
for u, v in man.items():
    s = v['slug']
    if s not in CARDS or v['status'] != 'text': continue
    t = dash(open(os.path.join(CACHE, 'txt', s + '.txt')).read())
    mardam = bool(re.search(r'RSK:\s+\d+\s+Antal/pall', t))
    attrs, rsk = (parse_mardam_card if mardam else parse_rsk_card)(t)
    ids = sorted({p['id'] for p in v['products']})
    note = 'Mardamin tuotekortti' if mardam else 'RSK-tietokannan tuotekortti (MIA)'
    if rsk: attrs.append(dict(k='rsk', v=rsk, c='high', ev='RSK-nummer ' + rsk))
    if not attrs: log.append((s, 'ei dataa', rsk, ids))
    out.append(dict(slug=s, doc='datablad', note=note + (', RSK ' + rsk if rsk else ''), rsk=rsk, shared=[], products=[dict(id=i, attrs=attrs) for i in ids]))
json.dump(out, open(os.path.join(CACHE, 'out/cards.json'), 'w'), ensure_ascii=False, indent=1)
print(len(out), 'korttia,', sum(1 for o in out if o['products'][0]['attrs']), 'sisältää dataa')
for l in log: print(l)
