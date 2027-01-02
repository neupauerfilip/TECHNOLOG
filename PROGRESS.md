# TECHNOLOG · Windows · 2C.2 · 30. 12. 2026

Pracovní větev `integration/desktop`. Změna se týká jen sestavení a zkoušky instalace. Web, jádro stříhání a oprávnění okna zůstávají beze změny. Instalátor se nevydává.

- Na e873f89 [selhalo ověření instalace](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52704614042). Electron pod názvem electron.exe hlásil app.isPackaged = false.
- Od d8cb901 tools/stage.mts přejmenuje kopii spustitelného souboru na TECHNOLOG.exe. tools/installed.mts spustí právě tento soubor a dál vyžaduje app.isPackaged = true.
- [Windows Server 2022](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52750772072) ověřil balíček NSIS v dočasné složce. Při startu je omezeno překládání síťových jmen. Playwright pak přepne okno do offline režimu, znovu načte editor a ověří navigator.onLine = false. Síť celého počítače se neodpojuje.
- Test načetl cube-mm.step, vybral plochu a ověřil krychli o hraně 1 000 mm. Povrch 6 000 000 mm², objem 1 000 000 000 mm³ a těžiště při rovnoměrné hustotě (500, 500, 500) mm. Projekt uložený v IndexedDB prošel obnovou i opakovaným měřením ve druhé instalaci a při návratu k první.
- Balíčky 0.0.1 a 0.0.2 jsou interní označení stejného kódu se změnou verze v metadatech. Test dokládá sdílení místního profilu mezi instalacemi. Migrace mezi odlišnými datovými schématy a obnova přerušené aktualizace zůstávají otevřené.

## Ověření a pokračování

Lokálně prošly npm run test:core, npm run build:desktop, node build-offline.cjs --check a git diff --check. Na Windows prošly testy jádra, procesu, okna a instalace i všech 15 regresních sad na d8cb901.

## 2C.2b · Přerušení během instalace

V [běhu Windows](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52753224543) na cee6226 prošel test přerušení instalátoru NSIS. Změny jsou omezené na tools/test-install.nsi, tools/verify-install.ps1 a tools/installed.mts.

1. Původní verze 0.0.1 uložila projekt s krychlí STEP. Test zaznamenal cesty a SHA-256 souborů této instalace.
2. V oddělené složce se rozbalila data 0.0.2. Po ověření verze test ukončil vlastní proces instalátoru před zápisem TECHNOLOG.exe. Nedokončená kopie neměla spouštěcí soubor.
3. Původní soubory se shodovaly. Verze 0.0.1 otevřela místní projekt offline a zopakovala měření. Po dokončené instalaci do další čisté složky prošla obnova a měření v 0.0.2 i znovu v 0.0.1. Každé spuštění kontrolovalo app.isPackaged a app.getVersion().

Lokálně prošly npm run test:core, npm run build:desktop, kontrola offline inventáře a git diff --check. Na Windows prošly testy procesu, okna a instalace i všech 15 regresních sad.

Tento kontrolovaný bod přerušení nepokrývá výpadek napájení během zápisu, migraci schématu ani automatické přepínání verzí. Zkouška probíhá na jednorázovém runneru bez vydání instalačního souboru.

## 2C.2c · Kontrola souborů před spuštěním v testu

Základ 90434f8. V b0c017e přibylo porovnání relativních cest a SHA-256 souborů a lokální zkoušky. V 178dc90 jej používá testovací spouštěč Windows. Pro každou interní verzi se před sestavením NSIS uloží reference v dist mimo obě instalace. Nečitelná nebo neshodná kopie se přeskočí. Pokud nevyhovuje žádná, test ukončí výběr chybou před voláním Electronu.

- Lokálně prošly npm run test:core, npm run build:desktop, kontrola offline inventáře a git diff --check. Testy pokrývají změnu obsahu stejné délky, dodatečný a chybějící soubor, obnovení původního obsahu i selhání obou kopií.
- [Windows 52758172889](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52758172889) mění jediný bajt resources/app/index.html v dočasné 0.0.2. Před startem byla odmítnuta. Ověřená 0.0.1 otevřela místní projekt a změřila krychli STEP offline. Po vrácení bajtu prošlo měření i v 0.0.2 a znovu v 0.0.1. Prošly také testy procesu, okna, přerušení instalace a všech 15 regresních sad.

Rozsah je interní test. Přímé spuštění TECHNOLOG.exe tuto kontrolu nemá. Otisk vůči místnímu sestavení neověřuje vydavatele. Obě verze mají shodné datové schéma. Web ani běhové jádro se nemění.

## 2C.2d · Selhání startu po úspěšné kontrole souborů

Základ 64d2d0f. V 69cbc11 přidán startVerified v tools/integrity.mts a lokální testy. V 45ee7b7 a d3ce858 jej používá tools/installed.mts z tools/verify-install.ps1. Vyzkouší nejvýše dvě složky v pořadí nová, původní. Před každým startem ověří instalaci. Po vyčerpání možností vrací AggregateError. Chyba po převzetí editoru, například při čtení projektu, nevyvolá další start.

- Lokálně prošly npm run test:core, npm run build:desktop, kontrola offline inventáře a git diff --check. Po změně načasování prošly node tests/integrity.mts a npm run check.
- [První Windows test](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52762112522) potvrdil obnovu, ale v dvojitém selhání nedoložil druhé ukončení s kódem 71. Řízené ukončení se nyní provede po načtení stránky před převzetím editoru. Kontrola kódu zůstala zachována.
- [Windows d3ce858](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52762583223) ověřil skutečné procesy. Po ukončení 0.0.2 nastartovala 0.0.1 a obnovila uložený projekt s měřením STEP offline. Při ukončení obou verzí test požaduje právě dva pokusy a dvě potvrzená ukončení ve stejném pořadí. Následující samostatné zkoušky obou verzí ověřují dostupnost dat. Log potvrdil kód 71 u všech tří řízených ukončení. Prošlo všech 15 regresních sad včetně kontroly stávajícího editoru.

