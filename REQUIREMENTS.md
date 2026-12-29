> Doplnění stříhání v [zadání výpočtů](docs/ZADANI-VYSTRIHOVANI.md) a [evidenci 0.58](docs/KONTROLY-058.md).

> Hlavní dlouhodobé zadání je v [úplném TXT](docs/TECHNOLOG_kompletni_zadani.txt). [Evidence a plán](docs/PLAN.md) rozlišují cíle od hotových funkcí. Níže zůstávají podrobnosti stříhání včetně historických požadavků. Rozpory vyžadují výslovné rozhodnutí.

# TECHNOLOG – komplexní specifikace aplikace pro Codex

## 1. Hlavní instrukce pro vývoj
Pracuj v repozitáři neupauerfilip/TECHNOLOG. Verze 0.28 je rozpracovaný základ. Analyzuj existující kód, zachovej funkční části, odstraň duplicity a demonstrace. Nevytvářej nové nezávislé HTML prototypy. Vybuduj modulární architekturu, aktualizuj REQUIREMENTS.md, eviduj stav každého požadavku, testuj a ukládej změny v Git commitech. Tlačítko není implementace. Žádné fiktivní výsledky, neověřené normy ani vypouštění dříve dohodnutých funkcí. Priorita: stříhání.

## 2. Účel aplikace
Výuková a praktická technologická příprava strojírenské výroby pro SPŠ, učitele, technology a konstruktéry. Student řeší technologii, výpočty a funkční schémata v TECHNOLOGU, vlastní konstrukci nástroje samostatně v SolidWorks. Neautomatizovat kompletní konstrukci.

## 3. Technické požadavky
Windows primárně, prohlížeč, responzivní Android/tablety, budoucí desktopová aplikace. Čeština, metrické jednotky, offline a lokální projekty, bez povinného placeného API nebo dalších licencí. Deterministické výpočty, geometrická/matematická/evoluční optimalizace. Zvaž OpenCascade, FreeCAD jako jádro, ezdxf, Shapely, SciPy či webové alternativy. Volbu architektury zdůvodni, minimalizuj závislosti.

## 4. Modulární koncepce
Moduly stříhání, tažení, ohýbání, obrábění, polotovary, protlačování, kování, tepelné zpracování, výrobní postupy, volba nástrojů a řezných podmínek. Společný import CAD, materiály, normy, výpočty, projekty, dokumentace, oprávnění a výukový režim. Přenos výsledků mezi moduly, např. přístřih z tažení do stříhání. Nyní dokončit stříhání.

## 5. Uživatelské rozhraní
Inspirace SolidWorks, světlá šedá a jemná modrá, horní panel nástrojů, kontextové nabídky, vlastnosti vybraného objektu, velká pracovní plocha, jednoduché ikony. Sekce Projekt a výstřižek, Materiál a polotovar, Nástřihový plán, Pracovní operace, Pracovní cyklus a dorazy, Výpočty, Konstrukční parametry, Výstupy, Knihovna. Propojit operace, dorazy a animaci, neduplikovat obrazovky. Odstranit opakované velké okno Technologický postup. Ovládání myší, dotykem a tlačítky, nikoli chatbotem.

## 6. Projektové soubory
Přípona výhradně .tech, preferovaný dokumentovaný ZIP s JSON a přílohami. Uložit identifikaci, původní CAD, zpracovanou geometrii, materiál, tloušťku, rozměry, tolerance, polotovar, všechny automatické i ruční varianty, vazby, operace, střižníky, dorazy, ostřihovače, časovou posloupnost, výpočty, vstupy, zdroje, oprávnění, výsledky studenta, exportní nastavení, poznámky a revize. Nový/otevřít/uložit/uložit jako, autosave, obnova po pádu, poslední projekty, přenos, migrace starších verzí. Ctrl+N/O/S/Shift+S/P. Identifikace: student, třída, škola, úloha, číslo výkresu, datum, revize, poznámka.

