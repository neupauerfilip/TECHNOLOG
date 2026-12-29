> 0.61 – živé rozměry střižníků a střižnic, úchylky z výkresu kliknutím, tolerovaná délka drážky a místní délky hran. Kontroly jsou ve Výpočtech. Místní délka bez návaznosti hran je pouze kóta výrobku. Při rozdílných korekcích šířky a výšky se zobrazuje označené schéma. Test test-dimensions.cjs ověřuje editaci a uložení v Chromiu při 1440 a 390 px.

> 0.60 – Konstrukční parametry a návrhový protokol zobrazují vektorové průřezy podle stanic a počtu nástrojů. Kruhy, drážky, obvodový střižník a záběr ostřihovače. Kóty v závorkách jsou informativní. Nekótované hrany a neznámé tolerance vyžadují doplnění v CAD. Test test-sections.cjs ověřuje obě velikosti obrazovky, počty, úchylky a nejednoznačnou korekci.

> 0.59 – šipky u můstků a okraje mění rozměr po 0,1 mm a překreslují plán. Ruční zadání čárkou i tečkou, vazby, zámky a bezpečnostní minima zůstávají v platnosti.

> Soukromá úprava 0.58 – jednotný pravý panel Můstky a okraje v obou režimech. Při shodném můstku se vzdálenost mezi kopiemi dopočítá. Ověřeno v Chromiu včetně dotykové emulace (test-place.cjs).

> [0.58 – soukromý náhled, ověřené části a omezení](docs/KONTROLY-058.md).

> [0.57 – živé mezery a navazující výstřižky](docs/MEZERY-057.md).

> [0.56 – přichycení dílů a šířka pásu](docs/PRICHYCENI-056.md).

> [0.55 – ruční rozmístění při otočení pásu](docs/ROZMISTENI-055.md).

> [0.54 – větší náhledy rozložení](docs/POROVNANI-054.md).

> [0.53 – svitek a dva průchody](docs/SVITEK-053.md).

> [0.52 – offline režim ve vývojové větvi](docs/OFFLINE-2E.md).

> [0.51 – nasazené rozhraní 2D](docs/VZHLED-2D.md).

> [0.50 – 2C, střižná síla v ustáleném zdvihu](docs/VYPOCTY-2C.md).

> [2B – volitelný čtecí přístup ke stříhání](docs/MODULY-2B.md).

> [0.49 – oprava 2A-03 a kontrola příloh](docs/REGRESE-049.md).

> [0.48 – krátký postup s obrázky](docs/REGRESE-048.md).

> [0.47 – zapadající řady a otočení pásu](docs/REGRESE-047.md).

 > [Historie testů 2A](docs/REGRESE-2A.md).

> [Aktuální audit](docs/AUDIT-0.md) · [Evidence a plán](docs/PLAN.md) · [Ověření 0.46](docs/REGRESE-046.md). Níže je ponechána starší evidence.

# Evidence požadavků TECHNOLOG 0.34

Čísla navazují na [REQUIREMENTS.md](REQUIREMENTS.md). „rozpracováno“ znamená, že zbývá implementace nebo akceptační test. Sloupec ověření rozlišuje čtení kódu od scénářů automatické regrese v test.cjs. Testy příkladů nedokládají výrobní bezpečnost.

