# Evidence požadavků TECHNOLOG 0.31

Čísla navazují na [REQUIREMENTS.md](REQUIREMENTS.md). „Částečně“ znamená, že zbývá implementace nebo akceptační test. Sloupec ověření rozlišuje čtení kódu od scénářů automatické regrese v test.cjs. Testy příkladů nedokládají výrobní bezpečnost.

| Bod | Stav | Skutečná funkce a ověření | Zbývá |
|---|---|---|---|
| 01 | Částečně | Jeden vstup, oddělené skripty, odstraněné přepisy renderu, verze v Gitu. Regrese před a po rozdělení | Pokrytí všech okrajových stavů |
| 02 | Částečně | Technologické podklady a výukový režim, ověřen výstup PDF | Přejímka školou a technologem |
| 03 | Částečně | Chromium na Linuxu, test šířky 390 px, lokální skripty bez AI | Windows, fyzický Android, tablet a desktopový obal |
| 04 | Částečně | Sdílené skripty stavu, geometrie, CAD, projektů a výuky. Kontrola struktury | Izolovat zbývající globální stav a otestovat předávání dalším modulům. Ostatní moduly dosud nevznikly |
| 05 | Částečně | Devět sekcí, společný cyklus a operace, panel vlastností. Test průchodu sekcemi | Kontextové nabídky, úplná práce dotykem |
| 06 | Částečně | ZIP .tech, data a originály, identifikace, zálohy IndexedDB, otevření a stažení. Ověřen návrat DXF po přenosu a zápis i obnova zálohy a syntetická migrace 30 | Skutečný pád, více zařízení, historické soubory 10/26/27, úplné revize a nezávislá oprávnění. Některé zkratky rezervuje prohlížeč |
| 07 | Částečně | DXF LINE, ARC, LWPOLYLINE, CIRCLE. Jedna síť STEP/IGES, výběr rovinné plochy. Test krychlí a jednoduchého profilu s otvorem. SLDPRT je příloha | Obecné vnitřní obrysy, drážky, elipsy, spline, úplná metadata a ovládání pohledu. Nativní SolidWorks, sestavy a výkresy, DWG, FCStd a SVG bez ověřeného importu |
| 08 | Splněna hranice modulu | Kontrola kódu a měření. Editor mění polohu celého dílu, nikoli tvar | Další možnosti výběru hran patří do 07 |
| 09 | Částečně | Materiálové karty projektu s vlastním zdrojem, přímá pevnost ve střihu nebo označený odhad. Test uložení a výběru karty, prázdný materiál | Ověřené školní tabulky, doporučení podle tloušťky, zdroje jednotlivých vlastností |
| 10 | Částečně | Orientace, ořez, prořez, konce, tři režimy, odhad svitku. Test pásu a tabule | Válcování jako omezení, přesný rozběh a doběh, fyzické ověření svitku |
| 11 | Částečně | Tři geometrické návrhy, posun a otočení druhé řady. Test dvouřadé geometrie | Ověřeno otočení obrysů i otvorů, fáze a chybná poloha na konečném pásu. Otočený pás je předběžný. Chybí fyzická registrace a úplná kontrola nosného pásu. Víceřadá automatika a vynechávání dalších kroků |
| 12 | Částečně | Kontrola polygonů a sousedních period, jemnější dvouřadé hledání s průběhem a zastavením, krok od 0,1°. Test neklesajícího skóre | Profilování velkých modelů, více poloh a různé úhly řad. Bez záruky globálního optima |
| 13 | Částečně | Náhledy, úhly, hodnocení, počty, průchody a omezení počtem střižníků. Ruční kopie oddělená od automatických variant | Vícekriteriální pořadí a úplná historie porovnání |
| 14 | Částečně | Ruční skupina, kopie, zámky, souřadnice, rotační úchyt, posun pohledu, zoom, zvýraznění vad. Regrese tažení, kolize, historie, rotačního úchytu a zoomu | Vícenásobný výběr, přesná přichycení libovolných hran, živé kóty |
| 15 | Částečně | Opakování skupiny, rozměry a odvozený krok. Test dvou totožných kopií za sebou | Přímá volba libovolného technologického kroku. Náhled má limit 500 skupin a u svitku 12 |
| 16 | Částečně | Jedna řízená vazba na díl, potlačení a odebrání. Test úhlů, vzdálenosti, zarovnání, okraje, cyklu a undo | Souosost, tečnost, více vazeb, optimalizace vázané soustavy. Přerovnání s vazbami je zablokované |
| 17 | Částečně | Ruční hodnoty a vzdálenosti polygonů. Kontrola kolize. Dotyk zakázán i pro nulový můstek | Tabulky a samostatná operace společné hrany |
| 18 | Částečně | Čistá plocha, skutečná šířka pásu, plná tabule, perioda svitku, rozpad odpadů. Regrese využití | Oddělení ztrát při rozběhu, validace rozkladu pro nestandardní tvary |
| 19 | Částečně | Výchozí jeden kus, vyšší počet vyžaduje změnu limitu. Test kroku, dvou střižníků a výsledné síly | Neperiodické posloupnosti a více průchodů |
| 20 | Částečně | Postupový model, díl bez otvorů má jednu stanici. Test cyklu | Sloučený a sdružený model a terminologie školy |
| 21 | Částečně | Rozdělení kruhových otvorů před obrysem, volné stanice, posun působiště, historie. Test přesunu otvoru a chybějícího děrování | Libovolné vnitřní operace, nezávislé přiřazení pro každý nástroj. Nejvýše 12 stanic před obrysem |
| 22 | Částečně | Obdélníkový ostřih na jedné nebo obou stranách, odpad, zářez, pevný doraz, síly a těžiště. Test délky a blokace | Obecný tvar a katalog. Model předpokládá volnou přední hranu a ustálený zdvih |
| 23 | Částečně | Počet bočních dorazů závisí na stanicích, při ostřihu pevný doraz. Test rozběhu | Samočinná volba přechodu na otvor a nekonečný provoz |
| 24 | Částečně | Boční, spodní a pevný model v půdorysu. Test kontaktů | Vedení, prostorové pohyby, mechanika pružiny a skutečné zdvihy |
| 25 | Částečně | Výběr, přidání, odebrání, přichycení, průměr a časové akce. Pevný doraz generuje ostřih | Přímý přesun a plný panel parametrů včetně potlačení |
| 26 | Částečně | Kruhové otvory, nominální posun na levou stěnu při posuvu +X, mezní průměry, vůle. Test posunu, předčasného zasunutí a nadměrného průměru | Drážky, obecné profily a úplná toleranční analýza |
| 27 | Částečně | Přímý soustředný hledáček, ověření existence otvoru. Test soustřednosti | Nepřímý hledáček a pomocná operace. Dodaný text končí uprostřed bodu |
| Dřívější zadání | Částečně | Výpočty, síly, pevnostní model, místní procvičování a tisk. Regrese studentské odpovědi a A4 PDF | Ověřená metodika, lis, plné kótování, prostorové kolize, oddělené role a dvojice PDF |
