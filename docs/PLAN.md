# TECHNOLOG · plán ke schválení

[Originál včetně úvodních pokynů](TECHNOLOG_kompletni_zadani.txt) · [Rozsah](01_MASTER_SPECIFIKACE.md) · [Architektura](02_ARCHITEKTURA.md) · [Pořadí](03_ROADMAP.md) · [Pravidla](04_PRAVIDLA_VYVOJE_A_TESTOVANI.md) · [Audit](AUDIT-0.md) · [Regrese](REGRESE-046.md) · [Evidence stříhání](../STATUS.md)

Platí všechny požadavky originálu, včetně dílčích funkcí v odstavcích. Rozsah níže je evidence práce a přejímky. Čísla řádků odkazují na neměnnou přílohu. Každý požadavek bez konkrétního důkazu zůstává otevřený. Při dalším plnění rozdělit příslušný řádek na jednotlivé scénáře s ID, zdrojem, testem, výsledkem, omezením a SHA, zbytek ponechat otevřený. Při změně zadání zachovat původní revizi.

## Evidence a malé dodávky

Každé písmeno představuje samostatně vratnou dodávku s testem uvedeným ve stejném řádku. Stav R znamená rozpracováno, N dosud neimplementováno, V ověřeno v uvedeném rozsahu. Platí také samostatná evidence starších požadavků v STATUS.md. Rozhraní, témata a překlady nebyly měněny.