## 7. Import CAD
DXF a STEP/STP prioritně a nezávisle na SolidWorks. Další SLDPRT, DWG, IGES, FCStd, SVG; prověř SLDASM a SLDDRW. Proprietární SolidWorks a ročníková nekompatibilita: preferuj nezávislé načtení, případně API instalovaného SolidWorks; podporu neoznačuj za hotovou bez testu. Získat vnější/vnitřní obrysy, kruhy, drážky, oblouky, rádiusy, elipsy, spline, rozměry, čistou a vnější plochu, jednotlivé a celkové délky střižných hran, dostupnou tloušťku, materiál a tolerance. U 3D vybrat rovinnou plochu. Kontrola uzavřenosti, duplicit, překřížení, neplatných kontur, jednotek, měřítka a klasifikace obrysů. Zoom, pan, otáčení pohledu, výběr hran, měření.

## 8. Bez CAD skicáře
Žádná změna tvaru výstřižku. Tvar vzniká v externím CAD. V TECHNOLOGU kontrola, měření, tolerance, výběr obrysů, posun a natočení celých dílů, nástřih a aktualizace reimportem. Vazby mezi tuhými výstřižky povoleny.

## 9. Materiálová databáze
Povinný materiál a tloušťka. ČSN, ověřený EN ekvivalent, Rm, Re, pevnost ve střihu, E, hustota, tažnost, kontrakce, stav, rozsah tlouštěk, doporučená vůle, můstky a okrajový odpad. Zdroj každé hodnoty, vlastní materiál a ruční vstupy. Změna přepočítá všechny závislosti a upozorní na nevyhovující parametry. Orientační hodnoty nejsou normové.

## 10. Polotovar
Tabule (např. 2000 × 1000 mm): dělení na pásy v obou orientacích, počet, šířka, délka, kusy z pásu i tabule, celkové využití, zbytky, ořez, ztráty dělením, směr válcování. Konečný pás: délka, volitelně pevná šířka, rozběh, začátek a konec, skutečné kusy. Nekonečný pás/svitek: periodické využití, při známé délce či hmotnosti i počet kusů.

## 11. Automatický nástřih
A: jednořadý, optimalizovat úhel, krok, šířku, polohy, můstky a využití. B: dvouřadý, zarovnané/posunuté/různě natočené řady včetně střídání 180°, volitelně více řad. C: skutečný dvouprůchodový nástřih, první průchod vynechává každý druhý nebo více kroků, celý pás se otočí o 180° ve své rovině a mezery se vystřihnou stejným nástrojem. Nezaměnit za střídavé natočení dílů. Ověřit transformaci pásu, shodu nástroje, ustavení a fázi druhého průchodu, existující otvory, můstky, nosný pás, kolize, začátek/konec a počet kusů. Neproveditelnost vysvětlit.

## 12. Optimalizační algoritmus
Skutečná geometrie, ne pouze bounding box. Překryvy, nejmenší vzdálenosti, můstky, okraje, úhel, X/Y, šířka, perioda, počet, koncové ztráty, realizovatelnost a složitost. NFP, polygonové vzdálenosti, prostorové indexy, hrubé až jemné hledání. Úhlový krok 0,1/1/5/10/15/30/45/90° nebo vlastní. Průběh a možnost zastavení. Neslibovat globální optimum bez důkazu.

## 13. Porovnání variant
Grafický náhled, šířka, krok, perioda, řady, úhly, můstky, kusy, využití, kusy na zdvih, průchody, omezení a složitost. Automaticky doporučit nejlepší podle kritéria, uživatel může zvolit jinou. Nezvyšovat zbytečně složitost kvůli úspoře. Uchovat původní automatickou variantu pro porovnání s ruční.

## 14. Ruční editor nástřihu – povinný
Od nuly i úprava automatického návrhu. Kliknutí, tažení myší/dotykem, plynulá rotace grafickým úchytem, přesné X/Y/úhel, přidání, odebrání, kopie, zámek, undo/redo, zoom/pan, vícenásobný výběr. Nastavení šířky, kroku, můstku, okraje, úhlového a posuvného kroku, počtu dílů ve skupině, řad, periody. Vypínatelné přichycení k mřížce, osám, hranám, bodům, okrajům a minimální vzdálenosti. Živý přepočet využití, vzdáleností, kolizí, můstků, šířky a kusů; zvýraznit chyby.

