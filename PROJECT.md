# Projekt .tech • verze 32

Přípona .tech označuje ZIP s project.json v UTF-8. Pole version je 32, module má hodnotu cutting. Přílohy mají číselné cesty attachments/0, attachments/1 atd. V opts.library jsou jejich původní názvy name, cesty path a metadata meta. Příznak original označuje vstup aktivní geometrie. Importovaný dokument s přílohami sdílejte pouze s oprávněnými osobami.

| Klíč | Obsah |
|---|---|
| G | Vnější polygon outer, otvory holes (x, y, r a u drážky poloviční vektor osy axis), název a případně číslo plochy face |
| c | Materiál, tloušťka, pevnost, rozměry, můstky, okraje, trim, cutter, holeStations s indexy od nuly, emptyStations udávající počet dalších stanic před obrysem |
| stockMode | sheet, strip, coil |
| variants, manual | Návrhy a aktuální skupina. autoP a autoB zapínají přizpůsobení, P je perioda, B šířka, parts obsahuje x, y, a, locked a případnou vazbu link. Krok se odvozuje ze shodných posunutých dílů |
| angleStep, moveStep, fullNest | Rozlišení a režim náhledu |
| stops, actions, cursor, sel | Model dorazů a hledáčků, akce out, in, feed a cut, aktuální okamžik a výběr |
| opts | Identifikace, student, forceStroke, speed, workTravel a poznámka, zdroje, knihovna, materiálové karty, tolerance, pevnostní vstupy, ztráty, režim výuky, pokusy, výběr výstupu a papír |
| calculations, detail | Informativní kopie výsledků, pokud je lze zobrazit, a rozsah výstupu. Výpočty se po otevření odvozují ze vstupů |

Délky jsou v mm, úhly ve stupních, pevnosti v MPa. Počátek polohy je levý dolní roh obálky, posuv je +X. Vstupy bez hlavičky ZIP čte aplikace jako původní JSON verzí 10, 26, 27, 30 nebo místní kopii 31 či 32. Při opětovném uložení vzniká verze 32. Původní soubor si ponechte. Limit načtení rozbaleného archivu je 256 MB.

Uložení stáhne soubor, nepřepisuje soubor na disku bez zásahu prohlížeče. Zkratky Ctrl+N, O, S, Shift+S a P fungují pouze pokud je prohlížeč předá stránce. Po změnách se se zpožděním ukládá kopie do IndexedDB daného profilu. Obnovit z prohlížeče nabízí deset posledních kopií. Umístění stránky, soukromý režim, vyčerpání kvóty a vymazání dat mohou dostupnost ovlivnit. Na sdíleném počítači mohou být kopie dostupné dalším osobám se stejným profilem. Samostatnou přenosnou zálohu vytvoří Uložit projekt.

Aplikace 0.36 zachovává kontejner verze 32. Volitelné třetí pole akce udává dobu v sekundách od 0,1 do 60. Bez něj trvá akce jednu sekundu při rychlosti 1×. U dorazu jsou délka length a zdvih stroke v mm. Příznak wall značí opření o výřez. opts.savedPlans obsahuje uložené polohy a vazby skupin. opts.customCycle chrání vlastní průběh, opts.review označuje požadavek na novou kontrolu.

Rozložení se dvěma řadami po otočení nese mode = reverse a across = true. První poloha definuje nástroj a druhá jeho obraz po otočení. Při načtení projektů se třemi variantami se dopočítá čtvrtá.
