# 2C · Kontrola střižné síly 1.0

Ve Výpočtech rozbalte **Kontrola střižné síly**. Podrobný výpočtový protokol obsahuje i dosazení. Výukové režimy s vlastními odpověďmi řešení neukazují. Parametr `?kontrola=0` skryje kontrolu bez změny uložených dat. Původní výpočty a pracovní cyklus nejsou přepínačem dotčeny.

## Rozsah a zdroje

Jde o jednu veličinu pro nominální ustálený zdvih podle [kontrolního příkladu §59](../CALCULATIONS.md). Předpokladem jsou rovné hrany v současném záběru a společná tloušťka i pevnost ve střihu. Kontrola nepokrývá rozběh, doběh, postupný záběr šikmých hran ani únosnost lisu. Vstupy nejsou ověřené normové hodnoty. Pokud chybí pevnost ve střihu, výpočet označí odhad 0,8 Rm. Zdroj materiálu a revize pocházejí z projektu.

Původní forces.js sčítá síly po hranách v poloze nástroje. Nový postup počítá z délek původního obrysu a otvorů, počtu současných obvodových střižníků a délky ostřihu. Sdílí geometrické funkce a určení počtu nástrojů. Tím neověří společnou chybu těchto vstupů. Dva průchody stejným nástrojem sílu nezdvojnásobí.

- l = n × (vnější obvod + délky otvorů včetně drážek) + počet ostřihovačů × (krok + hloubka zářezu), v mm.
- Ft = l × t × τ / 1 000, v kN při t v mm a τ v MPa.
- F = k × Ft, v kN. Porovnání před zaokrouhlením, absolutní tolerance 0,000001 mm nebo kN.

## Rozhraní a návrat

Soubor calculation-core.js nemá závislost na prohlížeči. cuttingForce přijímá číselné vstupy, revizi a zdroj. Vrací metodu, verzi, předpoklady, původ dat, vstupy s jednotkami, kroky, výsledek a stav computed nebo invalid. compareCalculation kontroluje nejprve délku, pak Ft a F. Vrací match, mismatch s první odchylkou nebo invalid. force-check.js napojuje tento výsledek na původní řádky výpočtu. Při rozdílu jsou vidět obě hodnoty a co zkontrolovat. Neprovádí se žádný zápis do projektu. Stav shody není schválením výroby.

Předchozí stav je označen backup/technolog-0.49. Pro úplný návrat lze vrátit commit 2C. Formát .tech v32 je beze změny. Další metody vyžadují vlastní zdroj a test před připojením.

## Ověření 0.50

Prošly node test-core.cjs, node test-baseline.cjs, node test-guided.cjs ../Referencni-032.tech a node test.cjs. Chromium na počítači, emulovaný dotyk 390 × 840 a 840 × 390. Ověřeny obě referenční verze, jednoduché i dvojité uspořádání, otočený pás, oba ostřihovače, zadaná i odhadnutá pevnost, neplatné hodnoty, uměle vyvolaná neshoda, skrytí řešení a shoda projektu před a po kontrole. V PDF pro ukázku zapadnuti zkontrolovány zdroj, verze a dosazení 1,4 × 522,893002 ≈ 732,0502028 kN.
