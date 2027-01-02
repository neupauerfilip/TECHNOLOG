# 3B.1 · Evidence odborných zdrojů

Rozsah této části je datové rozhraní pro vývoj. Není aktivní v uživatelském profilu, v instalátoru ani na webu. Ověření spustí `node tests/library.mts` po instalaci závislostí pro Node 24. Test používá dočasnou kopii vytvořenou pomocí `VACUUM INTO`.

## Identita a historie

- `src/core/library.mts` definuje kódy oblastí 01 až 16, referenci a kontrolu vstupů. Popisky jsou v `src/i18n/library.mts`. Kód je řetězec včetně úvodní nuly. Záznam může mít více oblastí.
- `src/storage/library.mts` poskytuje `initLibrary(db)` nad kopií projektové databáze v4. Samostatnou verzi knihovny drží tabulka `library_meta`. Inicializace proběhne v transakci, opakování zachová historii. Neznámá verze blokuje čtení i zápis.
- Dodávaný odkaz na API occt-wasm 5.31.0 má identifikátor vázaný na vydání. Je to bibliografický údaj se třemi vazbami na měření STEP. Stav přepisu nepotvrzuje schválení odborné metody ani právo šířit dokumentaci.
- `saveReference(db,id,previous,data)` přijímá pouze osobní identifikátory s předponou `personal:`. První zápis vyžaduje previous = 0. Jeden podmíněný INSERT připojí revizi. Při REFERENCE_CONFLICT načti aktuální stav a nech uživatele rozhodnout. Neopakuj přepis automaticky.
- `readReference(db,id,revision)` hledá přesnou revizi. `findReferences(db,query,area)` prohledává v paměti poslední revize včetně nahrazených zdrojů. Vyhledání není schválením pro výpočet. Pro velké katalogy zbývá ověřit výkon a stránkování.
- Záznam eviduje metadata včetně dostupnosti textu, vazeb na tabulku, vztah nebo funkci, umístění a rozsahu. Příznak oprávnění s dokladem je údaj uživatele. Nekontroluje právní platnost a nic automaticky nezveřejňuje.

## Meze a návrat

Testovací databáze se po testu zahodí. Pro návrat stačí předchozí sestavení. Před nasazením do existujícího profilu je potřeba ověřit zálohu a obnovu celé databáze, včetně historie knihovny. Současný přenos projektů tuto historii nezahrnuje. Projektům zbývá doplnit kopii skutečně použitých hodnot s přesnými odkazy. Do té doby nepoužívej katalog jako zdroj pro automatické výpočty.

## 3B.2 · Záloha celé databáze

`src/storage/database-backup.mts` nabízí dvě asynchronní funkce pro vývojové testy v Node 24. Obě vracejí počet projektů a příznak přítomnosti knihovny. Soubory jsou místní a nešifrované. Považuj je za soukromé, mohou obsahovat i nepoužívané stránky databáze. Kontrolní součet neslouží k ověření původu souboru.

- `backupDatabase(db, target, signal?)` vytvoří konzistentní obraz přes SQLite Online Backup včetně potvrzených změn z WAL. Připojení musí být mimo transakci. Během operace jej nepoužívej pro další zápisy.
- `restoreDatabase(archive, target, signal?)` zapisuje do nového souboru. Nemění aktuální profil. Před případným přepnutím je potřeba uživatelská kontrola a samostatná integrace.
- Binární formát začíná ASCII řádkem `TECHNOLOG-DATABASE/1` ukončeným LF. Následuje obsah SQLite a 32 bajtů SHA-256 z tohoto obsahu. Rozlišuj podle hlavičky od selektivního formátu `TECHNOLOG-PROJECTS/1`. Stávající nabídka projektů přijímá pouze selektivní formát.
- Povolena je přesná struktura projektů v4 samostatně nebo s knihovnou v1. Ověřují se integrita SQLite, cizí klíče, číslování revizí, odkazy na výchozí revize, kontrolní součty konceptů a metadata každé revize osobních zdrojů. Vestavěný katalog je součástí programu, záloha nekopíruje program ani externí soubory.
- Pracovní adresář leží vedle cíle. Zápis po blocích lze přerušit přes AbortSignal. Probíhající kopírování uvnitř SQLite může před zrušením doběhnout. Cílové jméno vznikne až po kontrole pomocí pevného odkazu. Vyžaduje svazek s podporou pevných odkazů a dostatek prostoru na obraz i archiv. Neúspěch nesmí vést k přepisu jiného souboru.
- Po řízeném přerušení se pracovní adresář uklidí. Tvrdý pád procesu může ponechat skrytý adresář .technolog-… s citlivými daty. Test nepokrývá fyzický výpadek napájení. Návrat k předchozímu sestavení nevyžaduje migraci.

