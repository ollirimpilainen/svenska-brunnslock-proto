# Tuo canvaksen (Svenska Brunnslock prototyp) sivut protoon.
#
# Käyttö: python3 tools/sync_from_canvas.py <canvaksen project-kansio> [--base <kansio>] [--dry]
#
# Canvas ja proto muuttuvat molemmat, joten sivuja ei kopioida sokeasti. Jokainen sivu yhdistetään
# kolmisuuntaisesti (git merge-file): base = canvaksen tila edellisessä synkassa (tools/canvas-base,
# päivittyy jokaisen onnistuneen synkan jälkeen), ours = proto nyt, theirs = canvas nyt. Canvaksen muutokset tulevat protoon, proton omat muutokset (esim. D24-kassa) säilyvät.
# Ristiriidat jätetään merkeiksi tiedostoon ja listataan; ne ratkaistaan käsin ennen committia.
#
# Canvaksen omat osoitteet muutetaan proton osoitteiksi: /_blob/... -> paikallinen tiedosto tai kaupan kuva.
# sb-shop.js-rivi poistetaan, koska proton support.js sisältää kaupan logiikan ja canvas-apufunktiot.
# Pelkät canvas-kääreet (dc-import esiasetuksella, esim. SvKategori-latta, SvSok-mobil) jätetään pois.
# Sähköpostisivu SvEpost tulee build-epost.js:stä (proto-emails), joten sitä ei tuoda.
# Proto on vain ruotsiksi (Olli 4.12.): Fi*-artboardit jäävät canvakselle eikä niitä tuoda.
import json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PROTO = os.path.dirname(HERE)
args = sys.argv[1:]
if not args:
    sys.exit(__doc__ or 'Anna canvaksen project-kansio')
SRC = args[0]
BASE = os.path.join(HERE, 'canvas-base')
if '--base' in args:
    BASE = args[args.index('--base') + 1]
DRY = '--dry' in args

# Canvaksen assetit: tiedostot ja kuvat (claude-canvas/LUEMINUT.md, kuvat-assetit.json)
ASSET = {
    'c0d6d013e75ba4a67e7b4818d7641e67': None,  # sb-shop.js: support.js hoitaa
    '99d9543d72c497dbb66d07887b8940c5': None,  # sb-shop.js (4.12. lataus)
    'fa8f6c0563b474312e88d7d251544d83': None,  # sb-shop.js (4.12. ilta, canvas 1796390533)
    'b3eb4a36753c0e71b9c642ac42f2c20f': None,  # sb-shop.js (canvas 1796391659, SvProdukt v116)
    '391790ace09e29cba5831521bc176af7': './catalog.js',
    '2a4abe34545c0fe195000864da438f89': './catalog-product.js',
    '8a8b4c3f2bfd83fde4bac416055d7645': './catalog-product.js',
    '816bfe8b91c6d992996a056d0108c284': './category-texts.js',
    '3bdda651c7d56307a86f775ab5e64505': './mobile.css',
    '84a36a8cdc44394eba6d41958ed6d14b': 'img/ring-matt-sv.svg',
    'e43e04a998d517567fdbb2bd03534f9a': 'img/mattskiss-ring.jpg',
}
kuvat = os.path.join(PROTO, '../canvas-paivitys-2026-11-30/claude-canvas/kuvat-assetit.json')
if os.path.exists(kuvat):
    for url, blob in json.load(open(kuvat, encoding='utf-8')).items():
        ASSET.setdefault(blob.rsplit('/', 1)[-1], url)

SKIP = {'SvEpost.dc.html'}


def is_wrapper(txt):
    body = re.sub(r'(?s)<script type="text/x-dc".*?</script>|<head>.*?</head>|<helmet>.*?</helmet>', '', txt)
    return len(txt) < 2500 and '<dc-import' in body and len(re.sub(r'<[^>]+>|\s', '', body)) < 40


unknown = set()


