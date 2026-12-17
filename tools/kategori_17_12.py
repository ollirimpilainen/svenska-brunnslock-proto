# Slutlig kategoristruktur 17.12.2026 (Innosearch, godkänd av John och Kenneth).
# Placerar varje siirrettävä tuote dokumentets alakategoriaan tuotenimen perusteella.
# Tuotteet, joita dokumentissa ei ole, sijoitetaan nykyisen proto-kategorian mukaan (FALLBACK) ja listataan raporttiin.
import json, os, re, unicodedata
HERE = os.path.dirname(__file__)
S = json.load(open(os.path.join(HERE, 'innosearch', 'slutlig-struktur-17-12.json'), encoding='utf-8'))

def norm(s):
    s = unicodedata.normalize('NFC', s or '').lower()
    s = s.replace('×', 'x').replace('“', '').replace('”', '').replace('"', '')
    s = re.sub(r'[\u2013\u2014]', '-', s)
    s = re.sub(r'\s*x\s*', 'x', s)
    s = re.sub(r'[^0-9a-zåäöø/+,.x-]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def slug(s):
    s = unicodedata.normalize('NFKD', (s or '').lower().replace('×', 'x').replace('ø', 'o'))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

# Dokumentin nimi -> lista (kat, sub). Sama nimi voi olla kahdessa paikassa (dokumentin oma kaksoislistaus).
BYNAME, BYSLUG = {}, {}
for c in S['cats']:
    for x in c['subs']:
        for p in x['p']:
            BYNAME.setdefault(norm(p), []).append((c['id'], x['id']))
            BYSLUG.setdefault(slug(p), []).append((c['id'], x['id']))
DUPES = {k: v for k, v in BYNAME.items() if len(v) > 1}

# Vanha proto-kategoria -> uusi, kun tuotetta ei löydy dokumentista nimellä
FALLBACK = {
    'brunnslock/betongbrunnar': 'brunnslock/latta-brunnslock', 'brunnslock/plastbrunnar': 'brunnslock/latta-brunnslock',
    'brunnslock/korbara-betackningar': 'brunnslock/betackningar-gjutjarn', 'brunnslock/tunga-betackningar': 'brunnslock/betackningar-gjutjarn',
    'brunnslock/kanalgaller': 'vatten-och-avlopp/brunnar', 'brunnslock/lock-och-sil-gjutjarn': 'brunnslock/lock-och-sil-gjutjarn',
    'betonglock/ej-korbara': 'brunnslock/betonglock', 'betonglock/korbara': 'brunnslock/betonglock', 'betonglock/med-lucka': 'brunnslock/betonglock',
    'betonglock/gardspump': 'brunnslock/betonglock-gardspump', 'betonglock/betongringar': 'brunnslock/brunnsringar', 'betonglock/forhojningsringar': 'brunnslock/forhojningsringar',
    'luckor/korbara': 'luckor/markluckor', 'luckor/markluckor': 'luckor/markluckor', 'luckor/kundanpassade': 'luckor/markluckor',
    'luckor/inspektionsluckor': 'luckor/inspektions-och-sakerhetsluckor', 'luckor/sakerhetsluckor': 'luckor/inspektions-och-sakerhetsluckor',
    'luckor/golvluckor': 'luckor/golvluckor', 'luckor/krypgrundsluckor': 'luckor/krypgrundsluckor', 'luckor/durkplatsluckor': 'luckor/durkplatsluckor',
    'kabelbrunnar/komposit': 'kabelbrunnar/kabelbrunnar', 'kabelbrunnar/betong': 'kabelbrunnar/kabelbrunnar', 'kabelbrunnar/lock': 'kabelbrunnar/lock',
    'kabelbrunnar/kabelskyddsror': 'kabelbrunnar/kabelskyddsror', 'kabelbrunnar/kabelrannor': 'kabelbrunnar/kabelrannor', 'kabelbrunnar/tillbehor': 'kabelbrunnar/tillbehor',
    'kabelbrunnar/jarnvag-stallverk': 'kabelbrunnar/jarnvagsmaterial',
    'fundament/betongplintar': 'fundament/betongplintar', 'fundament/markskruvar': 'fundament/markskruvar', 'fundament/stolpfundament': 'fundament/stolpfundament',
    'fundament/stolpar': 'fundament/stolpfundament', 'fundament/stolpskor-beslag': 'fundament/stolpskor-beslag',
    'vatten-och-avlopp/dagvattenbrunnar': 'vatten-och-avlopp/brunnar', 'vatten-och-avlopp/vattenmatarbrunnar': 'vatten-och-avlopp/brunnar',
    'vatten-och-avlopp/bevattningsbrunnar': 'vatten-och-avlopp/brunnar', 'vatten-och-avlopp/pumpar': 'vatten-och-avlopp/brunnar',
    'vatten-och-avlopp/pumphus': 'vatten-och-avlopp/pumphus', 'vatten-och-avlopp/fett-och-oljeavskiljare': 'vatten-och-avlopp/avskiljare-och-tankar',
    'vatten-och-avlopp/tankar': 'vatten-och-avlopp/avskiljare-och-tankar', 'vatten-och-avlopp/pe-ror': 'vatten-och-avlopp/tryckror',
    'vatten-och-avlopp/sjoledningsvikter': 'vatten-och-avlopp/tryckror',
    'mark-och-anlaggning/stodmurar': 'stodmurar-och-markforstarkning/stodmurar', 'mark-och-anlaggning/geotextil': 'stodmurar-och-markforstarkning/geotextil',
    'mark-och-anlaggning/plastspont': 'stodmurar-och-markforstarkning/geotextil', 'mark-och-anlaggning/markgaller-tradskydd': 'stodmurar-och-markforstarkning/geotextil',
    'mark-och-anlaggning/grodevakuering': 'stodmurar-och-markforstarkning/grodevakuering', 'mark-och-anlaggning/': 'stodmurar-och-markforstarkning/',
    'brunnstillbehor/teleskopror': 'brunnstillbehor/teleskopror', 'brunnstillbehor/tatning-ventiler': 'brunnstillbehor/tatning-ventiler',
    'brunnstillbehor/lockoppnare': 'brunnstillbehor/lockoppnare', 'brunnstillbehor/fallskydd': 'brunnstillbehor/fallskydd',
    'brunnstillbehor/trumogon': 'brunnstillbehor/trumogon', 'brunnstillbehor/stegjarn': 'brunnstillbehor/stegar-och-stegjarn',
    'brunnstillbehor/glasfiberstegar': 'brunnstillbehor/stegar-och-stegjarn',
}

# Tuotteet, joiden protonimi poikkeaa kaupan nimestä ja varapaikka olisi väärä: dokumentin paikka id:llä
OVERRIDE = {
    '5470': ('brunnslock', 'betackningar-gjutjarn'),   # Lätt brunnslock 780 körbart Composite 12,5 ton
    '6744': ('brunnslock', 'betackningar-gjutjarn'),   # Lätt brunnslock 790 körbart Composite D400 (40 ton)
    '1239': ('brunnslock', 'betackningar-gjutjarn'),   # Lätt körbart brunnslock 1000 composite
    '1421': ('brunnslock', 'betackningar-gjutjarn'),   # 400/315 Rund Sil EVO D400
    '1420': ('brunnslock', 'betackningar-gjutjarn'),   # 400/315 Rund Tät EVO D400
    '4732': ('brunnslock', 'betackningar-gjutjarn'),   # Teleskopisk rektangulär spolbrunn 200 (12,5 ton)
}

def place(item, orig_names=()):
    """(kat, sub, tapa) uudessa rakenteessa. orig_names: tuotteen muut nimet (kaupan alkuperäinen nimi), u: vanha URL."""
    old = item['cat'] + '/' + (item.get('sub') or '')
    if item['id'] in OVERRIDE: return OVERRIDE[item['id']] + ('id (nimi poikkeaa kaupasta)',)
    for nm in (item.get('n'),) + tuple(orig_names):
        hit = BYNAME.get(norm(nm))
        if hit: return hit[0] + ('nimi',) if len(hit) == 1 else _pick(hit, old) + ('nimi, kaksi paikkaa dokumentissa',)
    seg = (item.get('u') or '').rstrip('/').split('/')[-1]
    hit = BYSLUG.get(seg)
    if hit: return hit[0] + ('vanha url',) if len(hit) == 1 else _pick(hit, old) + ('vanha url, kaksi paikkaa',)
    t = FALLBACK.get(old)
    if not t: return None, None, 'ei paikkaa'
    k, s = t.split('/')
    return k, s, 'varapaikka ' + old

def _pick(hits, old):
    # Kaksoislistaus: valitaan se, joka vastaa vanhaa proto-kategoriaa, muuten ensimmäinen
    fb = FALLBACK.get(old)
    for h in hits:
        if fb and '/'.join(h) == fb: return h
    return hits[0]