## 3B.3 · Prohlížení podkladů ve vývojovém profilu

V `npm run desktop:projects` otevři **Odborné zdroje** vedle nabídky **Projekty**. Nabídka ukazuje jen oblasti obsahující zdroje. V části **Normy a odborné podklady** vyber **occt-wasm**. Detail obsahuje použité funkce, vydání, dostupnost, stav zpracování a oprávnění k distribuci. U osobních záznamů s více revizemi lze přecházet mezi starším a novějším zněním. **Načíst znovu** obnoví seznam po změně dat. Odkazy jsou pouze textové.

- Při startu se stejně jako dříve otevře nebo vytvoří profil projektů. Příkazy `references` a `reference` v databázovém procesu poté používají vlastní spojení SQLite pouze pro čtení. Nevytvářejí tabulky knihovny. Čtení metadat a dat probíhá ve stejné transakci. Hlavní proces sestavuje nativní nabídku a dialog bez předávání dat stránce editoru.
- První příkaz přijímá nepovinnou oblast a dotaz, vrací identifikátory, čísla revizí, označení, názvy a oblasti. Vyhledávací pole zatím v nabídce není. Druhý vyžaduje konkrétní identifikátor a číslo revize. Chybějící revizi nenahrazuje jinou.
- Databáze projektů v4 bez knihovny poskytuje jen vestavěný podklad. Neúplná dvojice tabulek nebo nepodporovaná verze knihovny způsobí chybu zdrojů. Po opětovném načtení se při chybě starý seznam skryje. Projekty zůstávají dostupné.
- Rozhraní nic nezapisuje do knihovny. Vložení osobních záznamů je zatím jen v testech na dočasných datech. Návrat k předchozímu sestavení nevyžaduje migraci. Instalátor a veřejný web tuto nabídku nemají.

## 3B.4 · Založení osobní knihovny

V odděleném profilu `npm run desktop:projects` otevři **Odborné zdroje → Založit osobní knihovnu**. Předvolená odpověď je **Zrušit**. Teprve potvrzením začne příprava zálohy. Po dokončení dialog ukáže přesnou cestu k souboru. Nabídka pak zobrazuje stav **Osobní knihovna je založená**. Knihovna vzniká prázdná. Editor osobních záznamů zatím není k dispozici.

- Čtení stavu přes `libraryStatus` probíhá bez migrace. Příkaz `setupLibrary` se řadí s ostatními požadavky databázového procesu. Cílovou cestu tvoří proces sám vedle projects.sqlite. Při neúplné nebo neznámé verzi knihovny se založení nenabídne.
- `src/storage/library-setup.mts` zajistí rezervaci zápisu přes BEGIN IMMEDIATE. Jiné připojení pouze pro čtení zálohuje potvrzená data profilu v4. Do zálohy nepatří neuložené změny z okna editoru. Při větším profilu mohou další operace s projekty čekat.
- Automatický soubor `before-library-<UUID>.techbackup` používá formát celé databáze z 3B.2. Obsahuje soukromá data bez šifrování. Uchovávej jej v bezpečí. Záloha na stejném disku nechrání před ztrátou disku. Běžná nabídka pro obnovu výběru projektů tento formát nepřijímá.
- Před zápisem se záloha obnoví do nového dočasného souboru. Na něm proběhne založení tabulek a kontrola integrity. Teprve potom se stejné tabulky vytvoří v původní databázi, ověří a potvrdí. Při chybě před potvrzením se transakce vrací zpět. Záloha zůstává k dispozici, pokud předtím úspěšně vznikla.
- V případě ztráty spojení po potvrzení použij **Načíst znovu** pro zjištění skutečného stavu. Opakování nepřepisuje existující knihovnu. Pro návrat ke starším datům použij restoreDatabase do nového souboru a zachovej původní profil. Bez automatického přepnutí nebo přepsání pozdějších projektů.

## 3B.5 · Vložení vlastní citace

Po založení knihovny ve vývojovém profilu otevři **Odborné zdroje → Přidat vlastní zdroj**. Vyplň označení a název, vyber jednu ze 16 oblastí. Vydání, rok, vydavatel a odkaz HTTPS jsou nepovinné. **Uložit zdroj** vytvoří první revizi. Otevři vybranou oblast a zvol položku se štítkem **Osobní**. Před odesláním lze formulář zavřít nebo zrušit klávesou Escape. Při chybě zápisu zůstávají pole vyplněná.

