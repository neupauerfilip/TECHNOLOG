# E1 · Izolovaná zkouška CAD

V samostatné kopii s Node 24 spusť v kořeni a poté v prototypes/cad příkaz `npm ci --ignore-scripts`. Ve druhém adresáři spusť `npm test`. Běh nevyžaduje síť ani instalaci FreeCADu. Přesné verze závislostí obsahují oba lockfile. Žádné soubory z tohoto adresáře nepatří do webového balíčku.

Původní kód 0.61 načte fixtures/paka.dxf a znovu jej zapíše. Nezávislý dxf-parser porovná geometrii v mm včetně změny výchozího vrcholu. Test platí pro tuto páku, tři kruhy a drážku. Nespouštět cizí kód v node:vm.

OCCT řeší odečet válce z desky a zpětný přenos STEP v paměti. Při jednotné hustotě se těžiště získá odečtením momentu otvoru od momentu desky a dělením čistou plochou. Povrch zahrnuje dvě podstavy a plášť otvoru i desky. Ověřují se analytické veličiny před přenosem, po načtení, transformaci a vytvoření zobrazovací sítě. Mez 10⁻⁶ je absolutní testovací odchylka v mm, mm² a mm³, nikoli výrobní tolerance. Doba inicializace a operací v ms je jednorázová. peakKiB je maximum rezidentní paměti celého procesu Node v KiB včetně modulu a parseru.

Licence dxf-parser 1.1.2 je MIT. U occt-wasm 5.31.0 prověřit SOURCE.txt, MIT/Apache a LGPL 2.1 s výjimkou OCCT, RapidJSON a další podmínky konkrétní distribuce. Instalace závislosti pro test nepředstavuje schválení distribuce.

E1C přidává sjednocení s přesahem 10 mm a druhý shodný otvor. Uložený klíč stěny a horní hrany obsahuje druh, poloměr, těžiště a plochu nebo délku. Test obrátí pořadí vyhledávání a prověří zánik prvku i přenos klíče při transformaci. Použitelnost je omezena na zadanou rodinu těles. Chybějící nebo nejednoznačná shoda se nesmí automaticky přiřadit. Test neprokazuje obecnou stabilitu označení po rozdělení ploch ani výběr uživatelem v GUI.
