# 2B · Stříhání v režimu čtení

## Vyzkoušení

Otevřete `?moduly=1&ukazka=zapadnuti`. V Knihovně stiskněte **Načíst přehled modulu**. Tlačítko načte aktuální materiál, tloušťku, šířku, počet dorazů a příloh. Po změně projektu stiskněte tlačítko znovu. Bez parametru nebo s `moduly=0` zůstane původní Knihovna. Přepínač se neukládá do projektu ani do prohlížeče.

## Rozhraní

Skript modules.js registruje jeden čtecí adaptér. V zapnutém režimu obsahuje technologModules.ids položku cutting. Volání technologModules.read("cutting") vrací id, name a project. Pokaždé pořídí novou hlubokou kopii projectData(), zkontroluje identifikátor a verzi a zamkne celý strom. Neznámý modul ani schéma se neinterpretují jako stříhání. Projekt v32 obsahuje původní jednotky a výsledky. Hodnota null u výpočtů zůstává zachována.

Snímek včetně příloh vznikne jen na vyžádání. U velkých CAD souborů počítejte s pamětí navíc. Nejde o bezpečnostní izolaci cizího kódu. Registrovat jen interní moduly, snímky neposílat mimo aplikaci. Starší projekty se nejprve otevřou standardní funkcí load. Úložiště, navigace, pořadí původních skriptů, výpočty a editory zůstávají beze změny. Bez přepínače se modul nespouští. Pro návrat stačí vypnout parametr. Pro odstranění celé 2B vraťte jen její commit, oprava příloh z ae8ea98 zůstane.

## Kontrola

Test test-baseline.cjs otevírá obě referenční verze nejprve bez adaptéru a pak po uložení s adaptérem. Porovná projekty, síly a těžiště s referencemi 2A, ověří přehled přes Knihovnu, ochranu vnořených polí, nepřítomnost sdílených odkazů, nový snímek po změně vstupu a chybu neznámého modulu. Etapa 2C a přesun výpočtů vyžadují zvláštní schválení.

V 0.49 prošly test-baseline.cjs, test-guided.cjs se starším projektem a test.cjs. Rozlišení 1300 × 840 a dotyková emulace 390 × 840 a 840 × 390 v Chromiu.
