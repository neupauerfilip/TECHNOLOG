# E1 · Izolovaný test desktopu 0.61

Node 24. V čisté kopii spusť v kořeni a v prototypes/desktop `npm ci --ignore-scripts`. Ve druhém adresáři spusť `node node_modules/electron/install.js` pro stažení kontrolovaného binárního balíčku a `npm test` pro ověření. Electron je vývojový kandidát. Test otevře skryté okno s původním index.html, zkontroluje oddělení od Node, přepne na dvě řady a dva průchody a ověří změnu šířky o 6,37 mm. Výsledky vypíše do konzole a skončí. Nevyžaduje uživatelský projekt ani síť v rendereru.

Používá pouze pevně zadané ukázkové vstupy. Dočasný profil se nepoužívá v další relaci. Software nemá instalátor a neposkytuje přístup k IPC pro práci s diskem. Vykreslování je softwarové, měření začíná až v hlavním modulu. Pracovní sady procesů mohou obsahovat sdílené stránky. Nepovažovat za měření velikosti instalace nebo výkonu skutečné pracovní stanice.
