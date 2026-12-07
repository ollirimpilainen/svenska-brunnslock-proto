# Kategoriatekstien reseptit: mistä nykyisen kaupan kategorioista (polku /produkt-kategori/<polku>) kunkin uuden kategorian teksti kootaan.
# parts: (polku, segmentit 'all' tai [indeksit], ryhmäotsikko). Segmentti 0 = teksti ennen ensimmäistä otsikkoa, 1.. = otsikko ja sen kappaleet.
# Toissijaisista lähteistä otetaan vain tuotekohtaiset osat; toistuvat SEO-osiot (Fördelar, Våra produkter, Användning och installation) jätetään pois.
# faq: kategoriat, joiden FAQPage-kysymykset siirretään. also: muut 301-lähteet, joilla ei ole omaa tekstiä.
# draft: Genero-luonnoksen kappaleet (vain SB:n tuotedatasta ja lähikategorioiden teksteistä), merkitään d: true.
INTRO_WORDS = 40

# Kirjoitusvirheet ja rikkinäinen rivitys vanhoissa teksteissä
FIXES = [
    ('ättmonterade L-stöd', 'Lättmonterade L-stöd'),
    ('Finns i 2st. 0lika storlekar', 'Finns i 2 st. olika storlekar'),
    ('flygplaster', 'flygplatser'),
    ('belastningklass', 'belastningsklass'),
    ('Belastningklass', 'Belastningsklass'),
    ('krälddjurs', 'kräldjurs'),
    ('Inspektions lucka', 'Inspektionslucka'),
    ('Krypgrunds lucka', 'Krypgrundslucka'),
    ('Finns i 2st. olika modeller', 'Finns i 2 st. olika modeller'),
    ('bensinstationer el-ställverk', 'bensinstationer, el-ställverk'),
    ('Bredd invändigt : 200 mm', 'Bredd invändigt: 200 mm'),
    ('Europastandard En124', 'europastandard EN 124'),
    ('Den smidig och lätt', 'Den är smidig och lätt'),
    ('kabelschackt', 'kabelschakt'),
    ('monterings behov', 'monteringsbehov'),
    ('belastnings klasser från A-15 till F-900', 'belastningsklasser från A15 till F900'),
    ('märskyltarna', 'märkskyltarna'),
    ('Livsmedels godkända', 'Livsmedelsgodkända'),
    ('Avloppssytem', 'Avloppssystem'),
    ('Betong fundament', 'Betongfundament'),
    ('Detta betong fundament', 'Detta betongfundament'),
    ('Komposit material.', 'Kompositmaterial.'),
    ('Galvaniserat Stål', 'Galvaniserat stål'),
    ('Rostfritt Stål', 'Rostfritt stål'),
    ('Enkelt & billigt montage.', 'Enkelt och billigt montage.'),
    ('UV- beständigt', 'UV-beständigt'),
    ('glasfiber tankar', 'glasfibertankar'),
]
# Pelkät linkkitekstit ja otsikon toistot pois
DROP = {'Se alla kabelbrunnar', 'Se våra betongplintar här', 'Inspektionsluckor', 'Betonglock med ingjuten luftningsventil'}

def P(x):
    return {'t': 'p', 'x': x}
def H3(x):
    return {'t': 'h3', 'x': x}
def UL(*items):
    return {'t': 'ul', 'items': list(items)}

