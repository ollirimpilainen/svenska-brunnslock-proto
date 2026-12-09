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
# Sisältösivut (Sv404, SvArtikel-*, SvBetalning, SvForetag, SvFragor, SvGuider*, SvKontakt, SvKundservice, SvOmOss, SvReturer) elävät vain protossa (Olli 9.12.), joten niitä ei tuoda.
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
    '458f7e8e596661b15a38554dc800d875': None,  # sb-shop.js (canvas 1796407453)
    # Valmistajien luonnoskuvat (B55): alkuperäiset osoitteet. Ollin sääntö 4.12.: SB:n oma kuva voittaa (ks. own_img).
    '516ce9001d046548254df80c37d183d9': 'https://melbye.se/Milj%C3%B8bilde/29008/image-thumb__29008__lightbox/MB%20Ultima%20Connect%20kvadrat.0af43e45.jpg',
    'dfaad8d6767ed6561e6e45af3af0d1fe': 'https://www.hexatronic.com/hubfs/pim_images/NDL10900+.MAIN.png',
    'fea8fad8aaf25ad14435fad8dab0b369': 'https://lektar.com/media/catalog/product/4/8/4883160.jpg',
    # Canvaksen OWN-taulu (1796407836): SB:n omat kaupan kuvat assetteina, protossa alkuperäiset osoitteet
    '4a0d1ac477047162d553ab73c7999c4a': 'https://www.svenskabrunnslock.se/wp-content/uploads/Kabelbrunn-SVB-600x600x750.webp',
    '75a69f75a88f73d2367353e4c4aa432a': 'https://www.svenskabrunnslock.se/wp-content/uploads/Skarmavbild-2022-05-31-kl.-11.40.05.jpg',
    '0fe58488d6685cff31cd132bae133fe4': 'https://www.svenskabrunnslock.se/wp-content/uploads/b29f8fee24184adcdc23555945611fbacad7c575_product_full.png',
    '33fe6984bb2d8a355cde6eabc74fd4a4': 'https://www.svenskabrunnslock.se/wp-content/uploads/4886130.jpg',
    '8414dbb19be24f6fdc2f0bf3e8905142': 'https://www.svenskabrunnslock.se/wp-content/uploads/image001.png',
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
# Sisältösivut elävät vain protossa (Olli 9.12.: "joo ei tarvii noita sisältösivuja canvakselle").
# Canvaksen kopiot (proto f6d12d1, kuvat blobeina) ja niiden -mobil- ja -2-kehykset jäävät tuomatta.
CONTENT = re.compile(r'^Sv(404|Artikel-[A-Za-z0-9-]+|Betalning|Foretag|Fragor|Guider(-[A-Za-z0-9-]+)?|Kontakt|Kundservice|OmOss|Returer)(-mobil[A-Za-z0-9-]*|-2)?\.dc\.html$')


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
    # Kategoria-idt SB:n 7.12. rakenteen mukaan (canvaksen SvKategori-presetit 9.12.)
    WRAP = {'brunnslock': 'kat=brunnslock', 'latta': 'kat=brunnslock&sub=betongbrunnar', 'luckor': 'kat=luckor', 'plintar': 'kat=fundament&sub=betongplintar'}
    txt = re.sub(r'\bSvKategori-(brunnslock|latta|luckor|plintar)\.dc\.html', lambda m: 'SvSortiment.dc.html?' + WRAP[m.group(1)], txt)
    # Oppaiden tuotekortit (P({... "href": "SvProdukt.dc.html?id=N", "img", "ph", "src"})): canvaksella osalta puuttuu kuva
    # tai siinä on valmistajan luonnoskuva. Protossa tuotteen oma kuva (catalog.js SB_IMG) voittaa, ja merkintä poistuu.
    def own_img(m):
        u = sb_img().get(m.group(2))
        return m.group(1) + json.dumps(u) + ', "ph": "", "src": ""' if u else m.group(0)
    txt = re.sub(r'("href": "SvProdukt\.dc\.html\?id=(\d+)", "img": )"[^"]*", "ph": "[^"]*", "src": "[^"]*"', own_img, txt)
    return txt


_SB_IMG = None


def sb_img():
    global _SB_IMG
    if _SB_IMG is None:
        m = re.search(r'^window\.SB_IMG = (\{.*\});$', open(os.path.join(PROTO, 'catalog.js'), encoding='utf-8').read(), re.M)
        _SB_IMG = json.loads(m.group(1)) if m else {}
    return _SB_IMG


def main():
    report = {'merged': [], 'new': [], 'same': [], 'conflict': [], 'skipped': []}
    for name in sorted(os.listdir(SRC)):
        if not re.match(r'^Sv[A-Za-z0-9-]*\.dc\.html$', name):
            continue
        theirs = open(os.path.join(SRC, name), encoding='utf-8').read()
        if name in SKIP or CONTENT.match(name) or is_wrapper(theirs):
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
