# TECHNOLOG

[Hlavní zadání](docs/TECHNOLOG_kompletni_zadani.txt) · [Vývoj a schvalování](docs/PLAN.md) · [Testy šířky 0.46](docs/REGRESE-046.md)

Český výukový prototyp technologické přípravy stříhání. Rozbalte celý archiv a otevřete index.html v aktuálním prohlížeči. Všechny běhové knihovny jsou přiložené. Jeden vstup využívá běžné skripty, aby šlo pracovat offline bez sestavení a webového serveru.

[Zadání](REQUIREMENTS.md) · [Evidence stavu a testů](STATUS.md) · [Projektový formát](PROJECT.md)

## Pracovní postup

1. V Projektu otevřete důvěryhodný soubor .tech nebo vyberte výstřižek. DXF bez jednotek se chápe v mm. Obecné obvodové oblouky jsou aproximované. STEP a IGES převádí jednu zvolenou rovinnou plochu jednoho dílu. Zkontrolujte orientaci, otvory a tloušťku. Ohyby se nerozvíjejí. SLDPRT je pouze příloha.
2. V Materiálu ověřte označení, stav, tloušťku, součinitele, zdroj, polotovar a ztráty. Úvodní hodnoty jsou příkladem, žádná zabudovaná hodnota není vydávána za ověřenou normu.
3. V Nástřihu začněte vlastní skupinou nebo zvolte návrh. Zpřesnění dvou řad zkouší polygonové vzdálenosti, posuny a otočení. Počet současných dílů omezuje volba maxima. Při shodných posunutých kopiích se krok může zkrátit. Otočený pás je pouze geometrický kandidát.
4. V Operacích přiřaďte jednotlivé otvory a volitelné volné stanice před obrysem. Ostřih se modeluje jako obdélník délky jednoho kroku. Změny obnoví dorazy a akce.
5. V Cyklu prověřte ustavení, zdvihy a posuv. Pro čep v otvoru vyberte stav po jeho vytvoření a před oddělením dílu. Zadejte průměrovou vůli a toleranci. Směr posuvu je doprava. Přímý hledáček nemá funkci dorazu.
6. Zkontrolujte výpočty a konstrukční podklady a zvolte obsah výstupu. Studijní režim skrývá automatické řešení při tisku, neposkytuje zabezpečené oddělení účtů. Výpočty a 2D simulace neprokazují bezpečnost skutečného nástroje.

## Struktura

Společné funkce obsahují state.js, geometry.js, cad.js, projects.js, materials.js, library.js, exports.js a report.js. Stříhání využívá nesting.js, editor.js, constraints.js, operations.js, cycle.js, locating.js, trimming.js, forces.js a calculations.js. process.js obsahuje ověřování projektu, měření a výuku. app.js sestavuje obrazovky. Závislosti se načítají v pořadí v index.html. Nové moduly mají používat společnou geometrii v mm a vlastní identifikátor ve formátu projektu.

## Testy a licence

Vývojové prostředí vyžaduje Node.js, Chromium a balíčky z příkazu `npm install --no-save playwright occt-import-js@0.0.23`. Spusťte `node test.cjs`. Cestu k Chromiu nastavuje proměnná CHROMIUM, výchozí je /usr/bin/chromium. Test používá lokální server na portu 8412 a testovací modely z occt-import-js.

Lokálně přiložené knihovny zahrnují [occt-import-js 0.0.23](https://www.npmjs.com/package/occt-import-js/v/0.0.23), Open CASCADE a [fflate 0.8.2](https://www.npmjs.com/package/fflate/v/0.8.2). Licence jsou ve vendor. bytes.js obsahuje nezměněný occt-import-js.wasm zakódovaný v Base64. Školní podklady a normy uchovávejte místně. Nezveřejňujte je bez oprávnění.

## Kontrolní příklad 0.32

Importujte fixtures/nastrojar_test_01.dxf. Pro porovnání s [výpočtem](CALCULATIONS.md) zvolte jednu řadu bez natočení a dvě stanice. Ve výpočtech přepněte první zdvih na ustálený chod. Pro vlastní návrh vyberte díly zaškrtávátky nebo s Ctrl či Shift a táhněte skupinu. Automatickou periodu a šířku lze zapnout nezávisle.

[Architektura](ARCHITECTURE.md) · [Ověření](TESTING.md) · [Změny](CHANGELOG.md)

## Průvodce 0.33

Vyberte Střižník a vlastní DXF nebo Zkusit ukázku. V materiálech vyberte školní příklad nebo vlastní údaje. V nástřihu nastavte limit kusů na zdvih a stiskněte Najít nejlepší řadu. Změna nástřihu obnoví výchozí dorazy. Pro nastavení jednotlivých akcí vyberte krok a vpravo doraz. Další akce se vloží za vybraný krok. Přepínač Všechny nástroje otevře podrobné ovládání.

## Editory 0.34
Po volbě materiálu přepínejte mezi ikonami nahoře. V nástřihu přidejte díl vedle nebo nad výběr. Modrý bod otáčí výběr. Přepnutí záložky zachová cyklus, změna geometrie nástřihu znovu navrhne dorazy.

V Dorazech klikněte na doraz ve schématu nebo v tabulce. Zelená znamená vysunutý doraz. Kliknutí mění stav pro jediný posun nebo střih a upravuje posloupnost pro animaci a protokol. Při chybě klikněte na varování. Přesné pořadí příkazů zkontrolujte ve Všech pohybech.

## Práce ve verzi 0.36

Po výběru materiálu otevřete Nástřihový plán. Pro vlastní rozložení použijte Vlastní plán a Vložit vedle. Tažením modrého bodu díl otočíte. Vazba hran čeká na dvě hrany různých dílů. Návrhy porovnáte v nabídce Porovnat rozložení. Uložte vlastní uspořádání v Moje varianty a celý projekt jako .tech.

V Cyklu a dorazech zvolte Navrhnout dorazy nebo Rozmístit ručně. Přidejte doraz, přetáhněte jej do schématu a kliknutím v tabulce upravte okamžik vysunutí. Pro pružinový čep vyplňte průměrovou vůli a vyberte již vyražený otvor. Po změně rozložení zkontrolujte ruční dorazy tlačítkem Ověřit celý cyklus. Zobrazené kontroly platí pro 2D výukový model. Omezení eviduje STATUS.md.