- `src/desktop/citation-form.mts` vytváří místní modální okno bez Node, preloadu a přístupu k datům editoru. Dostane pouze texty rozhraní a názvy oblastí. Odkaz se nestahuje ani neotevírá.
- Příkaz `addCitation` vyžaduje existující knihovnu. V transakci vytvoří nové osobní ID, přebírá jen povolená pole a opakuje validaci. Identifikátor, odborné schválení, oprávnění a vazby z formuláře nepřebírá. Výchozí stav je pouze citace, nezpracováno, právo šíření neověřeno. Neznámé údaje zůstanou prázdné.
- Jednotlivé zápisy jsou samostatné, shodné označení neslouží jako klíč k přepisu jiného zdroje. Úpravy, slučování duplicit, přílohy a zapojení do výpočtů zatím nejsou v nabídce. Bez změny schématu. Předchozí sestavení 3B.4 umí uloženou citaci přečíst.

## 3B.6 · Úpravy osobních citací

V nabídce **Odborné zdroje** otevři svou citaci a u poslední revize vyber **Upravit**. Pole jsou předvyplněná. Po změně použij **Uložit novou revizi**. Předchozí znění najdeš přes **Starší revize**. Uložení stejných hodnot další revizi nevytvoří. Zrušení formuláře nebo Escape ukončí úpravu bez zápisu. U vestavěných zdrojů a starších revizí se možnost úprav nezobrazí.

- Izolované okno obdrží pouze upravitelná pole vybrané citace. Zbývající data přebírá databázový proces z přesné revize. Při změně hlavní oblasti ponechá další přiřazení a odstraní případnou duplicitu. Dostupnost, doklad a evidované vazby zůstávají zachované.
- Změněné znění je nezpracované. Omezená práva zůstávají omezená, oprávnění k šíření se musí ověřit znovu. Původní stav včetně schválení je dostupný v historii. Změna nic nepublikuje ani nepřepočítává.
- Příkaz editCitation kontroluje osobní ID, aktuální číslo revize a hodnoty uvnitř jedné transakce. Při konfliktu se novější revize nepřepíše. **Uložit jako kopii** vytvoří samostatný osobní záznam z vyplněných polí s výchozími právy a bez historie. Při zrušení se zobrazí aktualizovaná nabídka.
- Bez migrace. Sestavení 3B.5 dokáže přečíst původní i nové revize.

## 3B.7 · Offline vyhledávání

V profilu `npm run desktop:projects` otevři **Odborné zdroje → Vyhledat zdroj**. Piš část označení, názvu, vydání, vydavatele nebo roku. Fungují také názvy evidovaných funkcí a umístění vztahů. Vyhledávání ignoruje velikost písmen i diakritiku. Další volbou můžeš výsledek omezit na jednu ze 16 oblastí. **Vymazat filtry** obnoví úplný seznam.

- Kliknutí otevře detail konkrétního záznamu. Enter v poli otevře první výsledek, Escape zavře hledání. Přes detail lze procházet starší revize. U osobních záznamů lze zahájit úpravy stejně jako z původní nabídky.
- Hledá se souvislá část jednoho pole poslední revize. Při shodě označení i názvu se přidá pořadové číslo v závorce. Rozlišuje výsledky pouze v daném seznamu. Výběr se váže ke skutečnému ID a revizi, nikoli k textu nebo pořadí po filtraci.
- Příkaz referenceIndex načte při každém otevření aktuální snímek v režimu pouze pro čtení. Izolované okno dostane bibliografický přehled a vyhledávací výrazy. Nepřebírá doklady, přílohy ani připojení k databázi. Po otevření se filtry uplatňují lokálně bez dalších dotazů. Souběžné změny se projeví při novém otevření. Bez změny schématu.

## 3B.8 · Velké seznamy

V oblasti s více než 20 zdroji použij **Zobrazit všechny**. Hledání se otevře s vybranou oblastí. Kratší nabídky dál otevírají detail přímo. Filtry prohledávají všechny záznamy a po každé změně zobrazí první stránku.

- Šipka dolů z pole hledání vybere první položku. Šipky nahoru a dolů procházejí i hranice stránek. Page Up a Page Down přejdou na začátek sousední stránky. Home a End v seznamu vyberou první a poslední shodu. Enter otevře vybraný zdroj.
- Okno vykreslí nejvýše 50 položek. Zachovává indexy do původního snímku. V paměti zůstává celý index a při každém dotazu se prochází lineárně. Pro podstatně větší data znovu změř přenos a paměť před případným přesunem filtrů do databáze.

### Měření v Chromium na Linuxu