Rozsah je testovací spouštěč na jednorázovém Windows. Jde o řízený konec procesu, nikoli zamrznutí. Přímé spuštění TECHNOLOG.exe není tímto testem upraveno. Web, stříhání a uživatelská data zůstávají beze změny.

## 2C.2e · Čekání na připravenost editoru

Základ 1411894. V 44dfaa3 přibyly tools/startup.mts, zastavení výběru při UnconfirmedExit v tools/integrity.mts a zkoušky v tests/integrity.mts. V 4905999 na ně navazuje testovací spouštěč tools/installed.mts a scénář timeout v tools/verify-install.ps1.

Po získání procesu má příprava okna limit 45 s a odpověď hlavního procesu 10 s. Při chybě požádá spouštěč o zavření. Po 3 s bez potvrzeného konce může ukončit vlastní testovací proces. Pokud do dalších 10 s nepřijde událost exit, výběr se zastaví. Pokud spouštěč nezíská přístup ke spuštěnému procesu, také nelze přejít na další kopii. Nanejvýš dva pokusy. Limity jsou parametry testovacího spouštěče.

- Lokálně prošly npm run test:core, npm run build:desktop, node build-offline.cjs --check a git diff --check. Testy zahrnují řádné zavření, vynucený konec i zákaz druhého pokusu bez potvrzeného ukončení.
- [Windows 52774499410](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52774499410) zablokoval hlavní vlákno nové kopie po načtení stránky na dobu až 10 s. Test zkrátil čekání na odpověď na 800 ms a na zavření na 500 ms. Potvrdil překročení limitu, vynucené ukončení, událost exit před druhým pokusem a obnovu místního projektu s měřením STEP v 0.0.1. Prošly také předchozí scénáře a všech 15 regresních sad.

Platí pro izolovaný testovací spouštěč. Přímý start TECHNOLOG.exe ani skutečný uživatelský profil se nemění. Zkouška nezahrnuje výpadek při zápisu dat, migraci schémat či podpis vydavatele. Instalátor se nevydává.

## E2 · Vizuální porovnání s webem 0.61

Základ f9e6ffc. Změny 5ded5be a 36f2106 zahrnují tests/visual.mts, npm run test:visual, tsconfig.desktop.json a workflow desktop-integration. První běh 52775857160 nedokončil zachycení skrytého okna. Test nyní aktivuje jednotlivá okna a udržuje vykreslování na pozadí pouze v testovacím procesu.

[Windows 52776672408](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52776672408) porovnal webový kód z 8b17e4c1866d9c599232f5d6347c4eada20c9f97 a desktopové okno v oddělených profilech stejného Chromium v Electronu. Úvod, nástřih a cyklus s dorazy × grafitový a světlý motiv × 1280 × 800 a 1024 × 768 CSS pixelů. Pás 2 000 mm, dva průchody a stejný výchozí díl. Porovnává se geometrie i obraz od záhlaví po spodní navigaci, včetně obsahu pod okrajem okna. Stav připojení v patičce, systémový rám okna a nová funkce měření STEP se neporovnávají.

Všech 12 dvojic se shodovalo bez rozdílných pixelů, bez vodorovného přetečení stránky. Samostatná kontrola 24 stažených PNG přes cmp potvrdila shodu. Prošly také testy instalace a všech 15 regresních sad. Snímky vestavěné ukázky jsou v artefaktu visual-061 po 7 dní. Lokálně prošly npm run test:core, npm run build:desktop, kontrola diffu a vykreslení referenčních scén v Chromiu.

### Zjištění ve společné předloze
- Na začátku cyklu se překrývají D2 a D3 v obou motivech. Viditelné i ve snímku cycle-1024-graphite-desktop.png. Lokální měření průniku obálek textu v Chromiu dalo přibližně 16 px.
- Upozornění pod schématem má v grafitovém motivu text #b2bdc7 na #fff1d2, kontrast 1,71 ku 1 oproti 6,11 ku 1 ve světlém motivu. Výpočet z relativních jasů sRGB podle WCAG 2.2.

## E2 · Čitelnost a instalace pro uživatele

- e04cc91 přesouvá označení indexovacího čepu ke stavu čepu a zachovává polohu i časování. Text upozornění v obou motivech má kontrast 7,62 ku 1. V místním Chromiu před opravou překryv D2 a D3 v šesti kombinacích, po opravě žádný (390, 1024, 1280 px × dva motivy). Lokálně prošlo 15 sad npm test, kontrola sestavení a inventáře.
- Běh 52782972570 odhalil rozdílnou šířku pro měření opravených textů a celostránkové snímání. Po porovnání PNG změna 9a4dfb4 sjednotila posuvníky. [Windows 52783330895](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52783330895) ověřil všech 12 dvojic a všech 15 regresních sad. Test dovolí obrazové rozdíly pouze v obálkách měněných popisků a upozornění s okrajem 4 px. Zvlášť kontroluje čísla dorazů, nepřekrývání, kontrast nejméně 4,5 ku 1 a shodu dat. Potvrzeno také prohlídkou snímku cycle-1024-graphite-desktop.png.
- 4bbef13 vytváří z referenčního inventáře příkazy NSIS pro odstranění jednotlivých souborů a prázdných složek. Test tests/removal.mts odmítá prázdné seznamy, zástupné znaky, absolutní cesty a průchod do nadřazené složky.
- 01ab187 přidává český interní instalátor tools/windows-user.nsi. V čistém prostředí Windows prošla instalace /S, registrace HKCU, kontrola cíle zástupce, spuštění nainstalovaného TECHNOLOG.exe a obnova STEP offline. Opakovaná instalace do obsazené složky byla odmítnuta. Po odinstalaci zůstala kontrolní uživatelská data a starší kopie změřila uložený STEP.

### Hranice ověření

Instalační soubor se v CI nezveřejňuje. Ověřen je tichý režim na Windows Server 2022. Klikací průvodce, běžný účet bez členství ve správcích a podpis vydavatele zatím ověřeny nejsou. Zástupce spouští aplikaci přímo. Testovací spouštěč s kontrolou verzí není součástí tohoto zástupce. Pokud uživatel přidá vlastní soubory do instalační složky, další instalace do obsazené složky ji nepřepíše. Veřejný web se nezměnil.

