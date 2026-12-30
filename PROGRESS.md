# TECHNOLOG · Windows · 2C.2 · 30. 12. 2026

Pracovní větev `integration/desktop`. Změna se týká jen sestavení a zkoušky instalace. Web, jádro stříhání a oprávnění okna zůstávají beze změny. Instalátor se nevydává.

- Na e873f89 [selhalo ověření instalace](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52704614042). Electron pod názvem electron.exe hlásil app.isPackaged = false.
- Od d8cb901 tools/stage.mts přejmenuje kopii spustitelného souboru na TECHNOLOG.exe. tools/installed.mts spustí právě tento soubor a dál vyžaduje app.isPackaged = true.
- [Windows Server 2022](https://github.com/neupauerfilip/TECHNOLOG/actions/runs/52750772072) ověřil balíček NSIS v dočasné složce. Při startu je omezeno překládání síťových jmen. Playwright pak přepne okno do offline režimu, znovu načte editor a ověří navigator.onLine = false. Síť celého počítače se neodpojuje.
- Test načetl cube-mm.step, vybral plochu a ověřil krychli o hraně 1 000 mm. Povrch 6 000 000 mm², objem 1 000 000 000 mm³ a těžiště při rovnoměrné hustotě (500, 500, 500) mm. Projekt uložený v IndexedDB prošel obnovou i opakovaným měřením ve druhé instalaci a při návratu k první.
- Balíčky 0.0.1 a 0.0.2 jsou interní označení stejného kódu se změnou verze v metadatech. Test dokládá sdílení místního profilu mezi instalacemi. Migrace mezi odlišnými datovými schématy a obnova přerušené aktualizace zůstávají otevřené.

## Ověření a pokračování

Lokálně prošly npm run test:core, npm run build:desktop, node build-offline.cjs --check a git diff --check. Na Windows prošly testy jádra, procesu, okna a instalace i všech 15 regresních sad na d8cb901.

Další úkol 2C.2b je ověřit přerušení instalace do nové složky před dokončením a následnou dostupnost původní verze a jejího projektu. Zachovat oddělené složky a testovací profil. Bez zveřejnění instalátoru a bez změny webu.