Syntetický katalog 5 000 citací ze dvou oblastí, okno 820 × 610 px. Ve třech nových stránkách se měřil první přenos do stránky a rozložení bez spuštění prohlížeče a bez SQLite. Poté následovalo vždy pět dotazů od „p“ po „priru“, všechny s 5 000 výsledky. Čas filtru zahrnuje událost input a vynucení rozložení přes scrollHeight.

| Medián | 3B.7 | 3B.8 |
|---|---:|---:|
| První zobrazení, 3 měření | 455,84 ms | 170,82 ms |
| Filtr, 15 měření | 322,2 ms | 5,4 ms |
| Počet tlačítek ve výsledcích | 5 000 | 50 |
| embedderHeapUsedSize po uvolnění paměti | 56,01 MiB | 1,18 MiB |

Údaj z CDP Runtime.getHeapUsage zachycuje jen část paměti. JavaScriptová halda zůstala přibližně 6 MB. Výsledky platí pro tento test. Regrese kontroluje počet položek, výběr a ovládání bez pevného časového limitu odezvy.

Na Windows v GitHub Actions měřil tests/project-menu.mts nad dočasnou SQLite s 5 000 přidanými citacemi obnovu nabídky (50 ms), otevření hledání včetně načtení indexu a čekání na připravené okno (216 ms) a filtr „zkusebni“ včetně rozložení (5,3 ms). Jediný běh, časy otevření zahrnují interval kontroly připravenosti. Po výběru na sté stránce se otevřel LOAD-4999.

## 3B.9 · Podmíněné údaje osobní karty

`src/core/material.mts` ukládá více označení bez automatického převodu značek. Každý záznam má veličinu, jednotku, podmínky, druh údaje a volitelný odkaz na revizi a místo v dokumentu. První sada pokrývá Rm, ReH, ReL, Rp0,2, pevnost ve střihu, E a G v MPa, hustotu v kg/m³, A s měrnou délkou a Z v %. Bez převodu či odhadu. Chybějící vlastnost nemá řádek. U garantovaných mezí null označuje neudanou stranu intervalu.

`matchMaterial` porovnává známé podmínky přesně, rozměr v mm s otevřenými či uzavřenými mezemi. Výsledek missing vyžaduje doplnění hodnot, incomplete doplnění podmínek, choose výběr. Ani single nepotvrzuje použitelnost pro výpočet. Neuvedená podmínka na kartě neomezuje filtr. Ověření platnosti zůstává samostatné.

`materialSources` čte původní revizi. Stav found znamená existenci záznamu v knihovně. Stav odborného ověření, dostupnost dokumentu a distribuční práva jsou samostatná pole zdroje. Chybějící revize má stav missing a vlastní řádek bez odkazu unreferenced. Test `node tests/material.mts` používá syntetické hodnoty v paměti. Žádné zapojení do výpočtů stříhání.

## 3B.10 · Revize a obnova v izolované kopii

Rozšíření `library_materials_v1` zakládá výhradně test nad dočasnou kopií s knihovnou. Běžné spuštění ani čtení staré databáze tabulku nezakládá. Formát projektů a verze SQLite profilu se nemění. Starší sestavení neumí ověřit zálohu s novou tabulkou. Pro návrat používej původní nezměněný profil.

- `saveMaterial` vyžaduje osobní ID, aktuální revizi (0 při založení) a celou kartu. V transakci ověří data a dostupnost odkazovaných revizí. Při MATERIAL_CONFLICT načti aktuální revizi a předej rozhodnutí uživateli. Původní verze zůstávají dostupné přes `readMaterial`.
- Kontrola databázové zálohy vytváří odpovídající prázdné schéma v paměti. Při přítomnosti rozšíření kontroluje shodu struktury, návaznost historie od 1 a odkazy u všech verzí. Neúspěšná kontrola brání předání kopie. Projektový export .tech tuto knihovnu neobsahuje.
- `node tests/material-storage.mts` ověřuje dva zapisovatele, znovuotevření kopie, dohledání citace a odmítnutí poškozených dat. Před nasazením do profilu doplnit explicitní aktivaci po záloze a zkoušce obnovy, detekci změny původní databáze, souběh a selhání zápisu. Žádné automatické změny uživatelských dat.

## 3B.11 · Aktivace na testovací kopii

`setupMaterialStore(db, archive)` vyžaduje souborovou databázi s existující knihovnou, vyhrazené připojení a volnou cestu k úplné záloze. Stejný postup používá i založení knihovny. Po BEGIN IMMEDIATE se vytvoří archiv, provede obnova do dočasného souboru, vyzkouší změna tabulek a ověří integrita. Teprve poté se stejná operace provede v otevřené transakci na cílové kopii. Před zápisem se kontroluje trvání transakce, total_changes a schema_version. Při chybě se nedokončená transakce vrátí zpět. Již vytvořený archiv zůstává pro návrat do nového souboru pomocí restoreDatabase.