## 15. Parametrická opakující se skupina
Libovolný počet základních dílů, lineární pole jako v SolidWorks. Úprava jediného dílu se projeví ve všech instancích. Automatická/ruční perioda a šířka, detail skupiny a celý pás, kolize mezi skupinami. Perioda skupiny není nutně technologický krok.

## 16. Geometrické vazby
Výběr hran/bodů, rovnoběžnost, kolmost, úhel, vzdálenost, zarovnání, souosost, přípustná tečnost, minimální můstek, vzdálenost od okraje, pevná poloha. Vazby skutečně zachovat při tažení; editace, odstranění, potlačení, detekce rozporů a nadbytečnosti. Optimalizace respektuje vazby a zámky; částečná optimalizace bez změny koncepce.

## 17. Můstky, okraje a společná hrana
Doporučení dle materiálu, tloušťky, geometrie a školních tabulek, ručně nastavitelné. Skutečná minimální vzdálenost. Společná hrana jen při kompatibilní geometrii, odpovídající operaci a zachování funkčního pásu. Nulový můstek sám nestačí.

## 18. Využití materiálu
η = n × S / (B × L) × 100 %, n kusy, S čistá plocha, B šířka, L délka. U tabule celá tabule, u svitku perioda. Rozlišit užitečný materiál, odpad otvorů, mezi díly, okraje, začátek/konec, zbytek tabule a ostřihovač. Překryvy nezapočítávat.

## 19. Současně vyráběné kusy
Výchozí jeden hotový kus na zdvih po rozběhu, volitelně 2–4. Počet dílů skupiny není počet současných výstřižků. Upozornit, pokud dvě řady vyžadují dva obvodové střižníky. Nevytvářet automaticky osm současných kusů kvůli využití.

## 20. Typy nástrojů
Jednoduchý, postupový, sloučený a sdružený dle školní terminologie. Priorita postupový.

## 21. Pracovní operace
Od skutečného nástřihu odvodit děrování, další vnitřní a pomocné operace, nakonec vnější obrys. Výběr kontur, přiřazení stanic, přidání/odebrání, pořadí, prázdné kroky, rozdělení děrování a přesun střižníků. Ověřit otvory před oddělením dílu. Graficky stanice, střižníky, směr, vzdálenosti, krok, souřadnice, vznikající otvory, oddělené díly a odpad.

## 22. Ostřihovače
Volitelné, výchozí vypnuto; žádný/jednostranný/oboustranný. Poloha, rozměry, normalizované po dodání tabulek, vlastní geometrie. Krok, skutečný řez, zářez, odpad, pevný doraz, síla, působiště, těžiště a využití. Skutečná operace v cyklu.

## 23. Automatický systém dorazů
Počet, typ, poloha dle geometrie, nástřihu a operací. Více počátečních dorazů podle rozběhu, nikoli pevně jeden počáteční a koncový. Čelo čistého pásu, první děrování, uvolnění, posun, další ustavení, později otvor nebo zářez, ustálený cyklus.

## 24. Typy dorazů
Jednoduché funkční modely, ne knihovna hotových konstrukcí. Boční posuvný: podlouhlý prvek, pevné vedení, ruční ovládání, pohyb kolmo k podávání. Spodní pružinový: čep, svislý pohyb, vedení, pružina, zkosení, zatlačení pásem, vysunutí do otvoru. Pevný: nepohyblivý, např. k zářezu ostřihovače. Bez otočných/výklopných. Konstrukci řeší student.

## 25. Ruční editor dorazů
Součást cyklu. Přidat doraz otevře malý grafický katalog. Umístění, D1…Dn, typ, souřadnice, natočení, průměr/šířka, délka, zdvih, kontaktní hrana, ovládání, výchozí stav, okamžik vysunutí/zasunutí, operace. Přidat/přesunout/upravit/odebrat/deaktivovat, automatická poloha a přichycení k hraně či otvoru.