## E2 · Český průvodce a spuštění z nabídky Start

Navazuje na 94ca38f. V d7cc4a1 [Windows 52787964271](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52787964271) ověřil skutečná tlačítka Storno, Instalovat, Dokončit, Odinstalovat a Zavřít přes tools/wizard.ps1 a tools/verify-install.ps1. Po stornu nezůstala instalace, registrace ani zástupce. Prošla obnova STEP a 15 regresních sad.

Na 189b336 se cíl zástupce změnil na TechnologStart.exe. Nativní adaptér tools/WindowsLauncher.cs používá .NET Framework ve Windows, aby mohl nezávisle zkontrolovat soubory Electronu ještě před jejich spuštěním. Do sestavení ukládá dvě reference z čistého inventáře. Po kontrole spustí nejvýše dvě kopie v pořadí 0.0.2 a 0.0.1. Zámek chrání před opakovaným startem přes zástupce v jedné relaci. Při spuštění touto cestou src/desktop/main.mts zobrazí okno až po ověření připravenosti editoru. Předchozí kopie má označení v záhlaví. Přímý start TECHNOLOG.exe tuto cestu nepoužívá.

[Windows 52788945346](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52788945346) na jednorázovém runneru otevřel skutečný odkaz .lnk, ověřil cestu a titulek 0.0.2 a po změně index.html v dočasné instalaci stejnou cestou otevřel 0.0.1. Předchozí kopie byla pro test připravena vedle nové. Instalační balíček ji automaticky nepřidává. Samostatně proběhla obnova projektu, měření STEP, odinstalace a kontrola zachování uživatelského souboru. Prošlo všech 12 vizuálních porovnání a 15 regresních sad. Lokálně prošly npm run test:core, npm run build:desktop a kontrola diffu.

Dosud bez veřejného vydání a bez změny webu nebo stříhání. Verze jsou syntetické se stejným schématem. Kontrola otisků neověřuje podpis vydavatele. Následující ověření doplňuje samostatné testy Playwrightu.

## E2 · Nativní obnova po zamrznutí

[Windows 52929151604](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52929151604) ověřil a8b2336 přes zástupce Start. Po nasimulovaném zamrznutí před zobrazením okna skončil proces 0.0.2 za 45,086 s. Ověřená kopie 0.0.1 začala o 380 ms později. Návrat prošel i při předčasném ukončení. Bez starší kopie po předčasném ukončení spouštěč ohlásil chybu a skončil s kódem 3 bez dalšího pokusu.

Test sestavuje nezměněný WindowsLauncher.cs s otisky izolované zkušební kopie. Po vrácení původní instalace prošlo otevření 0.0.2 přes Start a samostatná offline obnova a přeměření STEP kostky o hraně 1 000 mm. Prošly také odinstalace, vizuální kontrola a 15 regresních sad. Zkouška pokrývá spuštění, nikoli zamrznutí během editace. Instalátor stále nepřidává předchozí verzi automaticky.

Další krok pro E3 je připravit izolovaný test SQLite a návratu ke kopii projektu před migrací. Zachovat původní .tech beze změny.

## 3A.1 · SQLite a návrat ke kopii

[Windows 52930693053](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52930693053) i Linux ověřily b54c77b přes Node 24. Dva archivy .tech z fixtures zůstaly bajtově shodné po opětovném otevření, návratu transakce po výjimce a obnově z ověřené kopie do nového souboru po poškození pracovní databáze. Prošla i migrace s kontrolními součty a odmítnutí opakované migrace. Na obou systémech prošlo 15 regresních sad. Windows navíc ověřil proces, okno, vzhled, instalaci, obnovu a odinstalaci.

Pouze izolovaný test v tests/sqlite.mts, bez změny ukládání v editoru nebo veřejného vydání. Schémata 1 a 2 jsou zkušební. Další krok 3A.2 je ověřit nedostatek místa přes max_page_count a ukončení samostatného procesu před COMMIT. Po novém otevření požadovat původní verzi, neporušené archivy a čitelnou zálohu.

## 3A.2 · Nedostatek místa a pád zapisujícího procesu

[Windows 52932751027](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52932751027) a Linux ověřily ba28fe1. Po SQLITE_FULL vyvolaném limitem max_page_count i po násilném ukončení testovacího procesu před COMMIT zůstala zachována verze 1, oba archivy .tech odpovídaly předlohám po bajtech a záloha byla čitelná. Test pádu ověřuje růst souboru a přítomnost žurnálu před obnovou. Prošlo 15 regresních sad na každém systému a kontrola vzhledu, instalace, obnovy a odinstalace na Windows.

Pouze izolovaný test Node 24 v režimu DELETE. Fyzicky plný nebo odpojený disk, výpadek proudu a zápis z editoru nejsou ověřeny. Bez změny uživatelských dat nebo běhových souborů. Další krok 3A.3 je ověřit nativní SQLite v odděleném procesu Electronu na Windows se zkušební kopií .tech včetně opětovného otevření po restartu procesu.

## 3A.3 · SQLite v samostatném procesu Electronu

[Windows 52940713868](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52940713868) ověřil 1485877 v Electronu 45.8.3. První pomocný proces zapsal dva balíčky .tech do SQLite. Po jeho ukončení a smazání vstupních kopií druhý proces otevřel databázi jen pro čtení, ověřil integritu, verzi a počet záznamů a obnovil oba archivy. Jejich bajty souhlasily s předlohami. Prošly také testy procesu geometrie, okna, vzhledu, instalace, obnovy a odinstalace. Na Linuxu proběhla kontrola zápisu a čtení v Node 24 a sestavení desktopu. Na každém systému prošlo 15 regresních sad.

Pouze testovací kód bez změny webu, editoru a jeho ukládání. Restart se týkal databázového procesu. Další krok 3A.4 je ověřit stejné archivy po úplném ukončení a novém startu testovací aplikace Electronu v odděleném profilu. Původní .tech ponechat beze změny.

## 3A.4 · Úplný restart testovací aplikace