| Etapa, řádky TXT | Stav | Dodávky a minimální kontrola |
|---|---|---|
| 0, 1–5 | V | Audit 5a77c89 a zálohy. Porovnat vzdálené větve, HTTP, tagy, lokální diff a původní chybu. |
| 1, 14–15 | V pro šířku | e406e86, viz REGRESE-046. Nasazeno na gh-pages v 2e4c3ff. Celý modul zůstává R. |
| 2, 8–12 a 76–90 | R | A a B ověřeny pro archiv v32 a modul cutting. C samostatný výpočet. D české klíče, motivy a dostupnost. [E lokální PWA ověřena v Chromiu](OFFLINE-2E.md). Podrobnosti níže. |
| 3, 88–97 | R | A jednotný záznam a první doložená materiálová karta včetně licence. B editace, kopie a historie bez přepisu originálu. C CSV, pak XLSX s náhledem, jednotkami a duplicitami. D archiv knihovny, snapshot a graf závislostí. E migrovat kopii starého projektu, obnovit po chybě zápisu. Aktualizace knihovny nesmí změnit starý výpočet. |
| 4, 14–15 | R | A schválit školní referenční výpočty a nezávisle zkontrolovat síly, vůli, souřadnice a práci. B označit nejisté vstupy a chybějící tabulky. C prověřit vynechání kroků, více řad, soudržnost a společnou hranu na kladném i záporném případě. D ověřit náběh, doběh, kolize a druhé ustavení se skutečnými nástroji. E porovnat každý zdvih s výpočtem a výkresem v protokolu. |
| 5, 59–60 a 68–69 | N | A mezní rozměry a pole ISO 286 na hranici rozsahu. B výběr uložení a lisovaný spoj s kontrolou předpokladů. C průřez, statika a nosník se součtem reakcí. D části strojů po skupinách dle §12, přímý i inverzní příklad a zpětná kontrola. |
| 6, 17–18 | R jen plech | A porovnat dodaný povrch a toleranční pole s požadavkem. B přídavky, sortiment a zbytky s bilancí hmotnosti. C pásová pila s měřeným prořezem a úhlovým řezem. D upichování s upínacím zbytkem. E další dělení jednotlivě s porovnáním série a skutečné spotřeby. |
| 7, 20–24 a 85 | R jen import | A přesnost ploch a revize na referenčním STEP/DXF. B L ohyb s ruční kontrolou BA, dále více ohybů a kolize. C kalibrace podle měření. D rotační tažení kontrolou ploch, pak jednotlivé tahy a lis. E předat rozvin a přístřih do stříhání bez změny originálu. |
| 8A, 32–37 | N | Polotovar a cílové plochy, samostatně podélné soustružení, hrubování a dokončení, následně přeupnutí. Každý průchod musí změnit geometrii o správný úběr, ověřit čas a náčrt. |
| 8B, 38–40 | N | Frézování čela, následně kapsy a další strategie. Ručně ověřit skutečnou dráhu, hloubkové i boční průchody a přístupnost. |
| 8C, 41–43 | N | Vrtání, vystružování, vyvrtávání a závity samostatně. Porovnat hloubku špičky a válce, výběhy a kalibr. |
| 8D, 44–46 | N | Broušení. Porovnat nový a opotřebený kotouč, nepřekročit nižší z limitů stroje a kotouče. |
| 8E, 47–49 | N | Dělení, poté ozubení. Test nemožného dělení, roztečí otvorů, profilu a správné katalogové frézy. |
| 8F, 50–52 | N | Pro každou operaci přidat ověřený stroj, kompatibilní sestavu a řezná data. Porovnat teoretické a skutečné otáčky, čas kusu a dávky. Návodka má náčrt každého mezistavu. |
| 9A, 59–60 | N | Řetězce min/max, později statistická metoda a prostorové případy. GPS podle ověřeného vydání, test nepřípustné značky i přípustné základny. |
| 9B, 62–64 | N | Inventář měřidel, potom nejistoty a rozhodnutí včetně nerozhodného případu. Samostatně měřicí metody, drsnost a statistika na referenčním souboru. |
| 9C, 65–67 | N | GO/NO GO, tolerance a opotřebení, později funkční kalibr. Porovnat nový a provozní kalibr s ověřeným předpisem. |
| 10, 26–28 | N | Výkovek, předkovek, dutina a ostřih odděleně. Kontrola objemové bilance, přídavků, síly a práce. Čeká na podklady. |
| 11, 29–31 | N | Materiálový stav a cyklus, vsázka, prohřátí jádra, přesun a lázeň. Ověřit limity pece a porovnat měřený průběh s modelem. |
| 12, 53–58 | N | A parametrický spoj a sled svarů bez CAD. B pWPS, spotřeba a příkon, bez zatížení nevydat pevnostní verdikt. C ustavení a upnutí, ověřit stupně volnosti a rovnováhu. |
| 13, 71–75 | R jen dílčí výstupy | A cena kusu a série s neznámou sazbou. B bod zvratu a kapacita. C šablony s náhledem a přenosem. D samostatné testy všech formátů §14 včetně vzorců XLSX, tisku a zpětného importu skutečně vytvořené geometrie. |
| 14, 94–97 | N | Postupně volitelný účet, konflikty synchronizace, moderace sdílení, AI se souhlasem bez klíčů v exportu a překlady. Zopakovat práci bez sítě, účtu a AI. |
| Průběžně, 98–132 | R | Ke každé části zdroj, nápověda, negativní případ, nezávislý výpočet, UI desktop i dotyk, archiv, diff, samostatný commit, postup návratu a souhlas před další etapou. |

## Ochrana stříhání a plán nejbližší etapy

2A ověřena po opravě 2A-03. [Původní testy](REGRESE-2A.md) a [ověření opravy](REGRESE-049.md).

1. Na kopii tagu backup/technolog-0.46 zachytit geometrické vstupy, počty kusů, odpad, stanice, akce, první a ustálené síly ze vzoru §59. Referenční výsledky přepočítat nezávisle podle CALCULATIONS.md. Porovnat i nulové a neplatné vstupy, dvě řady, zámky, ruční dorazy a příliš malý můstek.
2. Přidat malé licenčně čisté archivy v32 s původní i automatickou šířkou a anonymní starší projekty podle dostupnosti. Porovnat po otevření, uložení a opětovném otevření souřadnice, orientace, ID, zdroje, geometrii, originální přílohy, vlastní karty, ruční časování a výsledky. Nepoužívat školní soubory v Gitu bez oprávnění.
3. Přijmout při shodě diskrétních hodnot a příloh, číselných tolerancích podle TESTING.md, bez změny originálu a při průchodu obou sad v čistém profilu včetně mobilu na výšku i na šířku. Zaznamenat prostředí, očekávání a odchylky. Chybný původní výsledek evidovat jako rozpor, nezafixovat ho jako správný. Při odchylce zastavit další přesun. Návrat odebráním jediného testovacího commitu.