## 26. Přizpůsobení pružinového dorazu otvoru
Skutečný tvar, minimální otvor, maximální doraz, tolerance, vůle, směr a kontaktní stěna. U kruhu posun (D − d)/2, nikoli automatická soustřednost. U drážky a nepravidelných otvorů kontrolovat celý tvar. Nevyhovující vstup označit.

## 27. Hledáčky
Přímý ve funkčním otvoru, nepřímý v pomocném otvoru odpadu. Zohlednit okamžik vytvoření a kolize. Hledáček pro přesné ustavení není automaticky doraz podávání.

## 28. Povinné kolize dorazů
Nevypínatelně kontrolovat celý půdorys střižníků, otvory střižnice, ostatní dorazy, hledáčky, ostřihovače, lišty, těleso a vedení dorazu, prostor pružiny, zdvih, průchod pásu, propad dílu, odchod odpadu a existenci kontaktní hrany. Doraz přidaný ve čtvrtém kroku existuje fyzicky od začátku, ověřit i předchozí stavy. Zelená geometricky vyhovuje, oranžová podmíněně, červená kolize. Zastavit animaci a označit objekty. 2D není důkaz bezpečnosti ani úplné konstrukční ověření.

## 29. Animace cyklu
Skutečný nástřih a operace, pás zleva doprava, pevné pozice střižníků, střižnice a vedení. Ustavení, aktivace dorazu, zdvih, vytvoření otvorů/dílu, návrat, uvolnění, posun, další doraz a zdvih. První zdvih otvory, druhý může současně děrovat a vystřihovat. Zachovat historii otvorů a odebraného materiálu. Zobraz čistý pás, otvory, aktivní stanice a dorazy, pohyb, odpad, díl, kontaktní hrany. Horní pohled, boční schematický řez pružinového dorazu.

## 30. Časová posloupnost
Jako animace PowerPointu: vysunout/zasunout jednotlivý doraz, posun o krok, zdvih, návrat, aktivace prvku. Editace a změna pořadí. Předchozí/další výrazně nad schématem, přehrát, pauza, stop, začátek, rychlost, libovolný krok a slovní popis. Žádný samostatný export zde, pouze centrální Výstupy.

## 31. Střižné síly
τPs ≈ 0,8 Rm; Ft = l × t × τPs; F = k × Ft, k orientačně 1,3–1,6 nastavitelné. Skutečné aktivní hrany. Síla každého děrovacího a obvodového střižníku, ostřihovače, stanice, zdvihu a maximum současných sil. Nesčítat historické operace. Zohlednit skutečně navržené výškové odstupňování a šikmé hrany.

## 32. Stírací a vyhazovací síla
Fst = (0,02–0,15)F pro t < 5 mm, (0,08–0,2)F pro t > 5 mm; přesně 5 mm ověřit nebo ručně zvolit. Fv = (0,02–0,05)F. Nastavitelné součinitele, zdroj, vstupy, výsledky a fáze působení.

## 33. Střižná práce
W = 0,6 Fmax h. Význam h ověřit podle školní metodiky, nezaměnit pracovní dráhu s celým zdvihem lisu. Správné jednotky a případný odlišný průběh síly.

## 34. Těžiště střižných sil – zásadní
xT = Σ(Fi xi)/ΣFi, yT = Σ(Fi yi)/ΣFi. Nikoli těžiště plochy dílu. Nepravidelná hrana: délkové těžiště nebo integrace po křivce. Všechny současné děrovací a obvodové střižníky, ostřihovače, stanice, skutečné souřadnice a případně různé průběhy síly. Graf: aktivní střižníky, osy, označení, působiště, výslednice, osa stopky, kóty X/Y. Tabulka: označení, délka, Fi, xi, yi, Fi xi, Fi yi. Rozběh i ustálený cyklus. Automatický přepočet při změně nástřihu, střižníku, stanice, ostřihovače.