[Windows 52942482420](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52942482420) ověřil 5d4d407 v Electronu 45.8.3. Po ukončení procesu 3792 a odstranění vstupních kopií proces 5264 obnovil oba archivy z nativní SQLite ve stejném dočasném profilu. Editor načetl šířky 66 a 129 mm, periodu 93 mm, tloušťku 3 mm, 3 dorazy, 87 akcí a jednu přílohu. Po ukončení druhé instance souhlasily bajty obou původních i obnovených archivů. Na Windows prošlo také ověření vzhledu, instalace, obnovy a odinstalace. Na Windows i Linuxu prošlo 15 regresních sad.

Pouze testovací propojení se skutečným oknem editoru. Běžné ukládání a veřejný web beze změny. Další krok 3A.5 je ověřit v izolovaném profilu uložení změny v editoru jako nové revize, obnovení obou revizí po restartu a zachování druhého projektu i zdrojových .tech.

## 3A.5 · Obnovení původního projektu a revize B

[Windows 52944022608](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52944022608) ověřil 7e01210. V editoru se změnila revize a poznámka v32-45.tech. SQLite uložila nový archiv odděleně a odmítla duplicitní klíč i odkaz na chybějící projekt. Po ukončení procesu 2916 a odstranění vstupních kopií proces 4004 otevřel revizi B, původní projekt a nezměněný v32-46.tech. Prošly kontroly údajů v editoru, shody všech tří archivů s předlohami, vzhledu, instalace, obnovy a odinstalace. Linux ověřil změnu formuláře v Chromium a zápis i obnovu přes Node. Oba systémy dokončily 15 regresních sad.

Ověřeno pouze pro jednu přidanou revizi v dočasném profilu. Běžné ukládání, web a stříhání beze změny. Další krok 3A.6 je oddělit vytvoření schématu od přidání revize, ověřit postupné přidání B a C a odmítnutí zápisu ze zastaralé verze bez přepsání historie.

## 3A.6 · Revize B a C a ochrana před zastaralým zápisem

[Windows 52946443222](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52946443222) ověřil 8d34927. Vytvoření tabulky je oddělené od přidání revizí. Podmíněný zápis do SQLite po uložení C odmítl pokus vycházející z B. Dvě spojení ověřila postupný konflikt a nezávislé číslování projektů. Po restartu Electronu editor načetl C, B, původní v32-45.tech a nezměněný v32-46.tech. Všechny čtyři archivy odpovídaly předlohám po bajtech. Windows ověřil vzhled, instalaci, obnovu a odinstalaci. Linux ověřil formulář přes Chromium a zápisy přes Node. Oba systémy dokončily 15 regresních sad.

Pouze izolovaný profil bez veřejného vydání. Přístup k revizím v běžném editoru dosud chybí. Další krok 3A.7 je ověřit ve zkušebním profilu zachování rozpracované kopie při konfliktu a její uložení jako samostatného projektu bez zásahu do původní historie.

## 3A.7 · Samostatný projekt po konfliktu

[Windows 52949497952](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52949497952) ověřil 7d53bbd s úpravou testu e4112de. Po zápisu C databáze uchovala odlišnou změnu X vycházející z B. Druhá instance Electronu odmítla obsazený název a uložila X samostatně. Třetí instance otevřela X, C, B a oba původní projekty. Všech pět archivů odpovídalo po bajtech. Test dvou spojení ověřil zachování dvou kopií i po umělé chybě během přenosu a vlastní historii nového projektu.

První běh 52948172222 selhal v offline regresi na počtu mezipamětí (5 místo 2). Test nyní čeká na aktivaci a kontroluje přesné názvy obou verzí. Na Linuxu prošel dvakrát samostatně i v celé sadě. Linux i Windows dokončily 15 sad. Windows ověřil také vzhled, instalaci, obnovu a odinstalaci.

Zatím pouze testovací profil. Název vybírá test, běžný editor nemá dialog konfliktu. Veřejný web a stříhání beze změny. Další krok 3A.8 je uchovat automaticky uloženou rozpracovanou verzi v SQLite odděleně od historie a ověřit obnovu poslední potvrzené kopie po pádu.

## 3A.8 · Automatické ukládání a obnova po přerušení zápisu

[Windows 52953227185](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52953227185) ověřil be7fbbc. Po dvou změnách poznámky nad C vznikl oddělený snímek. Další proces Node byl ukončen během nové transakce po zápisu stránek před COMMIT. Po obnově žurnálu se v Electronu otevřela poslední potvrzená kopie a všech pět původních archivů. Ověřeno pořadí, izolace relací a kontrola otisku. Na Windows prošla instalace i obnova, na Linuxu zkouška v Chromium a na obou systémech 15 regresních sad. Zkouška nezachrání změnu před prvním úspěšným zápisem. Další krok je 3A.9, přenos záloh projektů mezi databázemi.

## 3A.9 · Záloha projektových dat

[Windows 52954003822](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52954003822) ověřil 6714b6c. Dvě samostatné lokální databáze ověřily úplný i výběrový přenos projektů, náhled, shodu po opětovném exportu, ochranu proti přepsání existujícího souboru, bezpečnostní kopii před náhradou a návrat po chybě během obnovy. Prošlo 15 sad na každém systému. Přenos na dvou fyzických počítačích dosud neověřen. Formát .techbackup v1 pro projektová data má limit 128 MiB a neobsahuje samostatné knihovny ani nastavení. Další krok je 3A.10, ovládání ve vývojovém desktopu.

## 3A.10 · Nabídka Projekty ve vývojovém desktopu

Spuštění, použití a omezení popisuje [PROJECTS-DESKTOP.md](PROJECTS-DESKTOP.md). Běžné spuštění a instalátor se nemění. První běh 53064096234 odhalil nadbytečnou pracovní kopii při přepnutí verze. Oprava 1f200b3 nad 48b8868 porovnává změny před uložením a čísluje kopie podle výchozí verze.

[Windows 53064308770](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53064308770) ověřil nabídku s reálným editorem a samostatným databázovým procesem. Prošlo založení, automatická kopie, revize 2, návrat k verzi 1, řešení konfliktu samostatnou kopií, načtení konceptu, záloha a přidání obnovených projektů. Dialogy byly zodpovězeny automaticky. Ověřen vzhled stávající aplikace, instalace i obnova. Na Windows a Linuxu prošlo po 15 regresních sadách.