Test `node tests/material-setup.mts` ukončí samostatný proces s již vytvořenou tabulkou těsně před COMMIT. Kontroluje i SQLITE_FULL přes max_page_count, blokovaný cíl archivu, změnu dat stejným připojením, zámek druhého zapisovatele, WAL, opakované volání a původní revize citací. Tuto aktivaci dosud nevolá žádná obrazovka ani běžný start.

## 3B.12–13 · Prohlížení existujících materiálových karet

Ve vývojovém profilu desktop:projects otevři **Odborné zdroje → Materiálové karty**. Nabídka se objeví pouze v testovací kopii obsahující karty. Při změnách mimo aplikaci obnov seznam zdrojů. Po výběru řádku se ukáže hodnota, její druh, zadané podmínky, přesná revize a místo ve zdroji. Esc nebo Zavřít okno ukončí. Na úzké obrazovce je detail pod seznamem.

- materialIndex načte jen identifikátory, názvy a čísla posledních revizí. materialDetail čte vybranou revizi a bibliografický výběr v jedné transakci pouze pro čtení. Okno nemá přístup k SQLite ani k editoru. Testovací hodnoty se do profilu nevkládají.
- Formulář pro založení a úpravu, výběr historie, vyhledávání ve velkém seznamu a předání do výpočtů zatím chybí. Před zapnutím pro skutečná data nahradit rozsáhlou nativní nabídku výběrem s filtrem a omezeným počtem vykreslených položek.
- Testy v Electronu používají izolovanou SQLite a skutečnou nabídku. `node tests/material-view.mts` vykreslí stejnou komponentu v Chromium s označenými syntetickými daty. CHROMIUM určuje cestu k prohlížeči, volitelný MATERIAL_PREVIEW nastavuje předponu výstupních PNG. Ukázkové hodnoty nemají odbornou platnost.

## 3B.14–15 · Vlastní materiály ve vývojovém profilu

Tento postup nahrazuje dřívější omezení na čtení v desktop:projects. Ve veřejném webu a vydávaném instalátoru se nic nemění. Pracuj s testovacím profilem TECHNOLOG-Projects-Dev. Otevři **Odborné zdroje** a postupuj takto.

1. Pokud ještě nemáš osobní knihovnu, zvol **Založit osobní knihovnu**. Poté zvol **Zapnout materiálové karty**. Potvrzení spustí samostatnou nešifrovanou zálohu a zkušební obnovu podle 3B.11. Dialog vypíše cestu k souboru před změnou. Návrat prováděj obnovou do nového souboru. Původní záloha neobsahuje později přidané karty.
2. Zdroj nejprve vlož přes **Přidat vlastní zdroj**. Kartu lze vytvořit i bez podkladu. Takový údaj zůstává bez odkazu.
3. **Nový materiál** vyžaduje název. Přes **Přidat označení** zadej soustavu a značku. Více značek neověřuje jejich rovnocennost. Každá vlastnost může mít více řádků s různými podmínkami. Jednotka je pevná podle zvolené vlastnosti, při změně veličiny číslo znovu zkontroluj. K převodu nedochází.
4. U garantovaných mezí zadej alespoň jednu hranici. U ostatních druhů zadej číslo. Pro tažnost doplň měrnou délku. Zaškrtnutí **Včetně** určuje, jestli do intervalu patří daná mez rozměru. Další podmínky umožňují uvést stav zkoušky, teplotu, orientaci, výrobce, variantu a tepelný cyklus.
5. Hledání zdroje ignoruje diakritiku a omezuje seznam na prvních 50 shod plus vybraný zdroj. Po výběru vyplň stranu nebo tabulku. Při úpravě zůstane vybraná původní revize. Novější zdroj lze zvolit ručně.
6. Z nabídky **Materiálové karty** otevři detail a klikni na **Upravit**. Uložení připojí revizi. Při konfliktu se novější revize zachová. Rozepsané změny lze potvrdit jako samostatnou kopii nebo zrušit.

Příkazy addMaterial a editMaterial kontrolují povolená pole, rozměrové meze, jednotky a vazby v samostatném procesu. ID pro nový záznam přidělí proces. Okno neposílá vlastní stav schválení. Zápis neaktivuje tabulky. Zobrazení historie karet, hledání samotných materiálů a použití v technologických výpočtech zbývají. Snímky generuje tests/material-editor.mts s přepínačem prostředí MATERIAL_PREVIEW nastaveným na předponu cesty. Vstupy této zkoušky jsou umělé.

