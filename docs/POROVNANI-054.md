# 0.54 · Porovnání rozložení

V nástřihovém plánu otevře tlačítko Porovnat rozložení samostatné dialogové okno. Otevře se také po dokončení zpřesnění variant. Na široké obrazovce má dvě karty v řádku, na úzké jednu. Kresby zobrazují jednu až šest period podle poměru šířky pásu a periody i počtu dostupných skupin. Měřítko se pro každý náhled přizpůsobí zvlášť. Rozměry jsou uvedeny číselně v mm. Počet kusů u svitku platí pro jednu skupinu.

Kliknutí nebo dotyk výkres zvětší bez výběru varianty. Zpět k porovnání nebo Escape zavře detail. Výběr se provádí samostatným tlačítkem. Geometricky nevyhovující rozložení a dva průchody u svitku lze prohlédnout, nelze je přímo převzít. Překročení limitu se zobrazuje zvlášť. Volba nezvyšuje limit střižníků. Označení doporučené varianty dál vychází z bestRow.

Test node test-compare.cjs používá páku ze svitku s šířkou 1000 mm a limitem jednoho kusu na zdvih. Kontroluje čtyři skutečně vykreslené náhledy, jejich rozměry, horizontální přetečení, zvětšení nevyhovující varianty, zavření bez změny a převzetí první varianty. Chromium 1725 × 945, dotyková emulace 390 × 844, 844 × 390 a 320 × 740. Nastavení UI_CAPTURE na existující adresář uloží náhledy.
