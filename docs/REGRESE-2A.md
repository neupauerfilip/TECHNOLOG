# Ochrana stříhání 2A

> Historický záznam. [2A-03 opravena ve verzi 0.49](REGRESE-049.md).

**Přejímka pozastavena.** Nasazení 0.46 na gh-pages (2e4c3ff) obsahuje strom e406e86 a .nojekyll. Veřejná index.html, editor.js, guide.js a workspace.js byly shodné po bajtech. Předchozí nasazení 2fa858f. Samotná 2A mění pouze testy, anonymní data a dokumentaci. Lze ji vrátit pomocí git revert jejího commitu.

## Reprodukce

Z kořene repozitáře, Debian 13, Node 24.22.3, Playwright 1.62.1, Chromium 156.0.8078.79. Mobil je emulovaný. Každý profil se otevírá samostatně.

| Test | Výsledek |
|---|---|
| node test.cjs | PASS, stávající integrační sada |
| node test-guided.cjs ../Referencni-032.tech | Prošlo 1300 × 840 a dotyk 390 × 840 i 840 × 390. Volitelný soukromý archiv zůstal mimo Git. |
| node test-baseline.cjs | Šest kombinací dvou archivů a tří rozměrů. Všechny skončily stejnou odchylkou 2A-03. Příkaz proto končí chybou. |

## Kontroly

- **2A-01 prošlo.** Syntetické v32-45.tech a v32-46.tech vytvořily původní aplikace z 2fa858f a e406e86 funkcí archive(). První má uzamčený díl bez autoB, druhá dvě řady 0° a 180° s autoB a dvěma průchody. Obě mají vlastní zkušební kartu, zdroj, upravený D1 a první akci 1,7 s. Při načtení a opětovném otevření v novém kontextu zůstaly geometrie, varianty, polohy, ID, akce, karta a výpočty stejné. Vstupní archivy beze změny.
- **2A-02 prošlo.** Podle [§59](../CALCULATIONS.md) pro pás 2000 mm, krok 93 mm, bez ostřihovače vychází 21 period a 47 mm zbytku. Při B 66 mm jde o 21 ks a 59,616503 %, při B 129 mm o 42 ks a 61,002933 %. Kontrola sedmi položek bilance na zobrazené setiny mm². V jednom průchodu simulace vykazuje 22 zdvihů včetně rozběhu, posun 1953 mm. Tři vnitřní obrysy na S1 a sedm hran na S2. Nezávislý součet délek a momentů v testu dává 242,812021 kN v (37,152829, 26,129684) mm a 732,050203 kN v (104,157403, 27,599638) mm pro oba případy. Tolerance 0,000001 proti nezaokrouhleným hodnotám. Nulová, záporná a chybějící číselná tloušťka odmítnuta. Perioda 92 mm porušuje můstek 3 mm a blokuje výpočty. Test neověřuje fyzický nástroj.
- **2A-03 otevřeno.** Obrys v obrys.json je po bajtech shodný. projects.js při unpack() tvoří datovou adresu vždy jako application/octet-stream. archive() odvodí prefix z této adresy a přepíše původní application/json. Všech šest případů chybu hlásí závěrečnou kontrolou. Před 2B samostatně opravit uchování původního typu při ukládání, zachovat bezpečné stahování a doplnit zkoušku archivu bez prefixu. Opakovat všechny sady. Běhová oprava přesahuje schválenou 2A.