| Bod | Stav | Skutečná funkce a ověření | Zbývá |
|---|---|---|---|
| 01 | rozpracováno | Jeden vstup, oddělené skripty, odstraněné přepisy renderu, verze v Gitu. Regrese před a po rozdělení | Pokrytí všech okrajových stavů |
| 02 | rozpracováno | Technologické podklady a výukový režim, ověřen výstup PDF | Přejímka školou a technologem |
| 03 | rozpracováno | Chromium na Linuxu, test šířky 390 px, lokální skripty bez AI | Windows, fyzický Android, tablet a desktopový obal |
| 04 | rozpracováno | Sdílené skripty stavu, geometrie, CAD, projektů a výuky. Kontrola struktury | Izolovat zbývající globální stav a otestovat předávání dalším modulům. Ostatní moduly dosud nevznikly |
| 05 | rozpracováno | Devět sekcí, společný cyklus a operace, panel vlastností. Test průchodu sekcemi | Kontextové nabídky, úplná práce dotykem |
| 06 | rozpracováno | ZIP .tech, data a originály, identifikace, zálohy IndexedDB, otevření a stažení. Ověřen návrat DXF po přenosu a zápis i obnova zálohy a syntetická migrace 30 | Skutečný pád, více zařízení, historické soubory 10/26/27, úplné revize a nezávislá oprávnění. Některé zkratky rezervuje prohlížeč |
| 07 | rozpracováno | DXF LINE, ARC, LWPOLYLINE, CIRCLE a přímá drážka dle §59. Jedna síť STEP/IGES, výběr rovinné plochy. Test krychlí a jednoduchého profilu s otvorem. SLDPRT je příloha | Obecné vnitřní obrysy, elipsy, spline, úplná metadata a ovládání pohledu. Nativní SolidWorks, sestavy a výkresy, DWG, FCStd a SVG bez ověřeného importu |
| 08 | implementováno a otestováno | Kontrola kódu a měření. Editor mění polohu celého dílu, nikoli tvar | Další možnosti výběru hran patří do 07 |
| 09 | rozpracováno | Materiálové karty projektu s vlastním zdrojem, přímá pevnost ve střihu nebo označený odhad. Test uložení a výběru karty, prázdný materiál | Ověřené školní tabulky, doporučení podle tloušťky, zdroje jednotlivých vlastností |
| 10 | rozpracováno | Orientace, ořez, prořez, konce, tři režimy, odhad svitku. Test pásu a tabule | Válcování jako omezení, přesný rozběh a doběh, fyzické ověření svitku |
| 11 | rozpracováno | Tři geometrické návrhy, posun a otočení druhé řady. Test dvouřadé geometrie | Ověřeno otočení obrysů i otvorů, fáze a chybná poloha na konečném pásu. Otočený pás je předběžný. Chybí fyzická registrace a úplná kontrola nosného pásu. Víceřadá automatika a vynechávání dalších kroků |
| 12 | rozpracováno | Kontrola polygonů a sousedních period, jemnější dvouřadé hledání s průběhem a zastavením, krok od 0,1°. Test neklesajícího skóre | Profilování velkých modelů, více poloh a různé úhly řad. Bez záruky globálního optima |
| 13 | rozpracováno | Náhledy, úhly, hodnocení, počty, průchody a omezení počtem střižníků. Ruční kopie oddělená od automatických variant | Vícekriteriální pořadí a úplná historie porovnání |
| 14 | rozpracováno | Skupinový výběr a přesun, živá mezera, ruční skupina, kopie, zámky, souřadnice, rotační úchyt, posun pohledu, zoom, zvýraznění vad. Regrese tažení, kolize, historie, rotačního úchytu a zoomu | Přesná přichycení libovolných hran, živé kóty |
| 15 | rozpracováno | Automatická šířka a perioda, opakování skupiny, rozměry a odvozený krok. Test dvou totožných kopií za sebou | Přímá volba libovolného technologického kroku. Náhled má limit 500 skupin a u svitku 12 |
| 16 | rozpracováno | Jedna řízená vazba na díl, potlačení a odebrání. Test úhlů, vzdálenosti, zarovnání, okraje, cyklu a undo | Souosost, tečnost, více vazeb, optimalizace vázané soustavy. Přerovnání s vazbami je zablokované |
| 17 | rozpracováno | Ruční hodnoty a vzdálenosti polygonů. Kontrola kolize. Dotyk zakázán i pro nulový můstek | Tabulky a samostatná operace společné hrany |
| 18 | rozpracováno | Čistá plocha, skutečná šířka pásu, plná tabule, perioda svitku, rozpad odpadů. Regrese využití | Oddělení ztrát při rozběhu, validace rozkladu pro nestandardní tvary |
| 19 | rozpracováno | Výchozí jeden kus, vyšší počet vyžaduje změnu limitu. Test kroku, dvou střižníků a výsledné síly | Neperiodické posloupnosti a více průchodů |
| 20 | rozpracováno | Postupový model, díl bez otvorů má jednu stanici. Test cyklu | Sloučený a sdružený model a terminologie školy |
| 21 | rozpracováno | Rozdělení kruhových otvorů a drážek před obrysem, volné stanice, posun působiště, historie. Test přesunu otvoru a chybějícího děrování | Libovolné vnitřní operace, nezávislé přiřazení pro každý nástroj. Nejvýše 12 stanic před obrysem |
| 22 | rozpracováno | Obdélníkový ostřih na jedné nebo obou stranách, odpad, zářez, pevný doraz, síly a těžiště. Test délky a blokace | Obecný tvar a katalog. Model předpokládá volnou přední hranu a ustálený zdvih |
| 23 | rozpracováno | Počet bočních dorazů závisí na stanicích, při ostřihu pevný doraz. Test rozběhu | Samočinná volba přechodu na otvor a nekonečný provoz |
| 24 | rozpracováno | Boční, spodní a pevný model v půdorysu. Test kontaktů | Vedení, prostorové pohyby, mechanika pružiny a skutečné zdvihy |
| 25 | rozpracováno | Výběr, přidání, odebrání, přichycení, průměr a časové akce. Pevný doraz generuje ostřih | Přímý přesun a plný panel parametrů včetně potlačení |
| 26 | rozpracováno | Kruhové otvory a přímé drážky, nominální posun na levou stěnu při posuvu +X, mezní průměry, vůle. Test posunu, předčasného zasunutí a nadměrného průměru | Obecné profily a úplná toleranční analýza |
| 27 | rozpracováno | Přímý soustředný hledáček, ověření existence otvoru. Test soustřednosti | Nepřímý hledáček a pomocná operace. |
| 28 | rozpracováno | Přehrání předchozích stavů po vložení čepu, test kolize při rozběhu | Úplná prostorová kontrola a všechny kontaktní plochy |
| 29 | rozpracováno | Půdorys, krokování, rychlost, pokračování po pauze | Spojitá kinematika jednotlivých prvků |
| 30 | rozpracováno | Uložení posloupnosti a přehrání akcí | Ověření všech nestandardních sekvencí |
| 31 | rozpracováno | Ft a F po hranách, test §59 | Nestejný záběr hran |
| 32 | rozpracováno | Samostatné součinitele, ruční volba při 5 mm otestována | Ověření školní metodiky |
| 33 | rozpracováno | Test práce i stavu bez dráhy | Ověření dráhy pro reálný lis |
| 34 | rozpracováno | Souřadnice, momenty, graf a stopka, test rozběhu i přesunu otvoru | Propojení s libovolnou sekvencí cyklu |
| 35 | rozpracováno | Celková a radiální vůle, test 0,075 mm | Ověřené tabulky |
| 36 | rozpracováno | Jmenovité průměry děrování | Odchylky a obecné profily |
| 37 | rozpracováno | Ruční tolerance | Úplný rozbor mezních rozměrů |
| 38 | rozpracováno | Tlak a Eulerův model kruhu, test obou průměrů | Uložení, otlačení desky a nekruhové průřezy |
| 39 | rozpracováno | Jmenovitý otvor střižnice | Tloušťka, materiál, fazetka a odpad |
| 40 | rozpracováno | Průměr a volná délka | Skladba délky, materiál a vedení |
| 41 | rozpracováno | Mezera z šířky a vůle | Dimenzování lišt |
| 42 | rozpracováno | Návrh polohy stopky | Desky, vedení a podpěry |
| 43 | implementováno a otestováno | Kontrola rozsahu výstupů, bez automatické sestavy | Zachovat hranici |
| 44 | nezahájeno | K dispozici jsou vstupy síly a práce | Databáze lisů a posouzení stroje |
| 45 | rozpracováno | Vzorce, dosazení, jednotky a protokol | Výklad všech mezivýsledků |
| 46 | rozpracováno | Výukový režim, test omezení exportu | Důvěryhodné oddělení rolí |
| 47 | rozpracováno | Odpovědi s tolerancí | Přenos studentských hodnot do dalších výpočtů |
| 48 | rozpracováno | Lokální volby učitele | Chráněná práva k jednotlivým krokům |
| 49 | rozpracováno | Přílohy, metadata a filtr, ověřen přenos | Kontrola věrohodnosti zdrojů |
| 50 | blokováno chybějícím podkladem | Dostupný text zadání | Tváření za studena.ppt, Strojnické tabulky Leinweber/Vávra, školní technické kreslení, tabulky můstků, okrajových odpadů a normalizovaných ostřihovačů |
| 51 | rozpracováno | Výběr částí a stavů | Úplné pokrytí všech výkresů |
| 52 | rozpracováno | Test samostatného tisku návrhu do PDF | Kontrola kót a stránkování rozsáhlých projektů |
| 53 | rozpracováno | Test tisku výpočtů do PDF | Úplný protokol všech kontrol |
| 54 | rozpracováno | Schémata a rozměry | Ověřená pravidla kreslení a měřítko tisku |
| 55 | rozpracováno | SVG, CSV a DXF, zpětný import drážky | Další formáty a kontrola v externím CAD |
| 56 | nezahájeno | Vyhrazeno pro tažení | Model přístřihu a přenos |
| 57 | nezahájeno | Vyhrazeno pro ohýbání | Model ohybu |
| 58 | nezahájeno | Vyhrazeno pro obrábění | Model obrábění |
| 59 | rozpracováno | Sedm hodnot odpovídá DXF vytvořenému ze souřadnic | Porovnat s původním souborem po dodání |
| 60 | rozpracováno | Regrese v test.cjs | Fyzická zařízení, úplná matice §60 a uživatelská přejímka |
| 61 | rozpracováno | Dokumenty, testy a evidence 64 oddílů | Testy jednotlivých zbývajících podbodů |
| 62 | rozpracováno | Proběhl audit a dílčí práce v etapách 1–7 | Uzavřít etapy dle akceptace |
| 63 | rozpracováno | Referenční průchod v Chromiu | Úplná přejímka učitelem a studentem |
| 64 | rozpracováno | Změny editoru a těžiště v Gitu | Dokončení otevřených funkcí |

