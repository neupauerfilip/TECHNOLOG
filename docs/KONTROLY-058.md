# TECHNOLOG 0.58 · soukromý náhled

Rozsah určuje [zadání pro vystřihování](ZADANI-VYSTRIHOVANI.md). Základ je commit 0a49efb, záloha backup/technolog-0.57. Verze projektu zůstává 32. Nová pole jsou uložena v opts a druh druhého průchodu v manual.turn. Starší projekt zachová koeficient k a dříve započtené vracení. Chybějící tolerance pásu nelze zpětně určit.

## Jak vyzkoušet

Otevři aplikaci s parametrem `?ukazka=zapadnuti`. V nástřihu rozbal **Vedení pásu a přesnost**. Pouze pro zkoušku nastav dp, dm a vL na 0,2 mm, dx a ds na 0 a minimum kostry na 3 mm. Vypni přítlak. Při mezeře 3 mm zbývá mezi průchody 2,4 mm. Porovnej zapnutý přítlak a otočení v rovině, pak zbývá 2,8 mm. Vyzkoušej úpravu rozměrů a potvrď návrh. V protokolu zkontroluj výchozí hodnoty i ztráty. Výrobní hodnoty doplň podle skutečného pásu, vedení a technologie.

## Evidence podle kapitol

| Bod | Co je zapojené | Omezení |
|---|---|---|
| 1 | Výběr obrysu a více rozměrů, úchylky, bez tolerance, pole H/h/JS/js, operace a uložení | IT6–14 do 500 mm podle [veřejného přepisu tabulky](https://en.wikipedia.org/wiki/IT_Grade). Neproběhlo porovnání s licencovaným originálem ISO 286. Změna druhu střihu určuje rozměry nástroje, nepřestavuje stanice. |
| 2 | Meze, tolerance výrobku a nástroje, ku a ce, rozteče od prvního otvoru, opačné opotřebení pravoúhlého zářezu, odsazení přes Clipper 6.4.2 | Vnější obrys je polygonální aproximace. Různé korekce hran a zánik obrysu jsou označeny. Jiné zářezy a obecné kótování hran vyžadují kontrolu. |
| 3 | Vzdálenost lišt, vůle, oba okraje, přítlak, šavlovitost ve vL | Při neúplných vstupech je výsledek nezkontrolovaný. Náhled zahrnuje jen známé úbytky. |
| 4 | Čtyři transformace, líc, ohyb, srovnání, jeden pevný nástroj, obrysy sousedních period, otvory mezi stanicemi | Dvě polohy v periodě, konečný pás bez ostřihovače. Model rovnoběžného posuvu. Neřeší vzpříčení ani pružnou deformaci. |
| 5 | Nulový nebo záporný zbytek blokuje tisk. Kladné podlimitní hodnoty lze potvrdit. Návrh šířky a periody se kontroluje před použitím. | Zámky, vazby a složitější skupiny mohou vyžadovat ruční úpravu. Tlačítko nenahrazuje ověření výroby. |
| 6.1–3 | Současné střihy, síly v N, stírání, vracení, pružiny, lis, těžiště a odchylka stopky | Kontrola jedné zvolené fáze se součtem sil při současném působení. Pro t = 5 mm není zadán rozsah stírání. |
| 6.4 | Celé periody, využití, načínací dorazy a kontrola průniku stanic s oběma konci včetně doběhu | Počet je geometrický pro úplné periody. Nezapočítává jednotlivé případně využitelné polohy v neúplné periodě. Při částečném zásahu je potřeba ověřit odpad a kvalitu kusů. |
| 6.5–6 | Mezery matric děrování téže stanice, šířky, nesousední hrany, tlak a Euler pro kruhové razníky, poznámky k vedení a odpadu | Orientační kontrola. Vzpěr nekruhových průřezů, 3D stěny matrice ani skutečný odchod odpadu nejsou ověřeny. |

## Ověření

- `node test-sizes.cjs`, `node test-rails.cjs`, `node test-checks.cjs` ověřují příklady ze zadání, zářez v obou orientacích, odsazení, síly, osu a shodu počtu krajních zásahů s průchodem jednotlivými zdvihy.
- `node test-inspection.cjs` spouští Chromium při 1725 a 390 px. Testuje potvrzení, zákaz tisku, opravu, transformace, líc, pole H12, uložení, rozměry a kontrolu lisu.
- Regrese používá test.cjs a sady baseline, guided, place, compare, coil, core, theme, offline. Mobilní kontrola probíhá emulací v Chromiu. Kontrola soupisu offline souborů je `node build-offline.cjs --check`.
