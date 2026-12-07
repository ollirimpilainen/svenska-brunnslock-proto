# PDF-tekstin purku: tuotedata-masterin PDF-linkit -> data/pdf-cache/txt/<slug>.txt + data/pdf-cache/manifest.json
# Käyttö: python3 tools/pdf_extract.py
# Lähteet: (1) data/pdf-cache/n??.pdf (ladattu 7.12.2026, index.json osoitteineen), pdftotext -layout;
#          (2) data/scripts/work/pdf_txt/*.txt (purettu 25.11.2026, osoitteet pdf_list.tsv) kun PDF:ää ei ole levyllä.
# PDF-tiedostot eivät kuulu proto-repoon (data/pdf-cache on projektin juuressa). Master luetaan vain.
import os, re, sys, json, subprocess, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from xlsx_read import load
ROOT = os.path.join(HERE, '../..')
CACHE = os.path.join(ROOT, 'data/pdf-cache')
WORK = os.path.join(ROOT, 'data/scripts/work')
TXT = os.path.join(CACHE, 'txt')
os.makedirs(TXT, exist_ok=True)

names, rows = load(os.path.join(ROOT, 'data/tuotedata-master.xlsx'), 2)
DOCCOL = {28: 'beskrivning', 30: 'kort beskrivning', 76: 'datablad', 78: 'ritning', 80: 'montering', 82: 'certifikat', 84: 'epd'}
uses = collections.defaultdict(list)  # url -> [(id, sku, name, col)]
for r in rows[1:]:
    for c in DOCCOL:
        v = r.get(c)
        if not v: continue
        for u in re.findall(r'https?://[^\s"\'<>|)]+\.pdf', str(v), flags=re.I):
            uses[u].append(dict(id=str(r.get(0)), sku=str(r.get(60) or ''), name=str(r.get(1) or ''), col=c, kind=DOCCOL[c]))

old = {}  # url -> txt-polku (25.11.)
for l in open(os.path.join(WORK, 'pdf_list.tsv')):
    n, u = l.rstrip('\n').split('\t')
    p = os.path.join(WORK, 'pdf_txt', n + '.txt')
    if os.path.exists(p): old[u.strip()] = (n, p)
broken = {u for u, _ in json.load(open(os.path.join(WORK, 'pdf_broken.json')))}
# HEAD 7.12.2026: 404 = rikki (405 = palvelin ei vastaa HEAD:iin, ei merkitä rikkinäiseksi)
HN = os.path.join(CACHE, 'head-notok.json')
broken |= {u for u, d in json.load(open(HN)).items() if d['status'] == '404'} if os.path.exists(HN) else set()
new = {}
ip = os.path.join(CACHE, 'index.json')
if os.path.exists(ip):
    for fn, u in json.load(open(ip)).items(): new[u] = os.path.join(ROOT, fn) if not os.path.isabs(fn) else fn

man = {}
for u, us in uses.items():
    slug = status = None
    if u in new and os.path.exists(new[u]):
        slug = 'n' + re.search(r'n(\d+)\.pdf', new[u]).group(1)
        t = subprocess.run(['pdftotext', '-layout', new[u], '-'], capture_output=True, text=True).stdout
        open(os.path.join(TXT, slug + '.txt'), 'w').write(t)
    elif u in old:
        slug = 'o' + old[u][0]
        t = open(old[u][1], errors='replace').read()
        open(os.path.join(TXT, slug + '.txt'), 'w').write(t)
    if slug:
        status = 'scanned' if len(t.strip()) < 50 else 'text'
    else:
        status = 'broken' if u in broken else 'not-fetched'
    man[u] = dict(slug=slug, status=status, chars=len(t.strip()) if slug else 0, products=us)
json.dump(man, open(os.path.join(CACHE, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
print(collections.Counter(m['status'] for m in man.values()), 'products with text:', len({p['id'] for m in man.values() if m['status'] == 'text' for p in m['products']}))