def localize(txt):
    # sb-shop.js-rivi pois, muut blob-osoitteet paikallisiksi
    def tag(m):
        b = m.group(1)
        if b in ASSET and ASSET[b] is None:
            return ''
        return m.group(0)
    txt = re.sub(r'<script src="/_blob/([0-9a-f]{32})"></script>\n?', tag, txt)

    def sub(m):
        b = m.group(1)
        if b in ASSET and ASSET[b]:
            return ASSET[b]
        unknown.add(b)
        return m.group(0)
    txt = re.sub(r'/_blob/([0-9a-f]{32})', sub, txt)
    # Linkit canvaksen kääreartboardeihin (esiasetettu kategoria) protossa kyselyllä
    WRAP = {'brunnslock': 'kat=lock', 'latta': 'kat=lock&sub=latta', 'luckor': 'kat=lock&sub=luckor', 'plintar': 'kat=bygg&sub=plintar'}
    txt = re.sub(r'\bSvKategori-(brunnslock|latta|luckor|plintar)\.dc\.html', lambda m: 'SvSortiment.dc.html?' + WRAP[m.group(1)], txt)
    return txt


def main():
    report = {'merged': [], 'new': [], 'same': [], 'conflict': [], 'skipped': []}
    for name in sorted(os.listdir(SRC)):
        if not re.match(r'^Sv[A-Za-z0-9-]*\.dc\.html$', name):
            continue
        theirs = open(os.path.join(SRC, name), encoding='utf-8').read()
        if name in SKIP or is_wrapper(theirs):
            report['skipped'].append(name)
            continue
        dst = os.path.join(PROTO, name)
        base_p = os.path.join(BASE, name)
        if not os.path.exists(dst):
            out, kind = localize(theirs), 'new'
        elif not os.path.exists(base_p):
            # ei yhteistä pohjaa: canvas voittaa
            out, kind = localize(theirs), 'merged'
        else:
            ours = open(dst, encoding='utf-8').read()
            with tempfile.TemporaryDirectory() as td:
                paths = []
                # base ja canvas paikallisiksi ennen yhdistämistä, jotta canvaksen omat rivit (sb-shop, blobit) eivät riitele
                for lbl, t in (('proto', ours), ('base', localize(open(base_p, encoding='utf-8').read())), ('canvas', localize(theirs))):
                    p = os.path.join(td, lbl)
                    open(p, 'w', encoding='utf-8').write(t)
                    paths.append(p)
                r = subprocess.run(['git', 'merge-file', '-p', '-L', 'proto', '-L', 'base 30.11.', '-L', 'canvas'] + paths,
                                   capture_output=True, text=True)
                out = r.stdout
                # Ristiriita pelkästä canvaksen kehyksen korkeudesta ($preview): canvas voittaa
                out = re.sub(r'<<<<<<< proto\n(<script type="text/x-dc"[^\n]*"\$preview"[^\n]*)\n=======\n(<script type="text/x-dc"[^\n]*"\$preview"[^\n]*)\n>>>>>>> canvas\n',
                             lambda m: m.group(2) + '\n', out)
                kind = 'conflict' if '<<<<<<< proto' in out else ('same' if out == ours else 'merged')
                if r.returncode < 0:
                    sys.exit('merge-file epäonnistui: ' + name)
        report[kind].append(name)
        if not DRY and kind != 'same':
            open(dst, 'w', encoding='utf-8').write(out)
        if not DRY and kind != 'conflict':
            # seuraavan synkan pohja = tämä canvaksen versio
            os.makedirs(BASE, exist_ok=True)
            open(os.path.join(BASE, name), 'w', encoding='utf-8').write(theirs)
    for k, v in report.items():
        print(k, len(v), ' '.join(v))
    if unknown:
        print('Tuntemattomat blob-osoitteet (lisää ASSET-tauluun):', ' '.join(sorted(unknown)))
    if report['conflict']:
        print('Ratkaise ristiriitamerkit (<<<<<<< proto) käsin ennen committia.')


main()
