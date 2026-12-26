# TECHNOLOG 0.29

Rozbalte celou složku a otevřete index.html v aktuálním prohlížeči. Výukový prototyp. Pracuje lokálně. Otevírejte jen vlastní nebo důvěryhodné projekty.

V Projektu vyberte výstřižek, ověřte rozměry a nastavte materiál a tloušťku. V Nástřihu přesuňte díl, upravte úhel, vytvořte kopie nebo zvolte automatickou variantu. Náhled opakuje skupinu až dvanáctkrát. Tlačítko pro přizpůsobení upraví šířku a periodu podle poloh dílů. Změny geometrie obnovují cyklus a dorazy. Uložte vlastní projekt do .tech. Historie změn je dočasná.

- DXF v textovém formátu s jediným obrysem z LINE, uzavřené přímkové LWPOLYLINE nebo CIRCLE. Otvory jako CIRCLE. Bez jednotek se předpokládají mm. Kružnice na obvodu se převádí na 128 úseček.
- STEP a IGES pro jeden plochý díl. Program převezme aproximaci největší rovinné plochy a odhaduje kruhové otvory. Nerozvíjí ohyby, nerozlišuje slepé a průchozí otvory a neurčuje tloušťku. Zkontrolujte orientaci, otvory i rozměry.
- SLDPRT se ukládá do podkladů projektu. Ze SolidWorks exportujte geometrii rozvinu zvlášť jako DXF nebo STEP.

Kontrola rozložení je dvourozměrná. Před použitím výsledků ověřte celý návrh, včetně druhého průchodu, technologických kroků a sil. Další požadavky popisuje REQUIREMENTS.md.

## Knihovny a testy

Lokální CAD převod používá [occt-import-js 0.0.23](https://www.npmjs.com/package/occt-import-js/v/0.0.23) a Open CASCADE. Licence jsou ve vendor. Soubor bytes.js obsahuje nezměněný occt-import-js.wasm z balíčku v Base64 v proměnné window.cadBytes pro čtení bez serveru.

Pro regresní test použijte Node.js, Chromium a npm install --no-save playwright occt-import-js@0.0.23. Příkaz node test.cjs očekává Chromium v /usr/bin/chromium nebo v cestě určené proměnnou CHROMIUM.