RECIPES = {
    # Avaimet: Innosearchin (Emelie Sandberg Brandin) tuotetyyppirakenne 7.12.2026, tools/innosearch/ny-struktur.json.
    # Vanha avain suluissa, kun teksti siirtyi 1:1 vanhasta IA v2 -kategoriasta.

    # ---------------- Brunnslock & betäckningar ----------------
    'brunnslock': {'parts': [('brunnslock', 'all'), ('betackningar', [0], 'Betäckningar i gjutjärn och segjärn')], 'faq': ['brunnslock'],
                   'check': 'Vanha Brunnslock-teksti (vanha lock) ja gjutjärn-intro yhdistetty. Uusi pääkategoria kattaa myös körbara ja tunga betäckningar.'},
    'brunnslock/betongbrunnar': {'parts': [('brunnslock/latta-brunnslock-for-betongbrunnar', 'all')], 'faq': ['latta-brunnslock-for-betongbrunnar'],
                                 'check': '(lock/latta) Väitteet "certifierade enligt EN 124" ja mallikoot tarkistettava uutta valikoimaa vastaan.'},
    'brunnslock/plastbrunnar': {'parts': [], 'faq': ['latta-lock-for-plastbrunnar'], 'draft': 'plastbrunn',
                                'check': '(lock/plastbrunn) Luonnos tuotekuvauksista. Viimeinen kappale päivitetty: gjutjärnsbetäckningar plastbrunneille ovat nyt samassa kategoriassa.'},
    'brunnslock/plast-och-komposit': {'parts': [('brunnslock-plast', 'all')], 'check': '(lock/plast) Teksti sellaisenaan. Kategorian tuotteet ovat toissijaisia (pääkategoria muualla).'},
    'brunnslock/korbara-betackningar': {'parts': [('betackningar', [1]), ('betackningar/betackningar-for-betongbrunnar', [1]), ('betackningar/betackningar-for-plastbrunnar', [1])],
                                        'also': ['betackningar/betackningar-for-ventilbrunnar', 'betackningar/spygatter-betackningar'],
                                        'check': 'Vanhan trafik/gjutjarn-tekstin osat ilman teleskooppi- ja kanalgaller-osioita, jotka ovat nyt omissa kategorioissaan.'},
    'brunnslock/tunga-betackningar': {'parts': [('betackningar/flygplatser-hamnar', 'all')], 'check': '(trafik/flyg) Teksti sellaisenaan.'},
    'brunnslock/kanalgaller': {'parts': [('betackningar/kanalgaller', 'all')], 'check': 'Teksti sellaisenaan (oli osa trafik/gjutjarn-tekstiä).'},
    'brunnslock/lock-och-sil-gjutjarn': {'parts': [('lock-och-sil-i-gjutjarn/lock-och-sil-till-latta-betackningar', 'all'), ('lock-och-sil-i-gjutjarn/sil-till-spygatter', [0, 1], 'Sil-lock till spygatter')],
                                         'also': ['lock-och-sil-i-gjutjarn'], 'check': '(lock/gjutjarn) Kaksi tekstiä yhdistetty.'},

    # ---------------- Betonglock & brunnsringar ----------------
    'betonglock': {'parts': [('betonglock', 'all')], 'check': 'Vanha Betonglock-teksti. Alakategoriat (gårdspump, ingjuten lucka) ovat nyt omilla sivuillaan.'},
    'betonglock/ej-korbara': {'parts': [], 'draft': 'ej-korbara', 'also': ['betonglock/ej-korbara-betonglock', 'betonglock/ej-korbara-betonglock-med-manhal', 'betonglock/betonglock-med-luftningsventil'],
                              'check': 'UUSI luonnos tuotenimistä (dimensiot, manhål, luftningsventil).'},
    'betonglock/korbara': {'parts': [], 'draft': 'korbara-betonglock', 'also': ['betonglock/korbara-betonglock', 'betonglock/korbara-betonglock-med-manhal'],
                           'check': 'UUSI luonnos tuotenimistä ja luokasta D400.'},
    'betonglock/med-lucka': {'parts': [('luckor/betonglock-med-ingjuten-lucka', 'all')], 'also': ['betonglock/betonglock-med-lucka'], 'check': 'Lyhyt vanha teksti sellaisenaan.'},
    'betonglock/gardspump': {'parts': [('betonglock/betonglock-till-gardspump', 'all')], 'draft': 'gardspump', 'check': 'Lyhyt vanha teksti + luonnoslause malleista.'},
    'betonglock/betongringar': {'parts': [], 'draft': 'betongringar', 'faq': ['betongring-med-latt-brunnslock'],
                                'check': 'UUSI luonnos tuotenimistä. FAQ siirretty vanhalta lock/latta-sivulta.'},
    'betonglock/forhojningsringar': {'parts': [('betonglock/forhojningsringar-och-passdelar', 'all'), ('brunnslock/forhojningsringar-i-betong', 'all')], 'faq': ['forhojningsringar-i-betong'], 'draft': 'forhojningshals',
                                     'check': '(ent/forhojning) Kaksi lyhyttä tekstiä ja FAQ yhdistetty + luonnoslause förhöjningshalsista (siirretty tänne, John 7.12.).'},

    # ---------------- Luckor ----------------
    'luckor': {'parts': [], 'draft': 'luckor', 'also': ['luckor', 'luckor/rostfria-luckor', 'luckor/aluminiumluckor', 'luckor/varmforzinkade-stal-luckor', 'luckor/kompositluckor'],
               'check': 'UUSI luonnos alakategorioista ja luokista.'},
    'luckor/korbara': {'parts': [('luckor/korbara-luckor', 'all')], 'check': 'Teksti sellaisenaan (oli osa lock/luckor-tekstiä).'},
    'luckor/markluckor': {'parts': [('luckor/plana-luckor', 'all'), ('luckor/overfalsad-lucka', [0, 1], 'Överfalsade luckor')], 'check': 'Kaksi tekstiä yhdistetty (olivat osa lock/luckor-tekstiä).'},
    'luckor/inspektionsluckor': {'parts': [], 'draft': 'inspektionsluckor', 'also': ['luckor/inspektionsluckor'], 'check': 'UUSI luonnos tuotenimistä (koot, brandklass, lås).'},
    'luckor/golvluckor': {'parts': [('luckor/golvlucka-aluminium', 'all')], 'draft': 'golvluckor', 'also': ['luckor/golvlucka-varmforzinkad'], 'check': 'Lyhyt vanha teksti + luonnoskappale malleista.'},
    'luckor/krypgrundsluckor': {'parts': [('luckor/krypgrundslucka', 'all')], 'check': 'Teksti sellaisenaan (oli osa lock/golv-tekstiä).'},
    'luckor/sakerhetsluckor': {'parts': [('luckor/sakerhetslucka', 'all'), ('luckor/evakueringslucka', [0, 1, 2], 'Evakueringsluckor')],
                               'check': '(lock/sakerhet) "Tillverkas enligt ISO 9001 och ISO 14001" ja "A15 upp till ..." tarkistettava.'},
    'luckor/durkplatsluckor': {'parts': [('luckor/durkplatsluckor', 'all')], 'check': 'Teksti sellaisenaan (oli osa lock/luckor-tekstiä).'},
    'luckor/kundanpassade': {'parts': [('luckor/kundanpassade-luckor', 'all')], 'check': '(lock/kund) "De senaste 10 åren" ajantasaisuus.'},

    # ---------------- Kabelbrunnar & kabelskydd ----------------
    'kabelbrunnar': {'parts': [('kabelbrunnar-2', 'all')], 'faq': ['kabelbrunn'], 'check': 'Vanha Kabelbrunnar-teksti (oli osa el/kabelbrunn-tekstiä).'},
    'kabelbrunnar/komposit': {'parts': [('kabelbrunnar-2/kabelbrunn-i-komposit', 'all'), ('kabelbrunnar-2/oxpro', 'all'), ('kabelbrunnar-2/kabelbrunn-nexus', 'all', 'Kabelbrunn NEXUS'),
                                        ('kabelbrunnar-2/opto-slingbrunn', 'all', 'Optobrunn och slingbrunn')],
                              'check': 'UC, OXPRO, NEXUS ja opto yhdistetty. Skarvlåda siirretty betoniin (John 7.12.).'},
    'kabelbrunnar/betong': {'parts': [('kabelbrunnar-2/kabelbrunn-i-betong', 'all'), ('material-kabelbrunnar/kabelbrunn', [0, 1], 'Kabelbrunnsring i betong'),
                                      ('kabelbrunnar-2/kabelbrunn-skarvlada-3-lock', 'all', 'Skarvlåda')], 'draft': 'skarv',
                            'check': 'Kolme vanhaa tekstiä + skarvlåda-luonnos (Skarvlåda siirretty tänne, John 7.12.). RISTIRIITA: vanha teksti Ø110 tai 160 mm, tuotekuvaus Ø120 mm.'},
    'kabelbrunnar/lock': {'parts': [('material-kabelbrunnar/brunnslock-i-durkplat', 'all'), ('material-kabelbrunnar/aluminiumlock-forstarkt', [1, 2]),
                                    ('material-kabelbrunnar/tralock-tunnelbana-kanalisation', [0, 1], 'Trälock för tunnelbana och kanalisation')],
                          'faq': ['brunnslock-i-durkplat', 'aluminiumlock-forstarkt', 'tralock-tunnelbana-kanalisation'], 'check': '(jvg/lock) + trälock. Kolme tekstiä ja FAQ:t yhdistetty.'},
    'kabelbrunnar/kabelskyddsror': {'parts': [('kabelskyddsror/delbara-kabelskyddsror', 'all', 'Delbara kabelskyddsrör'), ('kabelskyddsror/opi-distanshallare', 'all', 'OPI distanshållare'),
                                              ('kabelskyddsror/flerfackskanaler', 'all', 'Flerfackskanaler')], 'draft': 'skyddsror',
                                    'also': ['kabelskyddsror', 'kabelskyddsror/slata-kabelskyddsror-srn-och-srs'], 'check': '(el/skyddsror) + flerfackskanaler (el/flerfack).'},
    'kabelbrunnar/kabelrannor': {'parts': [('kabelrannor', 'all'), ('kabelskyddsror/broranna-kabelranna', 'all', 'Broränna och kabelränna'), ('material-kabelbrunnar/broranna-jarnvag', [0, 1], 'Broränna för järnväg')],
                                 'faq': ['broranna-jarnvag'], 'check': '(el/rannor) Kuormat 57,5 kN ja 70 kN tarkistettava.'},
    'kabelbrunnar/tillbehor': {'parts': [('material-kabelbrunnar/u-och-l-profiler', 'all'), ('material-kabelbrunnar/pendelskena', [1, 2]),
                                         ('material-kabelbrunnar/markskylt-for-kabelbrunn', [1, 2]), ('material-kabelbrunnar/skavskydd-gummiduk', [1, 2])],
                               'faq': ['u-och-l-profiler', 'pendelskena', 'markskylt-for-kabelbrunn', 'skavskydd-gummiduk'],
                               'intro': 'U- och L-profiler, pendelskenor, märkskyltar och skavskydd för kabelbrunnar och kabelskåp.', 'intro_draft': True,
                               'check': 'Neljä vanhaa tekstiä ja FAQ:t (jvg/profiler ja osa jvg/ovrigt); intro on Genero-luonnos.'},
    'kabelbrunnar/jarnvag-stallverk': {'parts': [('material-kabelbrunnar', 'all'), ('material-kabelbrunnar/plattform-for-kabelskap', [0, 1], 'Plattform för kabelskåp'),
                                                 ('material-kabelbrunnar/bryggstolpe-kontaktledningstolpe', 'all', 'Bryggstolpe och kontaktledningsstolpe')],
                                       'faq': ['plattform-for-kabelskap'], 'draft': 'planering-h',
                                       'also': ['material-kabelbrunnar/planeringslada-for-makadam-jarnvag'],
                                       'check': '(jvg) Pääteksti mainitsee KTL-fundamentit, jotka ovat nyt kategoriassa Fundament & plintar. Planeringslåda-luonnos (jvg/planering) lisätty.'},

    # ---------------- Fundament & plintar ----------------
    'fundament': {'parts': [], 'draft': 'fundament-main', 'check': 'UUSI luonnos (pohjana vanha bygg-luonnos ja fundament-tekstit).'},
    'fundament/betongplintar': {'parts': [('betongplintar', 'all'), ('betongplintar/betongplint-ap-maxbelastning-900kg', 'all', 'Betongplint AP'), ('betongplintar/betongplint-tp-barighet-1600kg', 'all', 'Betongplint TP'),
                                          ('betongplintar/betongplint-kp-barighet-7000kg', 'all', 'Betongplint KP'), ('betongplintar/betongplint-kp-maxbelastning-10000kg', 'all', 'Betongplint KP+')],
                                'check': '(bygg/plintar) RISTIRIITA: yleisteksti KP "upp till 5000 kg", KP-teksti 7000 kg.'},
    'fundament/markskruvar': {'parts': [], 'draft': 'markskruv', 'also': ['markskruvar'], 'check': '(bygg/markskruv) Luonnos tuotekuvauksista.'},
    'fundament/stolpfundament': {'parts': [('fundament-for-60mm-stolpe-hojd-700', 'all'), ('betongplintar/stolpfundament-pp', 'all', 'Stolpfundament PP')], 'faq': ['betong-fundament'], 'draft': 'fundament',
                                 'also': ['material-kabelbrunnar/betongfundament-med-stolpror-60-mm'], 'check': '(jvg/fundament) + Stolpfundament PP.'},
    'fundament/stolpskor-beslag': {'parts': [('betongplintar/stolpskor-m20-och-beslag-till-betongplintar', 'all')], 'check': 'Teksti sellaisenaan (oli osa bygg/stolp-tekstiä).'},
    'fundament/stolpar': {'parts': [], 'draft': 'stolpar', 'also': ['stolpar-for-bullerskarmar', 'material-kabelbrunnar/stolpror-60mm-galvaniserad-l3000-mm'],
                          'check': '(trafik/stolpar) Luonnos; viittaus "under Bygg" korjattu, stolprör-kappale lisätty.'},

    # ---------------- Vatten & avlopp ----------------
    'vatten-och-avlopp': {'parts': [], 'draft': 'vatten', 'also': ['brunnar-vatten-och-avlopp'], 'check': 'UUSI luonnos (pohjana vanha ent-luonnos).'},
    'vatten-och-avlopp/dagvattenbrunnar': {'parts': [], 'draft': 'dagvatten', 'also': ['brunnar-vatten-och-avlopp/dagvattenbrunnar'], 'check': 'UUSI erillinen sivu; kappale vanhasta ent/brunnar-luonnoksesta.'},
    'vatten-och-avlopp/vattenmatarbrunnar': {'parts': [('brunnar-vatten-och-avlopp/vattenmatarbrunnar', 'all')], 'draft': 'vattenmatare', 'check': '(ent/brunnar) Lyhyt vanha teksti + luonnoslisäys.'},
    'vatten-och-avlopp/bevattningsbrunnar': {'parts': [], 'draft': 'bevattning', 'also': ['brunnar-vatten-och-avlopp/bevattningsbrunn'], 'check': 'UUSI erillinen sivu; kappale vanhasta ent/brunnar-luonnoksesta.'},
    'vatten-och-avlopp/pumpar': {'parts': [('pumpar', 'all')], 'check': 'Teksti sellaisenaan (oli osa ent/pump-tekstiä).'},
    'vatten-och-avlopp/pumphus': {'parts': [('brunnsoverbyggnad-pumphus', 'all')], 'join': ['brunnsoverbyggnad-pumphus'],
                                  'check': 'Teksti alkaa kesken ("Den mellanliggande isoleringen"): SB täydentää alun.'},
    'vatten-och-avlopp/fett-och-oljeavskiljare': {'parts': [('fettavskiljare-oljeavskiljare', 'all')], 'check': '(ent/avskiljare) Teksti sellaisenaan.'},
    'vatten-och-avlopp/tankar': {'parts': [('glasfibertankar', 'all')], 'draft': 'tankar', 'check': '(ent/tankar) Yhden lauseen vanha teksti + luonnoslisäys.'},
    'vatten-och-avlopp/pe-ror': {'parts': [('tryckror-pe-ror', 'all')], 'also': ['tryckror-pe-ror/vatten', 'tryckror-pe-ror/avlopp', 'tryckror-pe-ror/industri'],
                                 'check': '(ent/tryckror) Standardivuodet ja Suomen Kaivotarvikkeet Oy -maininta ajantasaisuus.'},
    'vatten-och-avlopp/sjoledningsvikter': {'parts': [], 'draft': 'sjoledning', 'also': ['sjoledningsvikter'], 'check': 'UUSI erillinen sivu; kappale vanhasta ent/spont-luonnoksesta.'},

    # ---------------- Mark & anläggning ----------------
    'mark-och-anlaggning': {'parts': [], 'draft': 'mark', 'also': ['redskap-for-hjullastare-och-gravmaskin', 'redskap-och-tillbehor/balkdragare'],
                            'check': 'UUSI luonnos alakategorioista; balkdragare-kappale vanhasta ent/redskap-luonnoksesta (Redskap-alakategoria poistettu, John 7.12.).'},
    'mark-och-anlaggning/stodmurar': {'parts': [('stodmurar-l-stod/stenbekladd-stodmur', 'all', 'Stenbeklädd stödmur'), ('stodmurar-l-stod/l-stod-i-betong-90-kn', 'all', 'L-stöd i betong')],
                                      'also': ['stodmurar-l-stod', 'stodmurar-l-stod/l-stod-i-betong-5-kn', 'stodmurar-l-stod/l-stod-i-betong-20-kn'], 'check': '(ent/stodmurar) Kaksi lyhyttä tekstiä yhdistetty.'},
    'mark-och-anlaggning/geotextil': {'parts': [], 'draft': 'geotextil', 'also': ['geotextiler-markforstarkning'], 'check': 'UUSI luonnos tuotenimistä (vanhassa kaupassa ei tekstiä).'},
    'mark-och-anlaggning/plastspont': {'parts': [('plastspont', 'all')], 'draft': 'plastspont', 'check': '(ent/spont) Lyhyt vanha teksti + luonnoskappale.'},
    'mark-och-anlaggning/markgaller-tradskydd': {'parts': [('markgaller-traskydd-tradgardsfundament', 'all', 'Markgaller'), ('markgaller-traskydd-tradgardsfundament/tradgardsfundament', 'all', 'Trädgropsfundament')],
                                                 'also': ['markgaller-traskydd-tradgardsfundament/markgaller', 'markgaller-traskydd-tradgardsfundament/tradskydd'],
                                                 'check': '(ent/geo) Markgaller-teksti katkeaa nykyisessä kaupassa ("läggs på"); SB täydentää.'},
    'mark-och-anlaggning/grodevakuering': {'parts': [('material-kabelbrunnar/grod-och-kraldjursevakuering', 'all')], 'faq': ['grod-och-kraldjursevakuering'], 'check': '(jvg/grod) Teksti ja FAQ sellaisenaan.'},

    # ---------------- Brunnstillbehör & säkerhet ----------------
    'brunnstillbehor': {'parts': [], 'draft': 'tillbehor', 'check': 'UUSI luonnos alakategorioista.'},
    'brunnstillbehor/teleskopror': {'parts': [('betackningar/teleskopror-och-manschetter', 'all')], 'check': 'Teksti sellaisenaan (oli osa trafik/gjutjarn-tekstiä).'},
    'brunnstillbehor/tatning-ventiler': {'parts': [], 'draft': 'tatning', 'faq': ['avluftningsventil-tatningslist'], 'check': 'UUSI luonnos (lähde: tuotenimet ja tuotesivujen lisävaruste-tekstit). FAQ vanhalta lock/tillbehor-sivulta.'},
    'brunnstillbehor/lockoppnare': {'parts': [('betackningar/lockoppnare', 'all')], 'also': ['luckor/lockoppnare-2'], 'check': '(lock/tillbehor) Teksti sellaisenaan.'},
    'brunnstillbehor/fallskydd': {'parts': [], 'draft': 'fallskydd', 'also': ['fallskydd', 'fallskydd/fallskydd-fallskydd'], 'check': '(bygg/fallskydd) Luonnos. Ordningslagen-viittaus SB vahvistaa.'},
    'brunnstillbehor/trumogon': {'parts': [], 'draft': 'trumogon', 'also': ['fallskydd/trumogon'], 'check': '(trafik/trumogon) Luonnos; viittaus "under Bygg" korjattu.'},
    'brunnstillbehor/stegjarn': {'parts': [('material-kabelbrunnar/stegjarn-nedstigningshjalpmedel', 'all')], 'faq': ['stegjarn-nedstigningshjalpmedel'], 'check': '(jvg/stegjarn) Teksti ja FAQ sellaisenaan.'},
    'brunnstillbehor/glasfiberstegar': {'parts': [('glasfiberstegar', 'all')], 'draft': 'stegar', 'check': '(bygg/stegar) Lyhyt vanha teksti + luonnoslisäys.'},
}