## 35. Střižná vůle
v = kv × t, kv orientačně 0,05–0,1. Nový nástroj minimální přípustná vůle, nastavitelná. v je celkový rozdíl odpovídajících rozměrů střižnice a střižníku, radiálně v/2. Jasně rozlišit. Skutečný geometrický offset a kontrola neplatných kontur.

## 36. Rozměry střižníků a střižnice
Děrování: otvor určuje střižník, střižnice větší o v. Vystřihování: díl určuje střižnice, střižník menší o v. Příklad bez výrobních tolerancí: 20 mm, t=3, kv=0,05, v=0,15; děrování 20/20,15 mm, vystřihování střižnice 20/střižník 19,85 mm. Pouze princip.

## 37. Tolerance
Jmenovité rozměry, horní/dolní úchylky, toleranční pole (H7, h11 apod.), mezní rozměry, všeobecné a ruční tolerance. Výrobní rozměry nástroje dle tolerance výrobku, opotřebení, minimální vůle, výrobní tolerance a operace. Orientačně TN ≈ 0,1v. Přesné vztahy ověřit ze školních podkladů, nevymýšlet. Samostatný okótovaný technologický náčrt každého střižníku a otvoru střižnice. Složité tvary řešit offsetem, ne mechanickým přičtením ke každé kótě.

## 38. Pevnost střižníků
Tlak, vzpěr, otlačení opěrné desky, průřez, volná délka, moment setrvačnosti, E, bezpečnost, skutečné uložení a vedení. E oceli orientačně 210 000 MPa. Skutečný průřez i nekruhový, účinná délka a okrajové podmínky. Doporučit změnu parametrů, nikoli hotový nástroj.

## 39. Střižnice
Tloušťka, minimální rozměry, materiál, vůle, otvory, výrobní tolerance, fazetka, odchod odpadu. Školní orientační údaje H ≥ 15 mm, fazetka 3–10 mm, oceli 19 191, 19 436, 19 830, 19 312. Zdroj a oblast platnosti, nikoli univerzální předpis.

## 40. Střižníky
Materiál, celková a volná délka, vedení, pracovní rozměry, tolerance, pevnost, opěrná deska. L=L1+L2+L3+l1 dle školní metodiky. Volná délka 10–20 mm, celková obvykle 60–80 mm; oceli 19 191, 19 221, 19 312, 19 421, 19 436. Posoudit kalenou opěrnou desku, školní orientační hranice tlaku 100 MPa.

## 41. Vodicí lišty
Vnitřní rozteč, výška, orientační délka a šířka, poloha, výřezy pro dorazy a ostřihovače. Výchozí celková vodicí vůle 1 mm, rozteč B+1 mm, při vystředění 0,5 mm na stranu; nastavitelná školní hodnota, ne norma. Výška 5 mm strojní/8 mm ruční podávání, materiál 11 600, možnost pružného bočního přitlačování.

## 42. Další konstrukční parametry
Vodicí, kotevní, opěrná a základová deska, stopka, stírací a vyhazovací prvky, vedení, odvod odpadu. Střižníky nesmějí opustit potřebné vedení. Stopka dle těžiště sil. Podepření základové desky a otvor stolu lisu. Pouze parametry a doporučení.

## 43. Zakázaná automatická konstrukce
Žádná kompletní 3D sestava nástroje, výrobní výkresy všech dílů, hotový dorazový mechanismus, automatický kusovník či sestava SolidWorks. Student konstruuje sám. Povolené technologické náčrty, kótované střižné obrysy, rozmístění, funkční schémata, parametry, výpočty a doporučené rozměry.

## 44. Lis
Maximální síla, rezerva, práce, zdvih, pracovní rozměry, upnutí a další relevantní parametry. Výběr stroje z dostupné databáze. Technologický výpočet není potvrzení bezpečnosti výroby.

