# Projekty ve vývojovém desktopu

Na Windows ve větvi `integration/desktop` po instalaci vývojových závislostí a Electronu spusť `npm run desktop:projects`. Příkaz otevře editor ve vlastním profilu `%APPDATA%\TECHNOLOG-Projects-Dev`. Pro běžnou práci si nadále uchovávej samostatné soubory .tech. Nabídka je dostupná pouze v tomto režimu.

1. Načti .tech nebo připrav projekt v editoru. Vyplň název úlohy. Zvol **Projekty → Uložit jako nový projekt**. Při shodě názvu dostane kopie pořadové číslo.
2. Po změně formuláře počkej na zprávu **Pracovní kopie uložena** v záhlaví. Rozpracovanou kopii otevřeš v nabídce konkrétního projektu pod výchozí verzí. Číslo za tečkou odlišuje relace nad stejnou verzí.
3. Pro trvalý krok v historii použij **Uložit novou revizi**. Číslo verze v databázi je nezávislé na políčku Revize ve výkrese.
4. Pokud uložíš úpravu starší verze, program nabídne nový projekt. Při zrušení zůstane práce v nabídce původního projektu pod **Uložit odloženou práci jako kopii**.
5. Pro přenos použij **Zálohovat všechny projekty** nebo otevři nabídku konkrétního projektu a zvol **Zálohovat tento projekt**. Zadej nový název s příponou .techbackup. Záloha není zašifrovaná a může obsahovat osobní údaje i přílohy.
6. Přes **Obnovit ze zálohy** vyber vlastní zálohu a zkontroluj seznam. Přidání kopií zachová současné projekty. Při nahrazení shodných názvů vyber nový soubor pro bezpečnostní zálohu. Obnovený projekt poté otevři z nabídky.

## Rozsah ověření

Databázi obsluhuje samostatný proces. Do stránky editoru se nepředává přímý přístup k SQLite ani k souborům. Existující ukládání do .tech zůstává samostatné. Pokud načteš jiný soubor mimo nabídku Projekty, ulož jej jako nový projekt. Rozpracovaná kopie se vytváří až po založení nebo otevření místního projektu, po ustání událostí input, change či pointerup. Před zavřením zkontroluj potvrzení. Pád před dokončením zápisu může ztratit poslední změnu.

Formát TECHNOLOG-PROJECTS/1 zahrnuje projektová data, přílohy, revize, odložené změny a pracovní kopie. Limit souboru je 128 MiB. Kontrolní součet není podpis. Otevírej pouze důvěryhodné soubory. Starší experimentální databáze se automaticky nepřevádějí. Při návratu k běžnému spuštění vývojový profil zůstane na disku.