2B schválena a ověřena. [Rozhraní, test a návrat](MODULY-2B.md). [2C ověřena pro střižnou sílu](VYPOCTY-2C.md). [2D nasazena](VZHLED-2D.md) v 8d126aa.

- **2B** Připojit stávající stříhání pod identifikátorem cutting jako první modul. Ponechat index.html, pořadí skriptů, původní navigaci, adresy a načítání .tech. Čtecí adaptér dostane kopii projectData(), bez zápisu zpět. Volitelný vstup vypnout přepínačem bez migrace. Ověřit shodu se snímky 2A.
- **2C** Na jedné ověřené veličině vrátit vstupy, jednotky, postup, předpoklady, verzi metody, zdroj, výsledek a stav. Starý výpočet ponechat autoritativní do porovnání. Při neshodě zobrazit příčinu, zachovat revizi. Převody zavádět po jednotlivých výpočtech.
- **2D** Oddělit české texty a motiv společného rámce. Grafit a tlumená oranžová, světlý a systémový režim, světlé výkresy, kontrast, klávesnice a dotyk. Test bez přetečení a beze změny geometrie i tisku. Bez prázdných položek jiných modulů.
- **2E** Offline start z lokálních dat, verzovaná cache. Otestovat výpadek při aktualizaci, nedostatek místa, obnovu a návrat ke staré cache bez vymazání IndexedDB.
- **3 a dále** Zápisy jen do nové revize po potvrzení. Společná geometrie drží originál, polotovar a mezistavy. Operace odkazuje na revize, knihovní záznamy a vstupní stav materiálu. Přenos rozvinu vytvoří novou variantu s původem a jednotkami. Změna zdroje označí závislosti za zastaralé, nepřepíše ruční práci. Každý modul vlastní algoritmy, sdílí knihovnu, jednotky, projekty a výstupy. Verzi schématu zvýšit až s otestovaným převodem na kopii.

## Rozpory a zdroje

Dřívější zákaz skicáře ve stříhání a nový požadavek ruční geometrie vyžadují rozhodnutí. Navrhuji zachovat neměnný import a ruční obrys jako samostatný vstup nové revize. Starší světlý vzhled zůstává do přijetí 2D. Starší požadavky na protlačování a další technologie zůstávají v evidenci bez přiděleného termínu. Slévárenství je mimo rozsah, odlitek pouze vstup. Povrchové úpravy jen ručně. FEM, CAM a konstrukční CAD se nyní nevyvíjejí.

Pro etapu 4 potřebujeme školní metodiku stříhání s čísly snímků, rozlišením celkové a jednostranné vůle, tabulky můstků, okrajů, ostřihovačů a materiálové listy. Prezentaci Tváření za studena se nepodařilo ověřit. Čiviš (2019), s. 36 a 38, vyžaduje kontrolu počtu otvorů a převodu N·mm na J. Nepřebírat jeho výsledky jako normu. Pro 5 a 9 ověřit vydání ISO ze sekcí 10 a 11, předpisy kalibrů a rozhodovací pravidla. Pro 10 doložit metodiky výkovků, ČSN 42 9030 a EN 10243 jsou pouze kandidáti. Pro ostatní etapy získat vydání, tabulku, licenci, platnost pro stav a rozměr i kontrolní příklad výrobce nebo školy. Chybějící hodnotu nikdy nezaměňovat za nulu.