## Zjednodušení pro studenty 0.33

- §5, 7 a 9. Sedm kroků s kontrolou vstupů. Test výběru souboru a ukázkového materiálu. Schází ověřené karty dalších materiálů.
- §10–15. Automatická šířka polotovaru podle skupiny, náhledy a hledání pro jeden průchod s limitem kusů. Otočení pásu zůstává samostatný orientační návrh.
- §22–30. Volba ostřihovače v plánu, pravý panel, zvýraznění čela a otvorů. Otestované přetažení bočního dorazu a odstranění. Pevný doraz je odvozen z ostřihovače.
- §45, 50–53. Souhrn, rozbalení vzorců a tisk obrázků. Chybí prezentace pro ověření školních výpočtů.

## 0.34 · §5, 14, 25, 28–30 · rozpracováno
Regrese v Chromiu pokrývá obě polohy vložení, otočení, návrat, výběr dorazu, změnu časování, blokovaný posuv, opravu a zachování polohy po přepnutí záložky. Kontroly zůstávají půdorysné.

## Sjednocené editory 0.36

Tato aktualizace má v případě změny přednost před historickými záznamy. Čísla D odpovídají doplnění za §64.

| ID | Stav | Ověřený rozsah a zbývající práce |
|---|---|---|
| D1 | rozpracováno | Výchozí zdroj 0.28. Starší verze nebyly v dostupné historii nalezeny. Nové ovládání vzniklo podle popisu. |
| D2 | rozpracováno | Osm ikon, materiál v projektu. Test emulovaného dotyku, fyzická zařízení čekají. |
| D3 | rozpracováno | Porovnání, otočení skutečného pásu a geometrické přehrání obou průchodů. Druhé ustavení dorazy, nosnost zbytku a spojitý vícestaniční cyklus druhého průchodu nejsou ověřeny. Doporučení vybírá z jednoho průchodu podle limitu. |
| D4–5 | rozpracováno | Myš, emulovaný dotyk, historie, pole do 100 prvků, zámek, souřadnice, krok a perioda. Přichycení hran používá obálky a osy, nikoli libovolné body křivek. Náhled do 500 skupin, u svitku 12. |
| D6 | rozpracováno | Výběr hran pro úhel 0° a 90°, další vazby přes panel. Jedna řízená vazba na díl. Souosost a tečnost jen mezi kruhovými otvory, mohou vést k neplatnému překrytí. Můstek odmítá zakázaný pohyb. |
| D7 | rozpracováno | Živá mezera, okraj, počet kusů a využití. Červeně celé neplatné díly, chybí přesné označení dvojice kritických bodů. Moje varianty ukládají rozložení se společným materiálem projektu. |
| D8 | rozpracováno | Řazení děrovacích stanic, poslední odděluje obrys. Chybí obecné vnitřní kontury a rozdílné operace jednotlivých řad. |
| D9–10 | rozpracováno | Ruční a automatické dorazy, přesun pohyblivých prvků, rozměry, řez pružiny. Pevný se váže na zářez, nelze ho volně táhnout. Směry, výchozí stav a ovládání určuje model. Délka čepu není ověřena ve 3D. |
| D11–12 | rozpracováno | Boční podle stanic, pevný s ostřihem, hledání pružinového vyžaduje vůli. Kruhy, přímé drážky, náběžná svislá stěna již vystřiženého obrysu. Neřeší obecný nepravidelný otvor ani všechny systémy ustáleného podávání. |
| D13–14 | rozpracováno | Půdorys dorazů, vzájemný překryv, střižníky, průchod pásu, ostřih, historie otvorů a blokace animace. Neověřeny otvory střižnice s vůlí, lišty, objem vedení a pružin, oddělený výrobek a odpad při pádu. Bez prostorového modelu a bez potvrzení bezpečnosti. |
| D15 | rozpracováno | Časy akcí, rychlost, pořadí a doraz. Ustavení je podmínka střihu, návrat není samostatná akce. Posuv o technologický krok. |
| D16 | rozpracováno | Vlastní obdélníkový ostřih A × B. A rovno kroku. Normalizované rozměry blokovány chybějící tabulkou. |
| D17 | rozpracováno | Test hodnot §59 a změny grafu po přesunu střižníku. Výpočet vychází z pravidelného rozběhu, nezohledňuje libovolně upravenou historii zásahů. |
| D18–19 | rozpracováno | Zachování ručního cyklu s výzvou k ověření, potvrzení změny typu ostřihu, ZIP s časy a vlastnostmi. SVG 1:1, PDF s obrázky. Úplné normové kótování chybí. |
| D20–21 | rozpracováno | Testy v Chromiu na Linuxu, viz TESTING.md. Windows, skutečný telefon a školní přejímka čekají. |