## 45. Zobrazení výpočtů
Souhrnná tabulka výsledků s jednotkami a vyhovuje/nevyhovuje. Podrobný výpočet: název, obecný vzorec, veličiny, vstupy, dosazení, výsledek, jednotka, zdroj, kontrola. Přepínání výpočtů a automatické aktualizace.

## 46. Výukový režim
Učitel a student. Učitel chráněný heslem, ne veřejné pevné heslo. Zadání a oprávnění po jednotlivých funkcích: Automaticky (návrh/výsledek), Kontrola (student zadá výsledek, aplikace ověří), Ručně (záznam bez prozrazení řešení).

## 47. Zadávání výsledků
Student počítá do sešitu, zadává pouze číslo a jednotku, nikoli postup. Dle oprávnění vidí vzorec, vstupy, požadovanou jednotku. Ověřit toleranci a jednotku, neprozrazovat správný výsledek. Schválenou hodnotu použít dál. Nesprávnou skrytě nenahrazovat; neověřené navazující hodnoty označit.

## 48. Nastavení učitele
Automatické funkce, optimalizace, ruční editor, kontrola, vzorce, dosazení, nápověda, odchylka, pokusy, správný výsledek, export, porovnání s automatikou (např. až po vlastním návrhu). Učitel vidí studentovy a správné výsledky, odchylky, pokusy, použité automatické funkce a historii. Oprávnění platí i pro PDF. Zvážit podepsaná zadání, dokumentovat omezení offline ochrany.

## 49. Knihovna
PDF, Word, Excel, PowerPoint, obrázky, tabulky, poznámky. Originály a ověřená strukturovaná data, název, číslo normy/dokumentu, strana/snímek, vydání, platnost, stav ověření. Vyhledávání a filtry. Nevymýšlet normy, nezveřejňovat licencované či neveřejné dokumenty v GitHubu.

## 50. Školní metodika
Tváření za studena.ppt, Strojnické tabulky Leinweber/Vávra, školní technické kreslení, budoucí tabulky můstků, okrajových odpadů, normalizovaných ostřihovačů a další učitelovy podklady. Chybějící zdroje evidovat. Grafické vzorce skutečně přečíst a ověřit. Držet školní metodiku, odlišit ji od aktuální bezpečnosti výroby.

## 51. Centrální Výstupy
Každá položka volitelná: výkres dílu, materiál, rozměry/tolerance, dělení tabule, nástřih, porovnání, operace, střižníky, těžiště, dorazy, ostřihovače, cyklus, vybrané kroky, konstrukční parametry, souhrn, podrobné výpočty, zdroje. Jeden společný nebo dva PDF, jen technologie či výpočty, souhrn/podrobné/obojí, vybrané kroky, A4/A3/případně A2, kombinace formátů. Nastavení v .tech.

## 52. 01_Technologicky_navrh.pdf
Dle výběru: okótovaný výstřižek s otvory, rádiusy, tolerancemi, materiálem a tloušťkou; nástřih se skutečnými obrysy, B, krokem, můstky, okraji, směrem, kusy a využitím; stanice, otvory, oddělení, vzdálenosti a polohy; dorazy s označením, kótami, kontakty, rozměry, zdvihy a posloupností; obrázky vybraných kroků s popisem, aktivními dorazy a střižníky; těžiště s osami, výslednicí, kótami a stopkou; náčrty jednotlivých střižníků a otvorů střižnice s výrobními rozměry a tolerancemi.

## 53. 02_Vypoctovy_protokol.pdf
Vstupy, využití, střižné síly, stírací a vyhazovací síly, práce, těžiště, vůle, rozměry a tolerance střižníků a střižnice, pevnost, otlačení, konstrukční parametry, lis, souhrn a zdroje. Každý výpočet vzorec, veličiny, vstupy, dosazení, výsledek, jednotka. Respektovat učitelská oprávnění. Volitelně 03_Souhrn_vysledku.pdf.

