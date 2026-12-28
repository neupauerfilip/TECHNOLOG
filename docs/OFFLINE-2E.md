# 0.52 · Offline režim

Otevřete aplikaci online přes HTTPS nebo localhost. Dole vyčkejte na „Připraveno pro práci offline“. Další spuštění ve stejném prohlížeči a profilu funguje i bez sítě. Tlačítko instalace se zobrazí jen v prohlížečích, které nabídnou beforeinstallprompt. Pro offline práci není instalace povinná.

Rozpracované projekty na úvodní stránce využívají dosavadní IndexedDB. Na jiné doméně (např. náhled místo veřejného webu) jsou oddělené. Stažení .tech zůstává důležité. Prohlížeč může při nedostatku místa smazat místní data. Offline kopie aplikace není záloha projektů.

## Sestavení a aktualizace

Po změně souborů aplikace spusťte node build-offline.cjs a před publikací node build-offline.cjs --check. Společně s runtime soubory publikujte také sw.js, offline-assets.js, manifest.webmanifest a obě ikony. Service worker si zaregistruje jen vlastní adresář a uloží jeden úplný soubor verzovaných zdrojů s kontrolou integrity. Otevřený editor zůstane na původní verzi, dokud uživatel neuzavře okna. Při vadné aktualizaci se nová verze neaktivuje. Další kontrolu vyvolá nové načtení online. Cache obsahuje i jednu předchozí úplnou sadu. Pro návrat publikujte starší ucelené vydání včetně workeru a jeho inventáře. Nemažte data webu.

## Ověření

V Chromiu na počítači a v mobilní emulaci node test-offline.cjs ověřuje cestu /TECHNOLOG/, opětovné spuštění bez sítě, změnu šířky ze 159 na 170 mm, lokální koncept, stažení a načtení .tech, výpočty a generování obsahu protokolu. Simuluje přerušený přenos, chybu QuotaExceededError a porušení integrity. Po úspěšné aktualizaci a při návratu k původnímu workeru načte stejný koncept offline. Neověřuje fyzický telefon, instalaci z menu konkrétního OS ani úplné vyčištění úložiště systémem.

Prošly také test-core.cjs, test.cjs, test-theme.cjs, test-baseline.cjs a test-guided.cjs se starším projektem.