Pro další práci zbývá ruční kontrola ergonomie, zkouška přenosu mezi dvěma skutečnými počítači, ověření větších dat a řízený převod starších databází. Dále podle kapitoly 7 a ROADMAP.md navazuje příprava oblastí knihovny a zdrojů etapy 3B. Bez veřejného vydání a bez změny funkčního jádra stříhání.

## 3B.1 · Oblasti a evidence zdrojů

8cf4d1c přidává 16 stabilních kódů, popisky, lokální hledání, historii osobních zdrojů a citaci API měření STEP. [Windows 53073975518](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53073975518) prošel. Při první linuxové regresi vykázal simulovaný dotyk 40,99999567 místo 41 mm. 94b996d proto odděluje přesnost simulovaného vstupu od přesného zachování skutečné polohy po přisunutí. Bez úpravy editoru.

[Windows 53074340315](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53074340315) a Linux ověřily nové testy a 15 regresních sad. Windows navíc ověřily procesy, vzhled, projektovou nabídku, instalaci a obnovu. Rozsah a návrat popisuje [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md). Zatím bez uživatelského rozhraní knihovny, přenosu jejích revizí, odborných tabulek či napojení na výpočty.

Další úkol 3B.2 je ověřit konzistentní zálohu společné databáze a obnovu do nového souboru včetně zdrojů, historie a projektů. Prověřit přerušení zápisu, poškozený soubor, neznámou verzi a zachování originálu. Teprve poté připojit čtení v odděleném vývojovém profilu.

## 3B.2 · 1. 1. 2027 · integration/desktop

Výchozí 029f71f. d8b5241 přidává úplnou zálohu a obnovu do nového souboru nad SQLite v4 s knihovnou v1 i bez ní. Test ověřil přenos potvrzených projektů, revizí, konfliktů, konceptů a zdrojů, odmítnutí přepisu, neznámé verze a poškození i zrušení probíhající obnovy. Viz [formát a omezení](LIBRARY-DESKTOP.md). Jen vývojové rozhraní, bez změny instalátoru, webu a stříhání.

[První běh](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53124878008) prošel testy dat, ale Windows zamkly složku předchozí verze v instalačním testu. db1c3b3 umožňuje pouze při chybě sdílení čekat nejvýše 5 sekund a kontroluje skutečné přesunutí složky. [Opakovaný běh](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53125602451) prošel včetně instalace, obnovy, oken a vzhledu. Linux a Windows po 15 regresních sadách.

Další úkol 3B.3 je čtení zdrojů přes databázový proces odděleného profilu desktop:projects. Bez automatické změny databáze v4 bez knihovny, s otestováním osobních revizí a odmítnutí neznámé verze. Před uživatelským zpřístupněním záloh dořešit podporu disků bez pevných odkazů, úklid po tvrdém pádu a rozlišení obou formátů v nabídce.

## 3B.3 · 1. 1. 2027 · integration/desktop

Výchozí 37dd526. Commit 349f7ce připojil čtecí příkazy references a reference k databázovému procesu a nativní nabídku Odborné zdroje k desktop:projects. Podrobnosti viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md). Bez změn webu, instalátoru a jádra stříhání.

[Windows 53130522492](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53130522492) ověřil čtení v4 bez změny bajtů, historii osobních zdrojů, nabídku Electronu s automatickými odpověďmi, dostupnost projektů při neznámé verzi knihovny, opětovné načtení, zálohy, instalaci, obnovu a vizuální regresi. Na Linuxu i Windows prošlo 15 regresních sad. Ruční ergonomie a práce s velkými katalogy čekají na ověření.

Další úkol 3B.4 je připravit řízené založení osobní knihovny na kopii profilu v4 s předchozí ověřenou zálohou, explicitní volbou a návratem při chybě. Čtení zůstane bez migrace. Zápis osobních zdrojů přes UI není součástí 3B.3. Otevřená omezení záloh z 3B.2 trvají.

## 3B.4 · 1. 1. 2027 · integration/desktop

Výchozí e73bab4. Commit 5e216d8 přidává do nabídky Odborné zdroje v desktop:projects potvrzené založení prázdné osobní knihovny. Před zápisem proběhne automatická záloha, obnova do nového souboru a zkouška přechodu na kopii. Omezení a postup návratu viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md). Záloha je místní, nešifrovaná a vyžaduje podporu pevných odkazů. Obnova celé databáze zatím nemá uživatelské ovládání.

[Windows 53135225815](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53135225815) ověřil obsazený cíl, SQLITE_FULL, rollback, WAL, zámek zápisu, obnovu, zrušení a potvrzení v nabídce s automatickými odpověďmi, zákaz opakování, historii, vzhled, instalaci a obnovu aplikace. Na Windows i Linuxu prošlo všech 15 regresních sad. Bez změny webu, instalátoru a jádra stříhání.

Další úkol 3B.5 je přidání prvního osobního zdroje ve vývojovém profilu. Ověřit povinná pole, volbu oblasti, ochranu základní vrstvy, výchozí neověřená práva, zrušení formuláře a načtení po restartu. Bez automatického schvalování, publikování nebo přenosu do výpočtů.

## 3B.5 · 1. 1. 2027 · integration/desktop

Výchozí fae76c6. Commit 0ec68fe doplňuje do desktop:projects formulář Odborné zdroje → Přidat vlastní zdroj. Bez změny schématu, jádra stříhání, webu a instalátoru. Postup a meze viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md).

[Windows 53140599163](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53140599163) ověřil povinná pole, volbu oblasti, zrušení, vytvoření, detail a v samostatném testu přečtení osobní citace po restartu Electronu. Ověřena ochrana základní vrstvy a neověřená práva, projekty, zálohy, vzhled, instalace a obnova. Na Linuxu i Windows prošlo 15 regresních sad. Zbývá ruční kontrola ergonomie a DPI.