## 0.37 · D3, D8, D14 a D17 · rozpracováno

Přibyla samostatná čtvrtá strategie pro dvě řady po jednom průchodu na řadu. Kontrola ověřuje transformaci celého pásu, stejný nástroj, podélné okraje, souvislou mezeru mezi řadami a konce period. Pro svitek se musí nejprve určit konečný pás. Ostřih s druhým průchodem není podporován. První řada zůstává po otočení viditelná ve schématu. Kontrola dorazů dosud nesimuluje jejich kontakty s odpadem po prvním průchodu. Počet udává geometricky dostupné polohy, nikoli garantovaný výnos při rozběhu a doběhu.
Regrese výpočtů v JavaScriptu ověřila sílu a těžiště pro pět úhlů, oba režimy dvojice, chybnou registraci a náhledy. Úplná regrese v Chromiu pro toto vydání nebyla dostupná.

## 0.38 · D3 a D14 · rozpracováno
Časová simulace v JavaScriptu ověřila průchod oběma řadami, pauzu při 90°, otočení o 180°, zachování výřezů, restart, kolizi a jednořadý režim. Po konci zadané posloupnosti zobrazuje přehled zbylé geometrické polohy zrychleně. Neověřuje dodatečné zdvihy, manipulaci mimo nástroj ani bezpečnost druhého ustavení. Nový test v Chromiu dosud nebylo možné spustit.