## 3B.16 · Knihovna materiálů a historie

V odděleném profilu desktop:projects otevři po aktivaci karet **Odborné zdroje → Materiálové karty**. Místo nabídky po dvaceti položkách se otevře knihovna. Tlačítko **Nový materiál** vede do stávajícího editoru.

- Napiš část názvu nebo označení, případně soustavu a značku dohromady. Mezery, diakritika a velikost písmen se ignorují. Přidej filtr soustavy a vlastnosti. Filtr vlastnosti sleduje přítomnost záznamu. Neověřuje jeho vhodnost pro konkrétní stav či rozměr. Filtr soustavy a hledaná značka se musí vztahovat ke stejnému označení.
- Kliknutím na řádek otevřeš vybranou revizi. V hlavním seznamu lze přejít k úpravě. V historii se zobrazí čísla revizí, původní názvy, označení a časy uložení v UTC. Všechny detaily otevřené z historie jsou pouze pro čtení. **Zpět na seznam** nebo Esc obnoví filtry a stránku. Pro zobrazení změn z jiného procesu knihovnu znovu otevři.
- Šipka dolů z hledání přejde na první výsledek. Enter otevře výsledek. V seznamu fungují šipky, Home, End, Page Up a Page Down. Vymazat filtry vrátí celý seznam.

Příkaz materialIndex načte při otevření metadata posledních revizí. materialHistory načítá revize jediného ID až po volbě Historie. Hlavní proces překládá index do svého snímku. ID ani číslo revize nepřebírá od stránky. Přes materialDetail se získá konkrétní verze. Dialog drží metadata v paměti, vykresluje nejvýše 50 řádků a neprovádí databázovou migraci. Návrat k předchozímu sestavení nemění data.

Příkaz node tests/material-browser.mts používá Chromium dle CHROMIUM. Volitelná předpona MATERIAL_PREVIEW uloží snímky knihovny a historie s umělými údaji. Nejedná se o skutečné normové značky ani katalog.

## 3B.17 · Samostatná kopie vlastností materiálu

Interní příkaz `materialSnapshot` přijímá v `selection` ID a číslo revize osobní karty, seznam různých veličin `properties` a podmínky výběru `query`. V jedné čtecí transakci načte kartu a pouze použité revize citací. Každé veličině musí odpovídat právě jeden úplný záznam s odkazem na konkrétní zdroj. Neúplný výběr, souběh více možností, chybějící citace či nenalezená revize ukončí celý požadavek chybou. Vlastní záznam bez zdroje lze dál uchovat v knihovně.

Výsledek je samostatný řetězec JSON ve formátu `TECHNOLOG-MATERIAL/1`. Obsahuje ID a revizi, dotaz, název a označení karty, vybrané záznamy v pořadí požadavku včetně jednotek, mezí, podmínek a místa ve zdroji. Každá dvojice ID a revize zdroje má jeden záznam v `citations`. Zachovává bibliografické údaje a tehdejší stav ověření, dostupnosti a distribuce. Nepřenáší přílohy, URL ani doklady k právům.

`decodeMaterialSnapshot` kontroluje strukturu a vazby offline. Neověřuje pravost dat, oprávnění k šíření ani vhodnost hodnoty pro výpočet. Kopie se po změně knihovny sama nepřepočítává. Příkaz zatím nepoužívá uživatelské rozhraní ani zápis do projektů. Formát .tech a databázové schéma zůstávají stejné.

## 3B.18 · Materiál revize pouze v testovací kopii

Testy obnoví původní databázi z .techbackup do dočasného souboru. Pouze tam založí tabulku revision_material s cizím klíčem na dvojici projekt a číslo revize. Původní archiv v projects zůstává revizí 1 bez vazby. Materiál lze v experimentu připojit od revize 2. Uložení archivu a kontrola i zápis JSON tvoří jednu transakci. Prázdná vazba nepřebírá hodnoty z minulého uložení. Čtení historie nevyžaduje knihovnu.

Test ověřuje návrat čtením vybrané revize. Nepřepisuje historii. Změněnou databázi zálohuje a obnovuje přes SQLite backup do nového souboru. Běžný export .techbackup záměrně končí UNKNOWN_SCHEMA a nevytvoří soubor. Před nasazením bude potřeba přesně vymezit novou podporovanou strukturu, ověřit obsah každé kopie a zachovat kontrolu původních záloh. Pro návrat stačí odstranit dočasnou kopii, což test provádí automaticky.

## 3B.19 · Kontrola izolované obnovy