# ---------- Genero-luonnokset (ruotsi). Vain SB:n tuotedatasta ja nykyisistä kategoriateksteistä. ----------
DRAFTS = {
    'plastbrunn': [
        P('Lätta brunnslock i plast för plastbrunnar med släta eller korrugerade rör. Locken finns för rördimensionerna 315, 400, 425 och 600 mm.'),
        H3('Släta eller korrugerade rör'),
        P('Välj lock efter brunnsrörets typ och invändiga diameter. Lock till korrugerade rör finns för invändig diameter 300-340 mm (315), 390-410 mm (400) och 425-450 mm (425). Lock till släta rör finns för invändig diameter 290-315 mm (315), 400 mm och 574-604 mm (600). Locket 400 för korrugerade eller släta rör passar också betongbrunnar med invändigt mått 400 mm.'),
        H3('Belastningsklass och låsning'),
        P('Locken är tillverkade i UV-beständigt material som tål solljus. De har belastningsklass A15 (grönområde, 1 500 kg) och är inte körbara med fordon. Locket låses med två skruvar.'),
        P('Lock för plastbrunnar som ska klara trafik finns bland gjutjärnsbetäckningar för plastbrunnar under Trafik. Är du osäker på storleken? Mät brunnsrörets invändiga diameter och använd filtret ovan, eller ring oss på 0920-52 00 56.'),
    ],
    'el': [
        P('Kabelbrunnar, skarvbrunnar, kabelrännor och kabelskyddsrör för el-, tele- och datanät i mark, längs väg och järnväg. Vi levererar bland annat till järnvägar, ställverk och vindkraftsparker.'),
        H3('Kabelbrunnar'),
        P('Kabelbrunnar finns i komposit och betong. Kompositbrunnarna UC och OXPRO klarar belastningar på 40 ton (D400) utan motgjutning, OXPRO upp till 90 ton (F900). NEXUS är dimensionerad för upp till 25 ton (C250) och har modulär konstruktion.'),
        H3('Skarv- och optobrunnar'),
        P('Skarvlådor och dragbrunnar i betong med gjutjärnsbetäckning, samt optobrunnar och slingbrunnar med vattentätt lock för optisk kabel.'),
        H3('Kabelrännor, kabelskyddsrör och flerfackskanaler'),
        P('Kabelrännor och kabelkanaler finns i komposit, aluminium och betong, även körbara betongrännor för överfarter och tung trafik. Kabelskyddsrör finns som släta rör enligt Verksnorm 5200 och som delbara rör för redan installerad kabel. Flerfackskanaler används som tvärkanalisation under vägar och järnvägar.'),
        P('Välj en produktgrupp ovan, eller ring oss på 0920-52 00 56 om du vill ha hjälp att välja.'),
    ],
    'skarv': [
        H3('Dragbrunn och skarvbrunn i betong'),
        P('Rektangulär kabelbrunn av typ skarvlåda i våtgjuten betong utan botten, med 8 hål Ø120 mm i varje gavel. De fyra nedersta hålen har slits och kan avlägsnas vid montage på befintlig kabeldragning. Brunnen är dimensionerad för trafiklast upp till 40 ton och har flytande gjutjärnsbetäckning med stålram och tre lock för enkel nivåanpassning. Nyckel till låsgallret finns som tillbehör.'),
    ],
    'skyddsror': [
        H3('Släta kabelskyddsrör SRN och SRS'),
        P('Släta kabelskyddsrör med konmuff, märkta Kraftkabel SRN eller SRS, uppfyller Verksnorm 5200. Rören är tillverkade av återvunnet material och levereras i längder om 6 m, i dimensioner från 50 till 200 mm beroende på typ. Det finns även SRS-rör utan muff för tryckning.'),
        P('Korrugerade kabelrör i HDPE med slät insida finns för elkraft (gul) och för svagström och opto (grön). I samma produktgrupp finns inspektions- och kopplingsbrunnar för PUS, jordning och åskledare.'),
    ],
    'bygg': [
        P('Grundläggning och tillbehör för byggen i mark: betongplintar, stolpfundament och stolpskor, markskruvar, glasfiberstegar och fallskydd för brunnar.'),
        H3('Betongplintar'),
        P('Betongplintar med bred fot finns i fyra modeller, från AP med maxbelastning 900 kg till KP+ med maxbelastning 10 000 kg. De används för altaner, friggebodar, carportar, sommarstugor, teknikhus och andra byggnader.'),
        H3('Stolpskor och stolpfundament'),
        P('Stolpskor, balkskor, monteringsplattor och vinkeljärn passar AP-, TP- och KP-plintar. Stolpfundament PP passar vägmärken, laddningsstolpar för elbilar, värmestolpar, lyktstolpar och lättare staket.'),
        H3('Markskruvar'),
        P('Markskruvar i varmförzinkat stål skruvas ner direkt i marken och används som grund för staket, altaner och mindre byggnader, utan gjutning.'),
        H3('Stegar och fallskydd'),
        P('Glasfiberstegar leder inte ström och används ofta av elektriker. Fallskydd i rostfritt stål monteras i brunnar för att förhindra fallolyckor.'),
    ],
    'markskruv': [
        P('Markskruvar i varmförzinkat stål som skruvas ner direkt i marken och fungerar som grund utan gjutning. De används som grundförankring för exempelvis staket, altaner och mindre byggnader.'),
        P('Eftersom marken bara påverkas vid infästningspunkten passar markskruvar särskilt bra i marina miljöer, trädgårdar och grönområden där omgivande ytor ska bevaras.'),
        H3('Modeller'),
        UL('Arctic markskruv med fast platta: längd 800, 1 000 eller 1 250 mm, diameter 76 mm.',
           'Aurora markskruv V-76, förlängningsbar: längd 800 eller 1 250 mm. Kan kombineras med förlängning (500 eller 1 050 mm) och topp för att öka förankringsdjupet.',
           'Polar rörskruv G3: längd 800 eller 1 250 mm, för exempelvis belysningsstolpar och skyltar. Stolpröret förs ner i skruven och fixeras med tre M16-bultar.'),
        H3('Tillbehör'),
        P('Justerbara stolpskor för reglar och stolpar (43-53, 62-77 och 84-104 mm), förstoringsplatta 300 × 300 mm för jämnare lastfördelning och L-konsol för infästning.'),
        P('Bärigheten påverkas av markförhållanden och förutsätter korrekt installation. Uppgifter om bärighet finns på respektive produkt.'),
    ],
    'stegar': [
        H3('Längder och väggfäste'),
        P('Glasfiberstegen finns i längderna 2 000, 2 500, 3 000 och 3 500 mm. Stegen är lätt att bära med sig och leder inte elektricitet, vilket minskar riskerna vid arbete nära strömförande installationer.'),
        P('Som tillval finns väggfästen i syrafast stål: 2 st. till stegarna på 2 000 och 2 500 mm, 3 st. till 3 000 mm och 4 st. till 3 500 mm.'),
    ],
    'fallskydd': [
        P('Fallskydd i rostfritt, syrafast stål (SS 316) som monteras i brunnen för att förhindra fallolyckor. Olyckor i oskyddade brunnar drabbar i många fall barn.'),
        H3('Storlekar'),
        P('Fallskydden passar betong- och plastbrunnar med innerdiameter 280-315, 350-410, 470-510, 550-610 och 950-1 100 mm. Det finns även modeller för korrugerade plastbrunnsrör med innerdiameter 315 och 425 mm, och en modell för betong- och plastkonor med innermått 600-655 mm.'),
        H3('Material och funktion'),
        P('Fallskydden tål aggressiva miljöer utan att rosta och uppfyller hälso- och miljökraven i BASTA. De har öppningsmöjlighet för spolning, de större modellerna även för sugning. RSK-nummer finns på respektive produkt.'),
        H3('Krav på skydd i brunnar'),
        P('Enligt ordningslagen från 1993 krävs en säkerhetsanordning på brunnar, med särskilt fokus på områden där barn vistas. Kravet gäller både nya och befintliga brunnar.'),
    ],
    'trafik': [
        P('Gjutjärnsbetäckningar, gatugods och produkter för väg och trafikmiljö: betäckningar för betong- och plastbrunnar, kanalgaller, betäckningar för flygplatser och hamnar, trumögon och stolpar för bullerskärmar.'),
        H3('Gjutjärnsbetäckningar och gatugods'),
        P('Betäckningar och gatugods i gjutjärn och segjärn för gator, trottoarer och industriområden. Kanalgaller finns i belastningsklass C250, D400 och F900 enligt EN 124, och teleskoprör används för att anpassa betäckningens höjd.'),
        P('Belastningsklassen visar var betäckningen kan användas: C250 för parkering och kantsten, D400 för väg och gata och F900 för hamn och flygplats. Klassen anges på varje produkt.'),
        H3('Flygplatser och hamnar'),
        P('För de tyngsta belastningarna finns betäckningar för flygplatser och hamnar i gjutjärn och komposit.'),
        H3('Trumögon och stolpar för bullerskärmar'),
        P('Trumögon i rostfritt stål monteras i dagvattenledningens in- och utlopp för att förhindra drunkningsolyckor. Stolpar för bullerskärmar tillverkas enligt Trafikverkets regler för användning utmed vägar och järnvägar.'),
    ],
    'trumogon': [
        P('Trumögon är galler som monteras i dagvattenledningens in- och utlopp, exempelvis i ett dike eller en trumma. De är framtagna för att förhindra drunkningsolyckor i dagvattenledningar och trummor, som i de flesta fall drabbar barn.'),
        H3('Storlekar'),
        P('Trumögon finns för rör och trummor med innerdiameter 190-250, 290-310, 390-430, 470-510, 550-610, 750-900 och 950-1 100 mm. Mät rörets eller trummans innerdiameter och välj den storlek som täcker måttet.'),
        H3('Material'),
        P('Trumögonen tillverkas enligt Trafikverkets krav i rostfritt, syrafast stål SS 316, vilket ger hög beständighet mot korrosion. Produkterna uppfyller hälso- och miljökraven i BASTA.'),
        P('Behöver du skydd i en brunn i stället för i en ledning? Se fallskydd under Bygg.'),
    ],
    'stolpar': [
        P('Stolpar för bullerplank och bullerskärmar, främst för användning utmed vägar och järnvägar. Stolparna tillverkas i enlighet med Trafikverkets regler.'),
        H3('Montering'),
        P('Stolparna passar de flesta fundament och kan även monteras direkt i fast underlag, exempelvis betong. Betongplint KP+ under Bygg kan användas som fundament till bullerskydd.'),
        H3('Material och utförande'),
        UL('Stolpe: HEA 160 eller UNP 160, S235JR', 'Fästöra: S235JR', 'Fotplåt: S355N Z3', 'Utförandeklass EXC3, svetsning enligt SS-EN 1090-2, 7.4.2'),
        P('Stolparna kan även tillverkas i andra utföranden och längder. Pris lämnas på offert.'),
    ],
    'fundament': [
        H3('Fundament för järnväg och signal'),
        P('Här finns även fundament enligt Trafikverkets ritningar: kontaktledningsfundament med eller utan fot, sugtransformatorfundament, stagankare för kontaktledningar, plint för fällbomsdriv och kioskfundament. Fundament typ A och typ B C ingår i ett modulsystem och har samma bygghöjd som kanalisationen, vilket förenklar markarbetet.'),
        H3('Lätta fundament i återvunnen plast'),
        P('Plastgjutna fundament för 60 mm-stolpe och för belysningsstolpar Ø108 mm (höjd 900 mm) är lättare att transportera och hantera än betongfundament. Stolprör 60 × 3,2 mm i galvaniserat stål, längd 3 000 mm, finns som tillbehör.'),
    ],
    'planering': [
        P('Planeringslåda för makadam och grus, utvecklad för planeringsarbeten vid järnväg och infrastruktur, exempelvis inför läggning av kabelkanal.'),
        H3('Två arbetsbredder'),
        UL('Planeringslåda 550 mm: mått 550 × 950 × 500 mm, vikt ca 174 kg, anpassad för Trafikverkets och SL:s kabelränna 350.',
           'Planeringslåda 950 mm: mått 950 × 950 × 500 mm, vikt ca 207 kg, anpassad för Trafikverkets och SL:s kabelränna 535.'),
        H3('Material'),
        P('Lådan är tillverkad i S355-stål med pulverlackering och har fäste S60. Kantstålen är i HB450 slitstål och är vändbara och utbytbara.'),
        H3('Reservdelar'),
        P('Kantstål finns som reservdel för enkelt byte vid arbete med makadam, grus och andra slitande material. Vagnsskruvar, brickor och muttrar ingår.'),
    ],
    'ent': [
        P('Produkter för mark, vatten och avlopp: brunnar, pumpar och pumphus, fett- och oljeavskiljare, glasfibertankar, tryckrör i PE, förhöjningsringar, stödmurar, markgaller och plastspont.'),
        H3('Vatten och avlopp'),
        P('Vattenmätarbrunnar, bevattningsbrunnar och dagvattenbrunnar i polyeten. Pumpar för borrade och grävda brunnar, pumpbrunnar och isolerade pumphus. Fett- och oljeavskiljare för mark och inomhus, samt slutna tankar och minireningsverk i glasfiber.'),
        H3('Rör och brunnsdelar'),
        P('Tryckrör och rördelar i polyeten (PE) för bland annat vattenförsörjning och avlopp. Förhöjningsringar och passdelar i betong för att få brunnens topp till rätt höjd.'),
        H3('Mark och anläggning'),
        P('Stödmurar och L-stöd i betong, markgaller och trädgropsfundament i gjutjärn, plastspont för vattentäta spontväggar och sjöledningsvikter i betong.'),
        P('Flera produkter i kategorin offereras efter behov. Ring oss på 0920-52 00 56 eller begär offert.'),
    ],
    'brunnar': [
        H3('Bevattnings- och dagvattenbrunnar'),
        P('Bevattningsbrunnar och bevattningsbetäckningar i polyeten med slangkopplingar och avstängningsventiler, för trädgårdar och golfbanor. Bevattningsbrunnen LS 630 är låsbar och rymmer upp till 50 meter slang.'),
        P('Dagvattenbrunnen leder bort ytvatten och är utformad så att löv och växtdelar inte täpper igen den. Locket har belastningsklass A15, och överdelen är teleskopisk och kan justeras till önskad höjd.'),
        H3('Fler lösningar för vattenmätare'),
        P('Utöver vattenmätarbrunnen med upplyftningsbar slang finns vattenmätarbrunn för nedstigning (höjd 2 000-3 000 mm) och vattenmätarlåda med isolerat lock för sommarbostäder där ledningarna töms inför vintern.'),
    ],
    'tankar': [
        H3('Slutna tankar och minireningsverk'),
        P('Om det inte är lämpligt att släppa ut avloppsvattnet på tomten kan det ledas till en sluten avloppstank som töms med slambil. Vi levererar glasfibertankar från 3 000 upp till 65 000 liter.'),
        P('Slutna avloppstankar finns i 3,0 och 5,2 m³ med tömningsrör och nivåvakt. Minireningsverken GRAF och Kemik är kompakta, har inga pumpar i tanken och behöver slamtömning 1-2 gånger per år. Tankar och minireningsverk offereras efter behov.'),
    ],
    'spont': [
        P('Plastspont är korrosions- och UV-beständig och kan vibreras, tryckas eller grävas ner. Den kan ersätta stålspont och används bland annat i hamnar, dammar, kanaler, diken och för att stabilisera slänter.'),
        H3('Sjöledningsvikter'),
        P('Sjöledningsvikter i betong håller rörledningar på plats på botten. Små vikter finns för rör Ø40, Ø50 och Ø63 mm och levereras med cellplaststoppning och buntband. För rördimensioner 315-800 mm finns vikter som låses med träkilar och levereras med skavskydd.'),
    ],
    'redskap': [
        P('Stedox balkdragare håller ihop träskarvar medan du fäster dem. Det extra långa spärrhandtaget gör att en person kan rikta in och montera tunga element utan extra hjälp.'),
        H3('Två modeller'),
        UL('Hammer Down: smidda krokar som slås in i träet och ger ett stadigt grepp direkt. En extra krok medföljer.',
           'Screw Down: skruvfästen som minskar risken för sprickbildning i känsliga träslag.'),
        P('Balkdragaren sätts upp på några sekunder och ger täta skarvar utan spår efter slägga i träet.'),
    ],
}
# ---------- Uudet luonnokset Innosearchin rakenteelle (7.12.2026) ja viittauskorjaukset ----------
NEW_DRAFTS = {
    'ej-korbara': [
        P('Ej körbara betonglock för betongbrunnar i grönområden och på gångytor där fordon inte kör. Locken finns till brunnsring, brunnskona och muffrör, och som lock med manhål eller luftningsventil.'),
        H3('Välj efter brunnens dimension'),
        P('Betonglock till brunnsring finns i dimensionerna 600, 700, 900, 1000, 1200, 1500 och 2000 mm. Till muffrör finns lock för 225, 300, 400, 500 och 600 mm, och till brunnskona finns lock 600. Betonglock med manhål finns från 900 till 2000 mm, och med luftningsventil i 600, 900 och 1000 mm.'),
        P('Ska locket klara trafik? Välj ett körbart betonglock i stället. Ring oss på 0920-52 00 56 om du är osäker på vilket lock som passar.'),
    ],
    'korbara-betonglock': [
        P('Körbara betonglock i belastningsklass D400 för betongbrunnar i gator, uppfarter och på andra ytor där fordon kör.'),
        H3('Dimensioner'),
        P('Hela körbara betonglock finns i dimensionerna 600, 900, 1000, 1200, 1500 och 2000 mm. Körbara betonglock med manhål finns i 900, 1200, 1500 och 2000 mm.'),
        P('Ring oss på 0920-52 00 56 om du vill ha hjälp att välja lock.'),
    ],
    'gardspump': [
        P('Betonglock till gårdspump finns i 600 och 900 mm, och som lock i lock i 900/600, 1000/600 och 1200/600 mm.'),
    ],
    'betongringar': [
        P('Betongringar och betongkona som levereras med lätt brunnslock, för att bygga eller förlänga en betongbrunn. Betongringarna finns i dimensionerna 600, 900, 1000 och 1200 mm, och betongkonan i 900/600 mm.'),
        P('Det lätta brunnslocket har belastningsklass A15 och är avsett för grönområden och gångytor. Behöver brunnen höjas? Se förhöjningsringar och passdelar.'),
    ],
    'luckor': [
        P('Luckor för mark, golv och krypgrund: körbara luckor, plana och överfalsade markluckor, inspektionsluckor, golvluckor, krypgrundsluckor, säkerhets- och evakueringsluckor, durkplåtsluckor och luckor efter mått.'),
        H3('Välj efter placering och belastning'),
        P('Körbara luckor finns i belastningsklasser från B125 till F900, i gjutjärn och komposit. Golvluckor finns i aluminium för ingjutning (A15) och som infill-luckor i varmförzinkat stål (D400). Inspektionsluckorna är brandklassade och har lås.'),
        P('Luckor i andra mått tillverkas på beställning. Använd produktguiden för luckor, eller ring oss på 0920-52 00 56.'),
    ],
    'inspektionsluckor': [
        P('Inspektionsluckor i varmförzinkat stål med lås.'),
        H3('Storlekar och brandklass'),
        UL('200 × 200 och 300 × 300 mm: brandklass EI60.', '300 × 400, 400 × 400, 450 × 450 och 600 × 600 mm: brandklass EI30.'),
        P('Ring oss på 0920-52 00 56 om du behöver en annan storlek.'),
    ],
    'golvluckor': [
        H3('Två utföranden'),
        P('Golvlucka i aluminium för ingjutning har belastningsklass A15 och finns från 300 × 300 till 1000 × 1000 mm. Lucka Infill MD i varmförzinkat stål har belastningsklass D400 och finns i samma storlekar.'),
    ],
    'planering-h': [
        H3('Planeringslåda för makadam'),
        P('Planeringslåda för makadam och grus, utvecklad för planeringsarbeten vid järnväg och infrastruktur, exempelvis inför läggning av kabelkanal. Lådan finns i arbetsbredderna 550 och 950 mm, anpassade för Trafikverkets och SL:s kabelränna 350 och 535. Kantstål i slitstål finns som reservdel.'),
    ],
    'fundament-main': [
        P('Fundament och plintar för byggen och anläggningar i mark: betongplintar, markskruvar, stolpfundament, stolpskor och beslag samt stolpar och stolprör.'),
        H3('Betongplintar och markskruvar'),
        P('Betongplintar med bred fot finns i fyra modeller, från AP med maxbelastning 900 kg till KP+ med maxbelastning 10 000 kg. Markskruvar i varmförzinkat stål skruvas ner direkt i marken och används som grund utan gjutning.'),
        H3('Stolpfundament'),
        P('Stolpfundament i betong och återvunnen plast för vägmärken, belysning och staket, och fundament enligt Trafikverkets ritningar för järnväg och signal, som kontaktledningsfundament och kioskfundament.'),
        P('Ring oss på 0920-52 00 56 om du vill ha hjälp att välja fundament.'),
    ],
    'vatten': [
        P('Produkter för vatten och avlopp: dagvattenbrunnar, vattenmätarbrunnar, bevattningsbrunnar, pumpar och pumpbrunnar, brunnsöverbyggnader och pumphus, fett- och oljeavskiljare, tankar och minireningsverk, tryckrör i PE och sjöledningsvikter.'),
        H3('Brunnar och pumpar'),
        P('Vattenmätarbrunnar, bevattningsbrunnar och dagvattenbrunnar i polyeten. Pumpar för borrade och grävda brunnar, pumpbrunnar och isolerade pumphus.'),
        H3('Avskiljare, tankar och rör'),
        P('Fett- och oljeavskiljare för mark och inomhus, slutna tankar och minireningsverk i glasfiber, tryckrör och rördelar i polyeten och sjöledningsvikter i betong.'),
        P('Flera produkter i kategorin offereras efter behov. Ring oss på 0920-52 00 56 eller begär offert.'),
    ],
    'dagvatten': [
        P('Dagvattenbrunnen leder bort ytvatten och är utformad så att löv och växtdelar inte täpper igen den. Locket har belastningsklass A15, och överdelen är teleskopisk och kan justeras till önskad höjd.'),
    ],
    'vattenmatare': [
        H3('Fler lösningar för vattenmätare'),
        P('Utöver vattenmätarbrunnen med upplyftningsbar slang finns vattenmätarbrunn för nedstigning (höjd 2 000-3 000 mm) och vattenmätarlåda med isolerat lock för sommarbostäder där ledningarna töms inför vintern.'),
    ],
    'bevattning': [
        P('Bevattningsbrunnar och bevattningsbetäckningar i polyeten med slangkopplingar och avstängningsventiler, för trädgårdar och golfbanor. Bevattningsbrunnen LS 630 är låsbar och rymmer upp till 50 meter slang.'),
    ],
    'sjoledning': [
        P('Sjöledningsvikter i betong håller rörledningar på plats på botten. Små vikter finns för rör Ø40, Ø50 och Ø63 mm och levereras med cellplaststoppning och buntband. För rördimensioner 315-800 mm finns vikter som låses med träkilar och levereras med skavskydd.'),
    ],
    'plastspont': [
        P('Plastspont är korrosions- och UV-beständig och kan vibreras, tryckas eller grävas ner. Den kan ersätta stålspont och används bland annat i hamnar, dammar, kanaler, diken och för att stabilisera slänter.'),
    ],
    'mark': [
        P('Produkter för mark och anläggning: stödmurar och L-stöd i betong, geotextil och markförstärkning, plastspont, markgaller och trädskydd, grod- och kräldjursevakuering och balkdragare.'),
        P('Flera produkter i kategorin offereras efter behov. Ring oss på 0920-52 00 56 eller begär offert.'),
        H3('Balkdragare'),
        P('Stedox balkdragare håller ihop träskarvar medan du fäster dem. Det extra långa spärrhandtaget gör att en person kan rikta in och montera tunga element utan extra hjälp. Modellen Hammer Down har smidda krokar som slås in i träet, och Screw Down har skruvfästen som minskar risken för sprickbildning i känsliga träslag.'),
    ],
    'geotextil': [
        P('Geotextil i klass N1 till N5, geomembran FPP, markförstärkning och markarmering samt asfaltsarmeringsnät i glasfiber (FRP).'),
        P('Produkterna offereras efter behov. Ring oss på 0920-52 00 56 eller begär offert.'),
    ],
    'tillbehor': [
        P('Tillbehör för brunnar och säkerhet: teleskoprör och manschetter, tätningsringar och avluftningsventiler, locköppnare, fallskydd för brunnar, trumögon, stegjärn och glasfiberstegar.'),
        H3('Säkerhet'),
        P('Fallskydd monteras i brunnen och trumögon i dagvattenledningens in- och utlopp för att förhindra olyckor. Stegjärn används som nedstigningshjälpmedel i brunnar.'),
        P('Ring oss på 0920-52 00 56 om du vill veta vilket tillbehör som passar din brunn.'),
    ],
    'forhojningshals': [
        P('Förhöjningshals 600 mm i plast förlänger brunnen och levereras med lätt låsbart lock.'),
    ],
    'tatning': [
        P('Tätningsringar, avluftningsventil och hänglåsadapter för lätta brunnslock.'),
        H3('Tätningsringar'),
        P('Tätningsringen tätar mellan ring och lock, mot lukt och smådjur. Den finns i storlekarna 600/750, 900/1100, 1000/1200 och 1200/1340.'),
        H3('Avluftningsventil och hänglåsadapter'),
        P('Avluftningsventilen monteras ovanpå locket och har justerbar höjd 100 till 700 mm. Med hänglåsadaptern låser du locket med hänglås i stället för säkerhetsmuttern.'),
    ],
}
DRAFTS.update(NEW_DRAFTS)
DRAFTS['plastbrunn'][-1] = P('I samma kategori finns även betäckningar i gjutjärn, segjärn och komposit för plastbrunnar, upp till belastningsklass D400. Är du osäker på storleken? Mät brunnsrörets invändiga diameter och använd filtret ovan, eller ring oss på 0920-52 00 56.')
DRAFTS['trumogon'][-1] = P('Behöver du skydd i en brunn i stället för i en ledning? Se fallskydd för brunnar i samma kategori.')
DRAFTS['stolpar'][2] = P('Stolparna passar de flesta fundament och kan även monteras direkt i fast underlag, exempelvis betong. Betongplint KP+ kan användas som fundament till bullerskydd.')
DRAFTS['stolpar'] = DRAFTS['stolpar'] + [H3('Stolprör'), P('Stolprör 60 × 3,2 mm i galvaniserat stål, längd 3 000 mm, passar fundamenten för 60 mm-stolpe.')]

for _k, _r in RECIPES.items():
    if isinstance(_r.get('draft'), str):
        _r['draft'] = DRAFTS.get(_r['draft'], [])