## 54. Technické kreslení
Viditelné obrysy tlustá plná, kótovací/pomocné tenká plná, skryté čárkovaná, osy tenká čerchovaná. Výchozí tloušťky 0,5/0,25 mm, písmo 3,5 mm. Šipky, průměry, rádiusy, tolerance, přehledné kóty, měřítko, rámeček, popisové pole, identifikace, tisková čitelnost. Vektorově ze skutečné geometrie, nikoli generativní obrázky.

## 55. Další exporty
PDF, DXF, SVG, XLSX, CSV, relevantní STEP/FCStd pokud skutečně podporované, .tech. Skutečná geometrie a měřítko. Žádné falešné formáty.

## 56. Budoucí tažení
Přístřih, rozvinutá plocha, zachování objemu, počet tahů, tažné poměry, tažná/přidržovací síla, práce, poloměry, vůle, rozměry tažníků/tažnic, postup, přenos přístřihu do stříhání. Školní prezentace. Neodvádět nyní vývoj od stříhání.

## 57. Budoucí ohýbání
Rozvinutá délka, neutrální vrstva, minimální poloměr, odpružení, síla, V/U, rozměry nástrojů, kontroly.

## 58. Budoucí obrábění
Soustružení, frézování, vrtání, broušení, volba nástroje, řezné podmínky, rychlost, otáčky, posuv, hloubka řezu, strojní čas, polotovar, výrobní postup, databáze nástrojů.

## 59. Testovací výstřižek
nastrojar_test_01.dxf, pokud dostupný. Vnější polygon (0;0), (90;0), (90;25), (60;25), (60;60), (15;60), (0;45). Otvory (18;18) r6, (44;44) r5, drážka se středy (30;17), (52;17), r5. Referenční hodnoty ze zadání: vnější plocha 4237,5 mm², čistá 3747,323 mm², vnější délka 291,213 mm, vnitřní 144,531 mm, celkem 435,744 mm. Materiál 11 525, t=3 mm, testovací Rm=500 MPa, k=1,4. Ft přibližně 522,89 kN, F 732,05 kN při současném střihu všech hran. Nezávisle ověřit podle skutečného DXF, nepřebírat neověřené výsledky optimalizace.

## 60. Povinné testování
Jednotkové, integrační a uživatelské testy: DXF/STEP, kontury, plocha, délky, všechny tři strategie včetně skutečného otočení pásu, ruční posun/rotace/přidání/odebrání, opakování, vazby, můstky, překryvy, využití, operace, počet současných kusů, ostřihovače, dorazy, kolize, posloupnost, historie otvorů, síly, těžiště, vůle, tolerance, pevnost, uložení/načtení/nastavení, učitelská oprávnění, studentské výsledky, PDF, měřítko, mobil a desktop. Regrese: posun základního dílu změní všechny instance, využití, operace a výpočty; přesun střižníku změní těžiště i graf; přidání dorazu ověří i předchozí stavy. Syntaxe JS nestačí.

## 61. Evidence požadavků
REQUIREMENTS.md, README.md, ARCHITECTURE.md, CHANGELOG.md, TESTING.md, STATUS.md, zdrojové kódy, automatické testy, testovací geometrie, dokumentace výpočtů. Stav každého požadavku: nezahájeno, rozpracováno, implementováno neověřeno, implementováno a otestováno, blokováno chybějícím podkladem. Regresní kontroly.

## 62. Pořadí implementace
Audit. Etapa 1: architektura, projekty, import, materiály, polotovary, testy. Etapa 2: tři strategie, skutečná geometrie, ruční editor, skupiny, vazby, kolize, porovnání. Etapa 3: střižníky, stanice, síly, početní a grafické těžiště, stopka. Etapa 4: ostřihovače, automatické a ruční dorazy, kontroly, animace, posloupnost. Etapa 5: vůle, tolerance, pevnost, konstrukční parametry, lis. Etapa 6: učitel/student, knihovna, výstupy, výkresy, PDF. Etapa 7: regrese, mobil/PC, opravy, dokumentace, stabilní vydání.

