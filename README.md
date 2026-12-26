# TECHNOLOG 0.30

Rozbalte celou složku a otevřete index.html v aktuálním prohlížeči. Výukový prototyp. Pracuje lokálně. Otevírejte jen vlastní nebo důvěryhodné projekty.

V Projektu vyberte výstřižek, ověřte rozměry a nastavte materiál a tloušťku. V Nástřihu přesuňte díl, upravte úhel, vytvořte kopie nebo zvolte automatickou variantu. Náhled opakuje skupinu až dvanáctkrát. Tlačítko pro přizpůsobení upraví šířku a periodu podle poloh dílů. Změny geometrie obnovují cyklus a dorazy. Uložte vlastní projekt do .tech. Historie změn je dočasná.

- DXF v textovém formátu s jediným obrysem z LINE a ARC, uzavřené LWPOLYLINE včetně oblouků nebo CIRCLE. Otvory jako CIRCLE. Bez jednotek se předpokládají mm. Kružnice na obvodu se převádí na 128 úseček.
- STEP a IGES pro jeden plochý díl. Program převezme aproximaci největší rovinné plochy a odhaduje kruhové otvory. Nerozvíjí ohyby, nerozlišuje slepé a průchozí otvory a neurčuje tloušťku. Zkontrolujte orientaci, otvory i rozměry.
- SLDPRT se ukládá do podkladů projektu. Ze SolidWorks exportujte geometrii rozvinu zvlášť jako DXF nebo STEP.

Kontrola rozložení je dvourozměrná. Před použitím výsledků ověřte celý návrh, včetně druhého průchodu, technologických kroků a sil. Další požadavky popisuje REQUIREMENTS.md.

## Knihovny a testy

Lokální CAD převod používá [occt-import-js 0.0.23](https://www.npmjs.com/package/occt-import-js/v/0.0.23) a Open CASCADE. Licence jsou ve vendor. Soubor bytes.js obsahuje nezměněný occt-import-js.wasm z balíčku v Base64 v proměnné window.cadBytes pro čtení bez serveru.

Pro regresní test použijte Node.js, Chromium a npm install --no-save playwright occt-import-js@0.0.23. Příkaz node test.cjs očekává Chromium v /usr/bin/chromium nebo v cestě určené proměnnou CHROMIUM.

## Změny ve verzi 0.30

- V Projektu lze měřit mezi vrcholy a středy otvorů. Symetrické tolerance výstřižku slouží k dokumentaci. U DXF se oblouky aproximují úsečkami. Limit obrysu je 1000 vrcholů.
- U tabule zvolte směr pásu. U pásu a svitku zadejte skutečnou šířku polotovaru. Využití svitku se vztahuje na jednu periodu, u konečných délek počet celých skupin zohledňuje odpad na obou koncích každého pásu.
- Přichycení pracuje s obálkami do 1 mm. Přerovnání zkouší řádky a sloupce při zachování úhlů a zamčených poloh. Kontrola pracuje s obrysy. Druhý průchod zůstává předběžnou variantou.
- U dílu bez otvorů se stříhá v první stanici. U dílu s otvory se nejprve děruje, následuje volitelná prázdná stanice a obrys. Graf ukazuje ustálený zdvih pro stejný materiál a tloušťku.
- Výpočty nabízejí místní cvičení s kontrolou jednotky a procentní tolerancí nebo ruční zápis. Odpověď je třeba potvrdit u každého řádku. Studijní režim skrývá automatické výsledky ve výstupu, uživatel ho může přepnout. Nejde o ochranu přístupových práv. Tisk přes prohlížeč podporuje A4 a A3.
- Formát .tech verze 30 ukládá i kroky editoru, náhled, varianty, stav cyklu, odpovědi a nastavení tisku. Při načtení se automatické varianty přepočítají. Starší aplikace tyto projekty neotevřou.

## Zbývající části zadání

Nativní převod SLDPRT, obecné geometrické vazby a tečnost, nezávislý technologický krok, registrace a úplná simulace otočeného pásu, ruční rozdělení jednotlivých otvorů mezi více stanic, aktivní hrany ostřihovačů, pevné dorazy k ostřihu, úplná mechanika pružinových dorazů a prostorové kolize vyžadují další vývoj. Pro lis, návrhové tolerance a ověřené školní součinitele je třeba dodat metodiku. Chybí také oddělená oprávnění učitele, plně kótované konstrukční náčrty a automatické rozdělení výstupu do dvou PDF.
