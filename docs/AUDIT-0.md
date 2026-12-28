# Etapa 0 · audit před rozšířením

Po fetchi z neupauerfilip/TECHNOLOG je pracovní větev feature/editor-cad na f27a03f, main na 96344a9. GitHub Pages na 2fa858f má stejný strom jako f27a03f kromě .nojekyll. HTTP kontrola vrátila 0.45. README a STATUS s nadpisem 0.34 jsou historické. Tag backup/technolog-0.45 uchovává zdroj. Samostatný archivní commit 958fba0 pod tagem backup/technolog-0.46-wip zachycuje všech osm převzatých změn včetně neúspěšného testu. Žádné sloučení ani nasazení není součástí auditu.

## Inventura podle zdrojů a testů

| Oblast | Existující rozsah | Mez ověření |
|---|---|---|
| index.html, app, guide, state, workspace | Jeden vstup, český jednoduchý i plný režim, navigace, lokálně přibalené závislosti | Globální proměnné a pořadí skriptů. Chybí instalovatelná PWA, překladové klíče a jednotné motivy. |
| cad, geometry | DXF, výběr rovinné plochy STEP/IGES, polygon, kruhy, drážky, měření | Aproximace křivek a sítě. SLDPRT je příloha. Bez důkazu obecné přesnosti B-rep. |
| materials, library, projects | Vlastní karty a zdroje, přílohy, lokální obnova, ZIP .tech v32, větve čtení 10/26/27/30/31/32 | Test archivu a syntetické migrace nepokrývá všechna historická data ani pád zařízení. Bez jednotného ověřeného katalogu. |
| nesting, planning, editor, constraints | Tabule, pás a svitek, varianty 1/2 řady × 1/2 průchody, natočení, kopie, pole, zámky, vazby, historie, využití | Geometrické hledání bez důkazu globálního optima. Nulový můstek neprokazuje společný střih. |
| operations, cycle, stop-guide, locating, indexing, trimming, spatial, hardware | Přiřazení otvorů stanicím, prázdné stanice, načínací a opakované ustavení, ostřih, hledáček, ruční časování, krokování, otočení a pohledy | Kontroly půdorysu. Výšky a pohony schematické, druhé ustavení vyžaduje kontrolu. U automatického čepu nejvýše 60 poloh, svitek 4. |
| calculations, forces, process, report, exports | Síly, momenty, těžiště a rozběh, pevnostní a výukové podklady, volitelný protokol a tisk, vektorové náčrty | Odhad 0,8 Rm a další koeficienty nejsou doložená univerzální norma. Chybí schválené školní příklady a kontrola všech exportů. |

Starší evidence 01–64 a doplnění zůstávají v STATUS.md a REQUIREMENTS.md. Ostatní technologické moduly nejsou implementované.

## Reprodukce a přejímka etapy 1

Předaný node test-guided.cjs prošel na desktopu. V mobilním Chromiu po tahu 189 → 213,5769 mm zůstal v historii správný stav 189 mm, ale při bezprostředním dotyku Zpět prohlížeč neodeslal click. Dále prověřit čtyři strategie při změně šířky, zachování otočení, souvislou střední oblast i při dostatečné celkové šířce, přesné desetiny a setiny, myš, dotyk, zpět, znovu a soubory. Bez zásahu do vzorců, CAD nebo formátu. Přijmout jen po průchodu test-guided.cjs a test.cjs. Výrobní způsobilost z nich nelze odvodit.