Funkce restoreTestImage v tests/revision-material-restore.mts pracuje pouze s obrazem SQLite z experimentu 3B.18 bez knihovny. Ze zdroje otevřeného pro čtení vytvoří pracovní kopii vedle cíle. Na ní porovná verzi a definice všech objektů s čistým modelem v paměti. Prověří integritu, cizí klíče, souvislost historie, návaznost konceptů a konfliktů a čitelnost konceptů. U každé uložené kopie materiálu včetně historie čte celý obsah jako bajty, aby skrytý konec za nulovým znakem neprošel jako platný JSON. Kontroluje UTF-8 a volá decodeMaterialSnapshot.

Po uzavření prověřené kopie ji zpřístupní pevným odkazem jen pod novým jménem bez souvisejícího žurnálu. Dočasný adresář uklidí i při chybě. Test předpokládá oddělený adresář bez konkurenčního otevření cíle. Kontrola nemůže odlišit smazání celé volitelné vazby od revize, která materiál nikdy neměla. Nezaručuje odbornou správnost hodnot. Běžné .techbackup nadále používá vlastní kontrolní součet a původní seznam povolených schémat.

## 3B.20.1 · Povinná evidence volby v experimentu

Tato úprava nahrazuje volitelný řádek z 3B.18 a odstraňuje omezení z 3B.19 při ztrátě celého řádku. Na obnovené testovací kopii dostane každá existující revize od čísla 2 stav legacy v téže transakci, která zakládá tabulku. Původní archiv číslo 1 se čte jako legacy bez zápisu. Historický stav neříká, zda uvnitř původního .tech byl vyplněn materiál.

Nová revize ukládá vždy právě jeden řádek. Stav none vyjadřuje výslovnou volbu bez kopie, selected vyžaduje platný JSON. Chybějící řádek od revize 2 je chyba MATERIAL_BINDING_MISSING při čtení i obnově. Kontrola odhalí ztrátu řádku, ne úmyslnou náhradu jiným platným stavem. Testovací schéma se vytváří vždy z původní zálohy. Zatím nebylo aktivováno v aplikaci ani pro souběh s knihovnou.

## 3B.20.2 · Nezávislé výsledky a společná obnova

Pro všechny moduly platí, že nevybraný materiál omezuje jen výsledky, které skutečně potřebují jeho vlastnosti. Stav none v testu znamená dosud nevybranou kopii. Není to materiál nabízený v seznamu. Rozpracovaný projekt lze uchovat. Změna vstupů vyžaduje nové vyhodnocení, včetně odstranění neplatných výsledků z výstupů.

MaterialRoles odděluje materiál součásti, nástroje a břitové destičky. U destičky eviduje také jakost, povlak a geometrii břitu. Role se vzájemně nezastupují. Pro budoucí doporučení řezných podmínek bude nutné ověřit také stav a tvrdost obrobku a odpovídající katalogovou kombinaci. Tato etapa zatím neukládá role nástrojů ani neurčuje řezné podmínky.

positiveResult vyžaduje kladné konečné hodnoty, rozlišuje chybějící a neplatné vstupy. Pro veličiny s přípustnou nulou nebo znaménkem je třeba jiný rozsah. sheetResults při každém volání spočítá objem homogenního plechu z čisté plochy a tloušťky. Pro hmotnost použije jen bodovou hustotu z vybrané kopie součásti při odpovídajících podmínkách. Nevytváří průměr z intervalu ani nedoplňuje nulu. Uživatel musí mít při budoucím zobrazení přístup i k druhu hodnoty a zdroji.

V testu shared-material.mts vznikne společná databáze s projektem a úplnou knihovnou. Obnova z obrazu SQLite ověřuje i posloupnost citací a historii materiálů. Umělý příklad má objem 10 000 mm² × 2 mm = 20 000 mm³ = 0,00002 m³. Zkušební hustoty 1 000 a 2 000 kg/m³ dávají 0,02 a 0,04 kg. Nejde o katalogové údaje. Veřejný web, .tech a běžný export .techbackup se nemění.

## 3B.20.3 · Koncepty a odložené kopie

V dočasném schématu má nově i první revize záznam v project_material. Při založení evidence se existující originály, koncepty a konflikty označí jako legacy. Kopie vytvořená z konfliktu přebírá vlastní stav a JSON odložené verze. Nevyhledává nejnovější materiál z knihovny ani v původním projektu.

draft_material používá dvojici projekt a relace. Číslo automatického uložení musí odpovídat konceptu. Odmítnutý starší zápis ani změna výchozí revize relace výběr nepřepíše. conflict_material rozlišuje samostatná ID i při stejném projektu a výchozí revizi. Kontrola obrazu vyžaduje úplné vazby, souhlas pořadových čísel a čitelný JSON všech kategorií.

