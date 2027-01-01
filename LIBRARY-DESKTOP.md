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