Další úkol 3B.6 je úprava vlastní citace jako nové revize s ochranou proti souběžnému přepisu, ověřením původní revize po restartu a zachováním všech údajů, které formulář nepokrývá. Neměnit vestavěný zdroj ani přenášet schválení na změněný obsah. Bez publikování a vazby na výpočty.

## 3B.6 · 1. 1. 2027 · integration/desktop

Výchozí 4f7942a. Commit a412771 umožňuje upravovat poslední revizi osobní citace. Původní znění, vedlejší oblasti a metadata zůstávají zachovány. Změněný obsah vyžaduje nové ověření. Při souběžné úpravě lze uložit pole formuláře samostatně. Bez změny schématu, jádra stříhání a webu. Viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md).

[První běh](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53150895332) ověřil revize, ale při úklidu instalačního testu narazil na zamčenou složku. Původní příčina před úklidem není potvrzená. a128678 upravuje jen testy, ověřuje trvání okna, zaznamenává chybu před úklidem a omezeně opakuje přesun při zámku. [Druhý běh Windows](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53151553807) prošel včetně úprav, historie po restartu, kopie při konfliktu, instalace, obnovy a vzhledu. Linux i Windows po 15 regresních sadách.

Navazuje 3B.7. Zpřístupnit stávající offline hledání v uživatelském rozhraní zdrojů, filtrovat podle oblasti, rozlišit shodná označení a ověřit česky psané dotazy s diakritikou i bez ní. Zachovat přístup k detailu a historii každé nalezené citace.

## 3B.7 · 1. 1. 2027 · integration/desktop

Výchozí 90ae6b7. Commit 70bf6e7 přidává Odborné zdroje → Vyhledat zdroj v desktop:projects. Podporuje text bez diakritiky, filtr 16 oblastí, samostatný výběr shodných označení a otevření konkrétní historie. Bez migrace, změny webu, jádra stříhání a instalátoru. Viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md).

[Windows 53158178515](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53158178515) ověřil index, hledání v Electronu, české dotazy, filtr, prázdný výsledek, reset, shodná označení, historii, zrušení, vzhled, instalaci a obnovu. Windows i Linux po 15 regresních sadách. V Chromium navíc ověřeno samostatné vykreslení při 820 a 370 px se syntetickými duplicitami, včetně výběru po filtraci.

Navazuje 3B.8. Změřit načítání a filtrování na větším syntetickém katalogu, omezit počet současně vykreslených položek podle výsledků a zachovat výběr podle ID i klávesnicí. Bez importu soukromých dokumentů či odhadovaných odborných hodnot.

## 3B.8 · 1. 1. 2027 · integration/desktop

Výchozí a4bf5e5. Commit db8466a omezuje vykreslení na 50 výsledků, podporuje průchod klávesnicí a pro oblasti nad 20 zdrojů otevírá hledání s předvolenou oblastí. Index se nadále načítá celý. Schéma, veřejný web, instalátor a stříhání beze změny.

[Windows 53162228998](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53162228998) prošel včetně Electronu se SQLite, výběru LOAD-4999, vizuální kontroly, instalace a obnovy. Otevření hledání 216 ms a filtr 5,3 ms v jednom běhu s 5 000 přidanými citacemi. Na Linuxu i Windows prošlo 15 regresních sad a navíc tests/reference-results.mts při šířkách 820 a 370 px. Medián filtru v samostatném testu Chromium na Linuxu klesl z 322,2 na 5,4 ms. Podmínky a omezení viz [LIBRARY-DESKTOP.md](LIBRARY-DESKTOP.md).

Navržený další krok 3B.9 je otestovat datový model vlastní materiálové karty s vazbou na konkrétní revizi zdroje, jednotkami a chybějícími hodnotami. Nejprve v izolovaných testech bez migrace a bez napojení na výpočty stříhání.

## 3B.9 a 3B.10 · 1. 1. 2027 · integration/desktop

Výchozí ad78105. Commit 5a99b17 zavádí první sadu podmíněných vlastností, jednotky a přesné revize zdrojů. Commit eb1d967 ověřuje historii osobních karet a obnovu v izolované SQLite. Bez aktivace v profilu, bez materiálového GUI a napojení na výpočty. Žádné skutečné katalogové údaje nepřidány. Podrobnosti a návrat viz LIBRARY-DESKTOP.md.

V bězích 53164617396 a 53164829399 prošly nové testy, ale Windows odmítl přesun dočasné instalační složky. Commit 58176ab rozšiřuje pouze testovací skript o opakování při ERROR_ACCESS_DENIED do 5 s s kontrolou cest. [Windows 53165442920](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53165442920) prošel včetně obou testů karet, vizuální regrese dosavadního rozhraní, obnovy po zamrznutí, instalace, odinstalace a 15 sad. Při úspěšném běhu se odepření přístupu neopakovalo, větev opakování proto zatím nemá přímý důkaz. Linux rovněž 15 sad a oba nové testy.

Další 3B.11. Ověřit bezpečné zapnutí úložiště na kopii profilu s předchozí zálohou a zkušební obnovou. Otestovat konflikt, plný disk, přerušení a návrat. Pak zpřístupnit karty přes databázový proces a po dokončení grafického rozhraní dodat náhled skutečné karty s označenými testovacími daty. Veřejný web a jádro stříhání beze změny.

## 3B.11 až 3B.13 · 1. 1. 2027 · integration/desktop

Výchozí 74f9965. Commit 84d3c34 ověřuje aktivaci úložiště na kopii až po obnově zálohy. Commit 91dfe5e přidává čtení konkrétní revize a seznamu přes databázový proces. Commit 119dc47 přidává okno pro čtení existujících materiálových karet v desktop:projects. Podmínky a zdroj se mění podle vybrané vlastnosti. Snímky pro uživatele vznikly přímo z komponenty v Chromium při 1100 a 390 px se syntetickými údaji. Profil bez karet se nemění. Žádné zapnutí v běžném profilu, změna veřejného webu ani změna stříhání.

[Windows 53167432146](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53167432146) ověřil aktivaci, přerušení před COMMIT, SQLITE_FULL, souběh, obnovu, Electron včetně skutečného výběru karty, izolaci, instalaci, odinstalaci, obnovu projektu a vizuální regrese. Linux i Windows po 15 sadách a navíc MATERIAL VIEW OK při 1100, 390 a 820 px v češtině a angličtině. Detaily a omezení viz LIBRARY-DESKTOP.md.

