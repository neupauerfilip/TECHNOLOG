# 2D · Rozhraní 0.51

Pracovní plocha má přednost před doprovodným textem. Oranžová označuje aktivní nástroj a hlavní akci. Aktivní záložku rozlišuje i spodní linka. Výkresy zůstávají světlé a zachovávají význam barev pro řady, dorazy i kolize. Úvodní schéma je ilustrace příkladu, nepoužívá se pro výpočty ani dokumentaci projektu.

Vpravo nahoře lze zvolit grafitový, světlý a systémový režim. Volba je lokální pro prohlížeč, v souboru .tech se neukládá. Bez dostupného úložiště funguje po dobu otevření stránky. Barvy v interface.css používají light-dark() a vyžadují moderní prohlížeč. Styl se načítá pouze pro obrazovku. České texty úvodní stránky, režimů a společné navigace jsou v interface.js. Odborné texty uvnitř modulů zatím zůstávají česky přímo v jejich souborech.

## Kontroly

Chromium, node test-theme.cjs. Rozměry 1366 × 850, 390 × 844, 768 × 1024, 844 × 390 a 320 × 740. Ověřen přechod klávesnicí do projektu, rozměry stránky, uložení motivu, obě systémové preference, stejná data projektu a stejný viewBox nástřihu. V emulaci tisku shoda vybraných stylů a plochy výkresu mezi motivy. Volitelná proměnná UI_CAPTURE ukazuje na existující adresář pro snímky.

Prošly také test.cjs, test-guided.cjs se starším projektem, test-core.cjs a test-baseline.cjs. Testy nenahrazují fyzický telefon, ověření ostatních prohlížečů ani kompletní audit přístupnosti. Po schválení nasazeno na GitHub Pages v 8d126aa. Veřejná stránka, ukázka nástřihu a změněné skripty i styl byly ověřeny proti náhledu 47a5a35. Záloha backup/technolog-0.50.
