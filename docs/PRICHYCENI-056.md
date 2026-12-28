# 0.56 · Přichycení dvou výstřižků

V jednoduchém editoru přetáhni jeden díl k druhému. Blízko nastaveného můstku se díl přichytí a kóta zobrazí skutečnou mezeru. Pokračuj tažením a díl se uvolní. Volba Přichytit k mřížce a dílům vypíná i tuto pomoc. Vedle sebe, Nad sebe a Přisunout k sobě jsou volitelné zkratky. Zapínají automatický krok a šířku, změnu lze vrátit.

Přichycení platí pro dva volné výstřižky v jednom průchodu nebo dvě řady po otočení. Při společném výběru, zámku, vazbě nebo v režimu jedné řady se dvěma průchody se nepoužije. Pro oba směry posunu se hledá první kontakt vrcholů s protilehlými úsečkami rozšířenými o můstek. Posun se zaokrouhluje ven na 0,01 mm. Zachycení působí do 10 obrazových bodů, nejvýše 5 mm. Následuje dosavadní kontrola obrysů i sousedních opakování. Přichycení neověřuje mechaniku nástroje.

Při chybějícím příznaku fitStock a výchozí hodnotě stripWidth se pro konečný pás použije šířka z výkresu. Výslovně zadanou šířku (fitStock=false) zachováváme, i když jde o 1000 mm. Při rozdílu u dvou průchodů lze použít šířku podle dílů, případně vystředit volné díly na širším pásu. Zpět vrací i původní volbu polotovaru.

Test node test-place.cjs používá páku v Chromiu s myší a v dotykové emulaci. Prověřuje zachycení při posunutí řad o 41 mm, uvolnění, vypnutí, obě osy zarovnání, ruční a automatickou šířku, obnovu a kontrolu po otočení.