Navazuje 3B.14. Připravit příkazy zápisu vlastní karty přes oddělený proces na dočasné kopii. Ověřit přidělení osobního ID, konflikt revizí, kontrolu zdroje, opětovné načtení po restartu a odmítnutí nepovolených polí. Pak editor, filtrovaný výběr pro větší katalog a explicitní aktivace po záloze. Do té doby žádný zápis z GUI ani použití v odborných výpočtech.

## 3B.14–15 · 1. 1. 2027 · integration/desktop

Výchozí 09c4579. ff7c8d6 přidává kontrolované příkazy zápisu vlastní karty, 4b17df4 editor ve vývojovém profilu desktop:projects. Postup aktivace po záloze, návrat, úpravy a omezení viz LIBRARY-DESKTOP.md. Veřejný web, vydávaný instalátor a stříhání beze změny. Uživatelský profil nebyl migrován.

[Windows 53170285608](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53170285608) ověřil založení po záloze, uložení a úpravu přes Electron, načtení obou revizí dalším procesem, vizuální regrese, instalaci a obnovu. Windows a Linux po 15 sadách a navíc formulář v Chromium při 390, 820 a 1100 px. Konflikt byl ověřen odděleně v SQLite a simulací odpovědi v editoru. Snímky pro uživatele zachycují skutečný formulář se syntetickými hodnotami, mobilní rozměr je emulovaný.

Navazuje 3B.16. Nahradit dlouhé nativní seznamy karet vyhledáváním podle názvu a označení, zobrazit historii s možností otevřít konkrétní revizi. Před propojením s výpočty doplnit záznam použitých hodnot v projektu a ověřit jejich odbornou platnost. Bez automatického přebírání vlastních údajů do stříhání.

## 3B.16 · 2. 1. 2027 · integration/desktop

Výchozí 2f7bd1e. Commity 98874f8 a 89ed5f9 přidávají hledání a kombinované filtry v seznamech aktuálních karet, čtení historie vybraného ID a výběr přesné revize bez možnosti úprav v historii. 8ef0d1e řeší zavření detailu křížkem ve Windows po selhání běhu 53271966477. 7e2d8f5 po chybě přejmenování používané složky v běhu 53272180530 přesouvá kontrolu chybějící předchozí verze před její instalaci na testovacím stroji. Beze změny spouštěče, vydávaného instalátoru, veřejného webu, schématu a jádra stříhání.

[Windows 53272934638](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53272934638) prošel včetně výběru historie, hodnoty 12,5 MPa před úpravou na 14 MPa, zavření okna a zachování filtru, obnovy projektů a instalace. Linux a Windows po 15 sadách a navíc test katalogu v Chromium s 5 000 umělými kartami při 390, 820 a 1010 px. Šířky jsou simulované. Viz LIBRARY-DESKTOP.md. Metadata všech aktuálních karet zůstávají v paměti, po 50 se stránkuje zobrazení.

Navržený další krok 3B.17. Připravit izolovaný test kopie vybraných vlastností materiálu pro projekt s jednotkami, podmínkami a konkrétní revizí karty i citace. Ověřit neměnnost po změně zdroje a odmítnutí nejednoznačných údajů. Zatím bez migrace projektů a bez napojení na výpočty.

## 3B.17 · Izolovaná kopie materiálových údajů · integration/desktop

6f97cc3 a eec9ef0 přidávají samostatný JSON s vybranými vlastnostmi a přesnými revizemi citací a čtení v jedné transakci. Ověřeno na umělých datech včetně nulové hodnoty, jednostranné meze, nejednoznačnosti, chybějícího odkazu, souběžného zápisu ve WAL, různých revizí téhož zdroje, načtení po zavření databáze a zachování původního archivu projektu. Podrobnosti v LIBRARY-DESKTOP.md. Bez migrací, zápisu do .tech, změny rozhraní, výpočtů stříhání a veřejného webu.

Linux prošel kontrolami, sestavením desktopu a npm test. [Windows 53278049166](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53278049166) prošel včetně MATERIAL SNAPSHOT WINDOWS OK, vizuálního testu, instalace a obnovy. Na obou systémech prošlo po 15 regresních sadách.

Další krok 3B.18. V oddělené testovací kopii ověřit vazbu volitelné kopie materiálu na konkrétní revizi projektu, návrat ke starší revizi a obnovu ze zálohy i pro projekty bez materiálové kopie. Zatím bez migrace uživatelských dat nebo zásahu do .tech a stříhání.

## 3B.18 · Vazba materiálu na revizi v testu · integration/desktop

881e921 ověřuje původní .techbackup, následně v dočasné kopii společný zápis archivu a volitelného materiálu od revize 2, konflikt, rollback chybné kopie, čtení starší revize, oddělení dvou projektů a obnovu experimentálního schématu přes SQLite backup bez knihovny. Původní export .techbackup takové schéma odmítne. Viz LIBRARY-DESKTOP.md. Žádné změny běhového kódu ani uživatelských dat.

Linux npm test a [Windows 53280148251](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53280148251) prošly včetně REVISION MATERIAL OK a po 15 regresních sadách. Windows navíc proces, okno, vizuální test, instalace a obnova.

Další krok 3B.19. V izolovaném testu připravit striktní kontrolu experimentálního schématu a obsahu před obnovou. Odmítnout cizí objekty, osiřelé vazby a poškozený JSON včetně starších revizí. Zachovat stávající ochrany .techbackup a kompatibilitu starých záloh. Bez migrace a bez zásahu do stříhání.

## 3B.19 · Kontrola před obnovou testovacího obrazu

b954927 ověřuje přesné schéma, integritu a všechny uložené materiálové kopie před vytvořením cíle. Odmítnuto 11 vadných obrazů, samostatně ověřen existující cíl a žurnál. Linux npm test a [Windows 53281689029](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53281689029) prošly včetně REVISION MATERIAL GUARD OK 11 a po 15 regresních sadách. Ve Windows prošla také instalace a obnova. Běžná .techbackup, web i stříhání beze změny.

