# Ověření verze 0.32

Instalaci popisuje README.md. Příkaz node test.cjs spouští Chromium nad lokálním serverem. Výsledek PASS platí pro Linux a testované příklady. Test používá dočasné soubory v /tmp.

- Referenční DXF vytvořený podle §59 ověřuje sedm hodnot s absolutní tolerancí 0,00051. Souřadnice výslednice a síly dvou stavů se porovnávají do 0,000001. Viz CALCULATIONS.md.
- Regrese sleduje opakované instance po pohybu, změnu grafu při přesunu děrování, předchozí kolizi vloženého čepu, uložení zdroje a drážky, tlak a vzpěr kruhového střižníku.
- Integrační průchod obsahuje STEP a IGES na krychlích, archiv projektu, tisk dvou PDF a zpětné čtení DXF. Šířka 390 px simuluje úzký displej.

Při přejímce na Windows a Androidu ověřte dotykový přesun a rotaci, obnovu po restartu, vlastní výrobní soubory a pravítkem měřítko vytištěného výkresu. Tyto kontroly a přejímka učitelem čekají na provedení. Otevřené body uvádí STATUS.md.

## Regrese 0.36

Spusťte node test.cjs ze složky aplikace. Test vystaví dočasný lokální server a skončí s PASS. Nové scénáře zahrnují skutečný výběr dvou hran myší, změnu polohy dorazu, vložení pružinového čepu kliknutím do dříve vyraženého otvoru, obnovu parametrů a trvání akce z archivu, dokončení přehrávání i zastavení po překrytí dorazů. V Chromiu přes CDP emuluje tažení prstem při šířce 390 px a ověří zvětšení šířky pásu. Kontrola druhého průchodu ověřuje transformaci a vykreslení, nikoliv fyzický nástroj. Číselné testy délkového těžiště viz CALCULATIONS.md.
