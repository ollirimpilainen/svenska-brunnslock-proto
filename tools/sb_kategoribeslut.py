# SB:n kategoriapäätökset Innosearchin rakenteen päälle (John 7.12.2026, Olli hyväksyi 7.12.).
# build-catalog.py lukee tämän Emelien Sheet-viennin (tools/innosearch/*.json) jälkeen, joten Sheetin uusi vienti ei kumoa näitä.
# Muokkaa tätä tiedostoa, älä Emelien vientiä.

# Tuotekohtainen ensisijainen kategoria: WooCommerce-id -> (kat, sub, syy). sub '' = vain pääkategoriassa.
PRODUCT = {
    # 1. Skarvlåda kuuluu betonikaivoihin (avain kulkee kaivon mukana)
    '10621': ('kabelbrunnar', 'betong', 'John 7.12.: Skarvlåda -> Kabelbrunnar i betong'),
    '16667': ('kabelbrunnar', 'betong', 'Skarvlådan avain samaan kuin kaivo'),
    # 2. Luukut nimen ja tuotetiedon perusteella (ehdotus, epävarmat listattu raportissa)
    '9347': ('luckor', 'kundanpassade', 'Nimi: kundanpassade kompositlock'),
    '6687': ('luckor', 'korbara', 'Nimi: Composite B125 Körbar 12,5 ton'),
    '10655': ('luckor', 'korbara', 'Nimi: Composite B125 Körbar 12,5 ton'),
    '5483': ('luckor', 'korbara', 'Nimi: Composite B125 Körbar 12,5 ton'),
    # 4. Förhöjningshals on passdel, ei tiiviste
    '1235': ('betonglock', 'forhojningsringar', 'John 7.12.: Förhöjningshals -> Förhöjningsringar och passdelar'),
    # 5. Balkdragare Mark & anläggningiin, Redskap-alakategoria poistuu
    '17524': ('mark-och-anlaggning', '', 'John 7.12.: Balkdragare -> Mark & anläggning'),
    '17537': ('mark-och-anlaggning', '', 'John 7.12.: Balkdragare -> Mark & anläggning'),
}

# 3. Grod- och kräldjursevakuering: vain nämä neljä tuotetta (Rör 110, Rör 160, Lock 110 HD-PE, Lock/Botten 160 HD-PE).
# Muut tuotteet, joilla kaupassa on Grod-kategoria (plastbrunnien kannet), eivät tule sinne.
GROD_ONLY = {'8332', '10214', '8334', '1250'}

# Alakategoriat, jotka poistetaan rakenteesta (kat/sub)
REMOVE_SUBS = {'mark-och-anlaggning/redskap'}

# 6. Päävalikossa "&" (Vatten & avlopp), alakategorioissa "och" (Fett- och oljeavskiljare)
def sub_name(s):
    return s.replace('- & ', '- och ').replace(' & ', ' och ')

# Epävarmat luukut Ollille (raporttiin), id -> nykyinen paikka ja kysymys
LUCKOR_OSAKRA = {
    '1127': 'Brunnslock och Luckor (yleistuote, teräs ja alumiini): Körbara vai Kundanpassade?',
    '16466 16471 16473 16475': 'Plan lucka MD R Varmförzinkad D400: Markluckor (plana) vai Körbara (D400)?',
    '7001 7011 7012': 'Rostfri Lucka isolerad: Markluckor vai Kundanpassade?',
    '1225 1227 1228 1229 1230 1231 1226 1244 1245 1297': 'Rund Lucka aluminium tai varmförzinkad, ei luokkaa: Markluckor?',
    '16951 16956 16957 16958 16960 16961 16962 16964': 'Lucka Infill MD D400: Golvluckor vai Körbara?',
}