Další krok 3B.20.1. Na dočasné kopii rozlišit historickou revizi bez evidence, úmyslnou absenci materiálu a ztrátu celého záznamu. Dosavadní volitelná vazba třetí situaci nerozpozná.

## 3B.20.1 · Rozlišení ztracené vazby v testovací kopii

0b025a2 ukládá pro každou revizi od čísla 2 stav legacy, none nebo selected. Chybějící evidence je chyba při čtení i obnově. Zkouška s historickou revizí a třemi dalšími vadnými obrazy prošla na Linuxu a ve [Windows 53282989575](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53282989575). REVISION MATERIAL GUARD OK 14, na každém systému 15 regresních sad. Windows navíc instalace a obnova. Žádné zásahy do skutečných profilů, stříhání a webu.

3B.20 zůstává rozpracovaná. Následuje 3B.20.2. Na kopii společné databáze ověřit souběh projektů s knihovnou a historií karet, obnovu po změně karty a citace i konzistenci při chybě zápisu. Před aktivací v desktopu zbývá bezpečná integrace s .techbackup, konflikty, koncepty a obnova profilu. Viz LIBRARY-DESKTOP.md.

## 3B.20.2 · Společný obraz a dílčí výsledky

32a8133 na dočasné kopii propojuje historii projektu s knihovnou. Ověřen návrat k výběru před změnou karty a citace, přerušený zápis, odmítnutí mezery v historii materiálu a samostatná dostupnost objemu a hmotnosti. Nevybraný materiál neblokuje nezávislé výpočty. Rozlišujeme součást, nástroj a destičku. Viz LIBRARY-DESKTOP.md. Nová funkce se volá v testech, není zapojená do UI ani jádra stříhání.

Linux npm run build:desktop a npm test, [Windows 53284668263](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53284668263) včetně SHARED MATERIAL OK, 14 odmítnutých obrazů, instalace a obnovy. Oba systémy po 15 regresních sadách.

Další krok 3B.20.3. Na dočasné kopii ověřit, že rozpracované projekty a konfliktní zápisy zachovají vlastní výběr materiálu i stav dosud nevybráno. Před aktivací zbývá integrace s .techbackup a obnova profilu. Při zapojování výpočtů zobrazovat chybějící vstupy u jednotlivých výsledků, bez globální blokace práce.

## 3B.20.3 · Koncepty a konfliktní kopie

1604018 odděluje vnitřní databázové operace pro společný zápis. V testovací databázi uchovává volbu i pro koncepty, konflikty a první revizi nového projektu. Ověřeno na dvou připojeních SQLite s řízeným pořadím zápisů. Opožděná žádost, jiný základ, neplatný JSON, kolize názvu a vynucená chyba během kopírování nezpůsobily ztrátu předchozí práce. Po druhé obnově ověřena shoda archivů i výběrů. Viz LIBRARY-DESKTOP.md.

Linux sestavení desktopu a npm test. [Windows 53286363492](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53286363492) včetně WORKING MATERIAL OK, 14 předchozích a 6 nových vadných obrazů, instalace a obnovy. Oba systémy po 15 regresních sadách. Vazby jsou zatím pouze v testu bez připojení k editoru. Web a stříhání beze změny.

Další krok 3B.20.4. Na oddělené kopii ověřit přenos rozšířené databáze přes zálohovací kontejner, kontrolní součet, plnou obnovu do nového profilu a odmítnutí nepodporované verze. Zachovat staré zálohy i odmítnutí neznámých schémat. Před nasazením zbývá aktivace se zálohou a ověření zápisů z rozhraní.

## 3B.20.4 · Úplná záloha s materiálovými vazbami

e615ec1 přidává samostatný export verze 2 a obnovu obou verzí .techbackup do nového souboru v odděleném profilu. Porovnány všechny tabulky, po vyřešení konfliktů druhá záloha a obnova tří projektů. Ověřeno odmítnutí nepodporované verze, poškozených dat, nesprávného součtu, samotné hlavičky bez obrazu, cizího schématu a chybějící či poškozené vazby i s platným součtem. Původní příkazy zůstaly u verze 1. Viz LIBRARY-DESKTOP.md.

Linux sestavení desktopu a npm test. [Windows 53287885237](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53287885237) včetně MATERIAL BACKUP V2 OK, DATABASE BACKUP OK, instalace a obnovy. Oba systémy po 15 regresních sadách. Bez změny webu, jádra stříhání a uživatelských dat.

Další krok 3B.20.5. V odděleném profilu ověřit bezpečnou aktivaci evidence po vytvoření a zkušební obnově původní zálohy. Zastavit při souběžné změně, nedostatku místa nebo přerušení. Neaktivovat běžné profily před zapojením všech cest zápisu a ověřením z rozhraní.

## 3B.20.5 · Aktivace po zkušební obnově

10f9ac4 zavádí setupMaterialBindings pro oddělené profily. Pod zámkem uloží zálohu v1, na obnovené kopii založí evidenci a vyzkouší zálohu i obnovu v2. Před potvrzením kontroluje změny, historii, integritu a vazby. Ověřen obsazený název, limit velikosti databáze, zrušení, změna dat i čísla verze, ukončení procesu před COMMIT, druhý zapisovatel, opakování a návrat k záloze v1 do nového souboru. Podrobnosti v LIBRARY-DESKTOP.md.

Linux sestavení desktopu a npm test. [Windows 53292903853](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/53292903853) prošel včetně BINDING SETUP OK, instalace a obnovy. Oba systémy po 15 regresních sadách. Aktivace je volána pouze testy. Web, stříhání a uživatelské profily beze změny.

Další krok 3B.20.6. V odděleném databázovém procesu desktopu ověřit čtení stavu evidence a ukládání originálu, revize, konceptu a konfliktu včetně výběru materiálu. Zachovat původní chování profilů bez vazeb, otestovat restart a odmítnout zápis, který by vazbu ztratil. Před povolením v běžném profilu zbývá ověřit všechny cesty zápisu a ovládání z rozhraní.