## 63. Definice dokončené aplikace
Uživatel skutečně založí projekt, importuje vlastní CAD, zvolí materiál a tloušťku, tabuli/pás/svitek, automaticky porovná nejméně tři strategie, vybere variantu, graficky ji upraví, vytvoří skupinu a vazby, ověří můstky a využití, navrhne operace a střižníky, vypočítá a zobrazí těžiště, navrhne případné ostřihovače, automaticky navrhne a ručně upraví dorazy, sestaví a přehraje cyklus, ověří kolize, vypočítá technologické parametry, rozměry, tolerance a pevnost, vybere dokumentaci, vygeneruje použitelné okótované výkresy a protokoly, uloží .tech, zavře a znovu otevře bez ztráty dat a pokračuje. Odpovídající rozsah i ve výukovém režimu.

## 64. Závěrečný pokyn pro Codex
Neodpovídej dalším návrhem nebo seznamem funkcí. Implementuj v existujícím GitHub repozitáři. Prioritně oprav ruční editor nástřihu a těžiště střižných sil, opakovaně požadované a dosud nedokončené. Ne pouze vizuální demonstrace. Udržovatelné změny a commity, test každé změny. Chybějící knihovny či školní podklady přesně eviduj a pokračuj v nezávislých částech. Nenuť uživatele opakovat požadavky. Toto je hlavní specifikace TECHNOLOGU.


[Dřívější doplňující kritéria](PRIOR_REQUIREMENTS.md) · [Evidence stavu](STATUS.md)

## Závazné doplnění pro sjednocené editory (0.36)

Původních 64 oddílů zůstává v platnosti. Vývoj pokračuje v jednom vstupu index.html. Uspořádání podle popisu verzí 0.23, 0.24 a 0.26 vyžaduje následující společná akceptační kritéria.

1. Přebrat chování editorů, doložit původ a odlišit novou implementaci.
2. Osm technických sekcí, kontextové vlastnosti, české dotykové ovládání. Dorazy, pás a časování na téže ploše.
3. Porovnat skutečné obrysy ve třech strategiích včetně otočení celého pásu, stejného nástroje a vysvětlení neproveditelnosti. Uvést všechna měřítka dle §13.
4. Od prázdného návrhu přes kopie, přesná čísla, otáčení, přichytávání, zámky a historii.
5. Oddělit krok a periodu, skupinu a celý pás, automatické i vlastní rozměry.
6. Vazby dle §16 včetně úprav, potlačení a odstranění výběrem geometrie.
7. Živé výsledky, červené chyby, archiv původních variant.
8. Editovatelné stanice a přiřazení obrysů, jeden výrobek na zdvih jako výchozí.
9. Umístění a výběr bočního, spodního a pevného dorazu ve výkresu, číselné a časové vlastnosti dle §25.
10. Půdorys, vedení, řez se zkoseným čepem a pružinou.
11. Odvodit typ a počet dorazů ze skutečných operací a rozběhu.
12. Přichytit čep dle §26, zachovat tolerance a skutečný kontakt.
13. Ověřit i historii, půdorysy, střižnici, vodicí lišty, vedení, pružiny, propad, odpad a zdvih. Barevně rozlišit chybu, neověřené a ověřené stavy.
14. Animovat historii pásu při pevných stanicích, aktivní nástroje, odpad a oddělené výrobky.
15. Samostatně editovat akce, typ, cíl, trvání, dráhu a pořadí včetně ustavení a návratu. Krokování, rychlost, pauza a zastavení.
16. Ostřih bez, jedno- či oboustranný. Vlastní A × B, normové až s doloženým zdrojem. Přenos zářezu, síly a odpadu.
17. Délkové těžiště a momenty současných sil po stanicích, rozběh, graf a poloha stopky.
18. Zachovat ruční práci při změnách geometrie nebo výslovně upozornit před náhradou.
19. Obnova z .tech včetně všech variant, dokumentace s kótami a export výhradně ve Výstupech.
20. Praktická regrese dle §60 včetně dotyku a zastavení při kolizi.
21. Commity ve stávajícím repozitáři, průběžná evidence omezení.
