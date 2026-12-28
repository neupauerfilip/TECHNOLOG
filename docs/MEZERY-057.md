# 0.57 · Můstky a opakování

Políčka nad pásem ukazují nejmenší vzdálenost vybraného dílu od souseda v základním rozmístění, nejmenší vzdálenost mezi dvěma po sobě jdoucími opakováními a okraj po odečtení ostřihu. U jediného dílu je dostupná vzdálenost k jeho další kopii. Zobrazení se zaokrouhluje na dvě desetinná místa. Potvrzení Enterem nebo opuštěním pole přijímá čárku i tečku. Minima zůstávají samostatnými kontrolními hodnotami.

Změna můstku hledá nejmenší použitelný posun po jedné z os podle polygonů. Zadání okraje nastaví stejný okraj nahoře i dole a zafixuje šířku. Zámky a vazby zůstávají chráněné. Neplatný vstup se neprovede.

V režimu automatického kroku se u volných dílů bez ostřihovače použije mezi opakováními nejmenší vnitřní můstek, nejméně však nastavené minimum. Větší skupiny mohou mít různé vnitřní mezery. Výpočet pracuje se všemi dvojicemi polygonů, další kopie přijíždí zprava k prvnímu kontaktu při požadované vzdálenosti. Ruční zadání odlišného odstupu vypne automatický krok. Volba Stejné můstky i mezi kopiemi jej obnoví.

Při zapadnutí může být perioda P kratší než celá dvojice. Projekt .tech ukládá přídavek endExtra v mm, pro starší projekty se předpokládá nula. Pro n opakování se počítá délka n × P + endExtra. Přídavek se zohledňuje v počtu kusů, náhledu, bilanci, ustavení druhého průchodu a zobrazení otočení.

Test node test-place.cjs používá myš a dotykovou emulaci. Kontroluje páku s výškovým posunem 41 mm, můstek 6,5 mm v obou polích, vlastní rozteč, obnovu shodných mezer, okraje, odmítnutí malé hodnoty, vrácení úprav, přesnou délku tří opakování i zkrácení o 0,01 mm. Kontroly jsou geometrické, nezaručují konstrukční proveditelnost nástroje.
