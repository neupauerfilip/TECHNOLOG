# Ověření verze 0.32

Instalaci popisuje README.md. Příkaz node test.cjs spouští Chromium nad lokálním serverem. Výsledek PASS platí pro Linux a testované příklady. Test používá dočasné soubory v /tmp.

- Referenční DXF vytvořený podle §59 ověřuje sedm hodnot s absolutní tolerancí 0,00051. Souřadnice výslednice a síly dvou stavů se porovnávají do 0,000001. Viz CALCULATIONS.md.
- Regrese sleduje opakované instance po pohybu, změnu grafu při přesunu děrování, předchozí kolizi vloženého čepu, uložení zdroje a drážky, tlak a vzpěr kruhového střižníku.
- Integrační průchod obsahuje STEP a IGES na krychlích, archiv projektu, tisk dvou PDF a zpětné čtení DXF. Šířka 390 px simuluje úzký displej.

Při přejímce na Windows a Androidu ověřte dotykový přesun a rotaci, obnovu po restartu, vlastní výrobní soubory a pravítkem měřítko vytištěného výkresu. Tyto kontroly a přejímka učitelem čekají na provedení. Otevřené body uvádí STATUS.md.