Ve src/storage/conflicts.mts mají původní příkazy nadále vlastní transakci. Vnitřní operace stageRevisionOrConflict a stageConflictCopy vyžadují otevřenou transakci. Testovací vrstva v tests/working-material.mts tím může potvrdit archiv i výběr společně. Při chybě zápisu nebo kolizi jména se vrací obě změny.

Zkouška používá dvě připojení SQLite se záměrně seřazenými požadavky. Neověřuje dva současně ovládané editory. Materiálové tabulky jsou pouze na zkušební kopii. Před nasazením musí všechny cesty zápisu včetně importu a obnovy profilu používat stejnou evidenci. Běžný formát .techbackup toto schéma dosud nepřijímá.

## 3B.20.4 · Databázový kontejner .techbackup verze 2

Nové rozhraní je určeno pro oddělené profily s úplnou evidencí materiálu. V běžném profilu zůstávají příkazy backupDatabase a restoreDatabase omezené na verzi 1. Projektový archiv .tech má nadále samostatný formát.

| Formát | Hlavička ASCII zakončená LF | Obsah za hlavičkou | Posledních 32 bajtů |
|---|---|---|---|
| 1 | TECHNOLOG-DATABASE/1 | Obraz SQLite bez tabulek vazeb | SHA-256 obrazu |
| 2 | TECHNOLOG-DATABASE/2 | Obraz SQLite s vazbami projektu, revizí, konceptů i konfliktů | SHA-256 hlavičky včetně LF a obrazu |

Kontrolní součet slouží k detekci poškození. Nepotvrzuje původ souboru. Číslo kontejneru je nezávislé na SQLite user_version, která zůstává 4.

- backupMaterialDatabase vytvoří verzi 2. Před zápisem porovná definice objektů s čistým modelem a zkontroluje historii i vazby. Přijímá profil bez knihovny nebo s kompletní knihovnou včetně materiálových karet.
- restoreProfileDatabase načte verzi 1 nebo 2 podle hlavičky. Nevynucuje převod staršího projektu. Neznámá verze, neplatný součet, nesprávná struktura nebo porušená evidence zabrání vytvoření cíle.
- Obnova vyžaduje samostatný, předem připravený adresář bez souběžného otevírání cíle. Nový soubor vznikne pevným odkazem po ověření pracovní kopie. Stávající soubor ani profil se nepřepíše. Přepnutí aplikace na nový profil, uživatelská aktivace a selektivní přenos nejsou součástí tohoto kroku.

Test porovnává řádky všech tabulek před přenosem a po obnově. Po vyřešení dvou konfliktů přenese databázi znovu a ověří tři projekty s příslušnými materiály. Zvlášť zkouší poškozený obsah se správně přepočteným součtem.

## 3B.20.5 · Aktivace evidence v odděleném profilu

setupMaterialBindings přijímá vyhrazené připojení k souborové databázi, volnou cestu k trvalé záloze a volitelný AbortSignal. Volá se pouze v izolovaných testech. Podporuje profil bez knihovny i profil s knihovnou a kartami. U samotné knihovny bez karet skončí INCOMPLETE_LIBRARY. Opakovanou nebo částečnou instalaci odmítne. Připojení během operace nesmí obsluhovat jiné požadavky.

1. BEGIN IMMEDIATE zablokuje další zápisy. Čtecí připojení uloží původní databázi do .techbackup verze 1 bez přepsání existujícího souboru.
2. V dočasném adresáři se záloha obnoví a proběhne zkušební aktivace. Nová evidence přiřadí starším záznamům stav legacy a zachová čísla konceptů. Tato kopie projde zálohou verze 2 a opětovnou obnovou.
3. Před zápisem se kontroluje transakce, počet změn, verze schématu, profilu a dat. Po vytvoření vazeb se ověří jejich úplnost, cizí klíče a integrita. Teprve poté se transakce potvrdí.
4. Výjimka před potvrzením vrací změny. Každá již dokončená záloha verze 1 zůstává k dispozici. Pro návrat po potvrzení lze použít restoreDatabase do nové cesty. Tato záloha neobsahuje pozdější změny. Přepnutí běžného profilu ani obsluha z editoru se neprovádí.

Test nedostatku místa používá limit max_page_count v SQLite. Pád vyvolá ukončením podřízeného procesu před COMMIT. Signalizované zrušení se kontroluje během přenosů a mezi synchronními kroky. Po dobu operace je potřeba volné místo na původní zálohu, pracovní kopie a žurnál.
