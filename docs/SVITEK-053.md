# 0.53 · Svitek a dva průchody

Při střihu ze svitku není k dispozici druhé čelo pro ustavení otočeného pásu. V obou editorech se při kombinaci svitku a dvou průchodů pod výkresem zobrazí dvě možnosti.

1. Zadat délku jednoho odděleného kusu pásu a potvrdit šířku z návrhu. Obě polohy zůstávají pro jednu sadu střižníků. Zkontrolovat skutečnou šířku materiálu a ustavení druhého průchodu. Dělení svitku na užší pásy se tím nesimuluje.
2. Nechat svitek a přejít na jeden průchod při zachování obou poloh. Potřebný počet současně stříhaných dílů stanoví feedPattern. U opačně otočených pák jde o dva obvodové střižníky. Tlačítko předem upozorní na zvýšení limitu. Pro jeden obvodový střižník a souvislý svitek lze ve všech nástrojích vybrat novou automatickou variantu Jedna řada.

Zpět a Znovu vracejí také změnu režimu, délky, nastavení šířky a povoleného počtu kusů. Ruční cyklus se po změně musí znovu ověřit.

Test node test-coil.cjs používá fixtures/paka.dxf v obou editorech. B = 122 mm, P = 126,5 mm, otočení 90° a 270°, okraje 3 mm. Nejmenší vzdálenost 3,5 mm. Bez dalších ztrát je pro L = 2 000 mm k dispozici 15 úplných period a 102,5 mm zbytku. Geometricky 30 ks při využití 56,06 %. Test není potvrzením funkce dorazů nebo výroby. Kontroluje se i odmítnutí nulové délky, zachování souřadnic, ručních dorazů a časování, počet sad a historie.
