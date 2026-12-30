# Regrese výchozího webu 0.61

V nové pracovní kopii se systémem Node.js 24 spusť v kořeni projektu následující příkazy. První dva potřebují síť. Příkaz npm ci obnovuje obsah node_modules, nepoužívej jej nad sdíleným adresářem závislostí.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npx --no-install playwright install chromium
npm test
```

Pokud už máš Chromium, druhý příkaz lze vynechat a před testem nastavit proměnnou CHROMIUM na absolutní cestu k programu. Pro PowerShell například `$env:CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'`, pokud tam prohlížeč skutečně je. Na Linuxu bylo použito `CHROMIUM=/usr/bin/chromium npm test`.

- `npm run check` spouští strict TypeScript, ESLint a Prettier pro nové testovací nástroje. Původní JS zůstává bez typové migrace.
- `npm test` navíc ověří vzorové CAD soubory, offline inventář a postupně test.cjs a všechny test-*.cjs. První chyba zastaví běh. Testovací servery používají lokální porty, nespouštěj další sadu souběžně. Očekávaný výsledek pro 0.61 je 15 sad s návratovým kódem nula.
- Všechny dočasné výstupy jednoho běhu sdílejí nový adresář technolog-… vypsaný na začátku. Test-guided dostane vygenerovaný archiv s přílohou. Pro dřívější referenční vzorek místo něj použij `npm test -- cesta/Referencni-032.tech`. Starší fixtures/v32-45.tech a v32-46.tech ověřuje nezávisle test-baseline.
- [Windows workflow](.github/workflows/audit-windows.yml) je určen pro samostatnou větev audit/windows-061. Potřebuje oprávnění číst kód, nenahrává výstupy ani nenasazuje. Při přejímce zapsat commit, odkaz na běh, platformu a počet dokončených sad. Kontrola YAML ani test s core.autocrlf=true na Linuxu nenahrazují běh Windows.
- Manifest vyžaduje shodné bajty. .gitattributes proto udržuje LF pro vlastní běhové zdroje, knihovny ve vendor se nepřevádějí. Před commitem ověř `node build-offline.cjs --check`.

## Historické poznámky

# Ověření verze 0.32

Instalaci popisuje README.md. Příkaz node test.cjs spouští Chromium nad lokálním serverem. Výsledek PASS platí pro Linux a testované příklady. Test používá dočasné soubory v /tmp.

- Referenční DXF vytvořený podle §59 ověřuje sedm hodnot s absolutní tolerancí 0,00051. Souřadnice výslednice a síly dvou stavů se porovnávají do 0,000001. Viz CALCULATIONS.md.
- Regrese sleduje opakované instance po pohybu, změnu grafu při přesunu děrování, předchozí kolizi vloženého čepu, uložení zdroje a drážky, tlak a vzpěr kruhového střižníku.
- Integrační průchod obsahuje STEP a IGES na krychlích, archiv projektu, tisk dvou PDF a zpětné čtení DXF. Šířka 390 px simuluje úzký displej.

Při přejímce na Windows a Androidu ověřte dotykový přesun a rotaci, obnovu po restartu, vlastní výrobní soubory a pravítkem měřítko vytištěného výkresu. Tyto kontroly a přejímka učitelem čekají na provedení. Otevřené body uvádí STATUS.md.

## Regrese 0.36

Spusťte node test.cjs ze složky aplikace. Test vystaví dočasný lokální server a skončí s PASS. Nové scénáře zahrnují skutečný výběr dvou hran myší, změnu polohy dorazu, vložení pružinového čepu kliknutím do dříve vyraženého otvoru, obnovu parametrů a trvání akce z archivu, dokončení přehrávání i zastavení po překrytí dorazů. V Chromiu přes CDP emuluje tažení prstem při šířce 390 px a ověří zvětšení šířky pásu. Kontrola druhého průchodu ověřuje transformaci a vykreslení, nikoliv fyzický nástroj. Číselné testy délkového těžiště viz CALCULATIONS.md.
