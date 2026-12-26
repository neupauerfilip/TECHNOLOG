# Závazné zadání a akceptační kritéria
Všechny body vyžadují ověření; seznam neznamená implementaci.
- CAD: DXF a STEP, nativní SLDPRT pokud dostupný legální převodník; měření, tolerance, validace, žádný sketcher.
- Materiál povinný, tloušťka, Rm/Re, zdroje, tabule/pás/svitek, orientace tabule, počáteční a koncový odpad.
- Nástřih: automatické porovnání jedné řady, dvou řad a otočení pásu o 180° pro druhý průchod stejným nástrojem; ověřit skutečné umístění a počet kusů, můstky, okraje, nosný pás. Minimalizovat počet současných výstřižků dle volby uživatele.
- Ruční editor: tažení myší/dotykem, rotace 0–360°, přesné X/Y/úhel, krok úhlu a posuvu, opakující se skupina libovolného počtu dílů, živá aktualizace celého pásu, šířka a perioda, odlišit periodu skupiny od technologického kroku, vazby rovnoběžnost/kolmost/vzdálenost/úhel/tečnost, zámky, undo, částečná optimalizace.
- Operace: všechny otvory nejprve, následně obrys, minimální počet stanic, ruční přiřazení a prázdné stanice. Ostřihovače volitelné 0/1/2, skutečné aktivní hrany a síly.
- Jeden editor dorazů a animace: katalog na vyžádání, boční posuvný, spodní pružinový (čelo/otvor), pevný k ostřihu, bez výkyvného. Přichycení k existující hraně, automatický průměr dle otvoru, ruční úprava, skutečný pohyb, pevné stanice, pás zleva doprava, historie střihů. Akce po jednotlivých krocích, změna pořadí, přehrávání, kontrola předchozích i následujících kroků. Kolize celých ploch střižníků, střižnice, těles dorazů, hledáčků, posuvu a propadu. Zjednodušená 2D kontrola není důkaz bezpečnosti.
- Výpočty: plocha, délky, využití, síly, stírání, vyhazování, práce, vůle, tolerance, tlak, vzpěr, lis; těžiště všech současně aktivních střižných hran vážené silou, včetně ostřihovačů, graf a tabulka souřadnic. Školní metodika a zdroj každé hodnoty. Vůle celková, nikoli jednostranná. Vodicí mezera výchozí 1 mm celkem, nastavitelná.
- Konstrukční parametry a kótované náčrty střižníků a otvorů střižnice; žádná automatická konstrukce kompletního nástroje.
- Knihovna lokálních podkladů, ověřené tabulky, žádné vymyšlené normy.
- Učitel/student: automaticky/kontrola/ručně, student zadává číslo a jednotku, skryté řešení, tolerance, pokusy, žádné tiché nahrazení výsledků, export respektuje oprávnění.
- Závěrečné výstupní centrum: jednotlivě volitelné položky i studentem, výkres, vstupy, materiál, nástřih a využití, kótované stavy cyklu, dorazy, síly, těžiště, konstrukční parametry, zdroje a chyby. Souhrnné/úplné výpočty, A4/A3, jeden nebo dva PDF, vektorová grafika.
- Projekt .tech: vše včetně původní geometrie, variant, akcí, výpočtů, nastavení exportu, verzované schéma, offline.
- UI české, Windows a mobilní prohlížeč, bez trvalého nadbytečného okna technologického postupu. Další moduly později.
