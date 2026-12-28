## 0.46 · vývojová verze, čeká na schválení nasazení

- Šířka pásu v mm nad výkresem. Tažení modré hrany nebo zadání čísla přepíná na ruční režim. U dvou řad se dvěma průchody volba Usadit obě řady obnoví automatické okraje a minimální souvislý středový můstek.
- Editor odvozuje druhou polohu otočením. Nemění počet současných střižníků. Opraveno dotykové Zpět a Znovu po tažení. Viz docs/REGRESE-046.md.

## 0.45

- Nástřih se volí samostatně podle řad a průchodů. Změna rozložení použije úhel prvního dílu a lze ji vrátit. Dva průchody vyžadují konečný pás bez ostřihovače.
- Pod skupinou je schéma dvou opakování. Skutečný počet závisí na délce pásu.
- Dorazy lze umístit krok za krokem nebo automaticky. Časování a pokročilá paleta jsou rozbalovací.
- Testy v Chromiu spustíš pomocí `node test-guided.cjs` a `node test.cjs`. Dotyk se zkouší emulací.

## 0.44

Rozmístění dorazů krok za krokem. Zelené značky lze vybrat přetažením nebo klepnutím. Nástroj doplňuje časování a změny použije až po potvrzení. Pro ostřihovač zůstává pevný doraz. Při zadané vůli se navrhují i čepy v dříve vyražených otvorech. Rozšíření hledání kontaktu na šikmé hrany vyžaduje ověřit boční vedení.

## 0.43

Po rozběhu používá automatický návrh spodní čep na náběžné kontaktní stěně předchozího výřezu. Před posuvem se čep zasune. U konečného pásu se opakuje nejvýše 60 poloh, u svitku čtyři. Ø čepu je geometrický návrh. Mechanismus uvolnění, náběh, tolerance a prostorové kolize vyžadují konstrukční ověření. Bez vhodné stěny se opakování neprohlásí za vyhovující. Protokol rozlišuje doběh.

## 0.42

Otočný prostorový pohled pracovního cyklu se společným časováním, zvýrazněním zjištěných půdorysných kolizí a návratem do půdorysu při umisťování dorazů. Otočení pásu se sleduje shora. Výšky nástrojů a zdvih jsou schematické. Protokol pracovního cyklu přidává síly a těžiště při jednotlivých platných zdvizích podle modelu současného střihu.

## 0.41

Živá kóta nejmenší mezery v detailu skupiny, kontrola dorazu během přetahování, synchronizovaný schematický boční pohled a souhrn kontrol v jednoduchém editoru cyklu. Boční pohled promítá stanice do jedné roviny a nezobrazuje konstrukční rozměry ani prostorové kolize.

## 0.40

Krokování v obou směrech mezi průchody včetně vyjmutí, otočení a opětovného vložení. Platí pro dvě řady i pro střídání poloh v jedné řadě. Zbytek pásu po naprogramovaných zdvizích je geometrický náhled.

## 0.39

Přímé přehrání otočení v editoru dvouřadého dvouprůchodového nástřihu. Odkaz na ukázku spouští stejný editor s příkladem. Verze skriptů v URL pro obnovu mezipaměti.

# Změny

## 0.32
- Skupinový přesun, automatická perioda a šířka, kontrola mezery mezi opakováními.
- Přímé drážky v DXF, kontakty čepu a opakovaná kontrola dřívějších zdvihů.
- Síly jednotlivých zdvihů, graf těžiště a poloha stopky. Samostatná dráha pro práci.
- Dva tiskové výstupy, DXF, SVG, CSV a metadata knihovny ve formátu 32.

## 0.31
Výchozí modulární webová aplikace s lokálními projekty, nástřihem a pracovním cyklem. Starší požadavky uchovává PRIOR_REQUIREMENTS.md.

## 0.33
Výchozí studentský průvodce, výpočet využití při proměnné šířce, přetahování dorazů a souhrn výsledků.

## 0.34
Horní záložky, vložení vedle a nad díl, grafický výběr dorazu a tabulka časování.

## 0.36
Osm pracovních sekcí, přichytávání a výběr hran, pole, uživatelské varianty, schéma otočeného pásu, rozměry ostřihu, editace stanic, čepů a časování, kontrola překryvu dorazů a dotykový test.

## 0.37
Dvě řady lze vystřihnout stejnou sadou po otočení celého konečného pásu. Volba je mezi variantami i nad dvěma ručně umístěnými díly. Celkový počet poloh zahrnuje oba průchody. Síly, momenty a těžiště se počítají pro jeden zdvih stroje. Před nasazením ověřte dorazy a druhé ustavení.

## 0.38
Přehrávání dvou řad jednou sadou automaticky přejde z ručního cyklu do zrychleného dokončení řady, otočení pásu kolem jeho středu a druhého průchodu. Pauza zachová úhel, Stop vrátí první průchod. Barevné značky rozlišují konce pásu.
