# 0.48 · Krátký postup s obrázky

Výstupy vybírají zdvihy s novým nastavením dorazů při rozběhu, první hotový kus a při změně ustavení i druhý. Při dvou průchodech následuje jediný obrázek otočeného pásu s údajem o druhém ustavení. Chyba simulace se vypíše i při pozdější kolizi a potlačí obrázek otočení. Editor a posloupnost akcí zůstávají úplné.

V nabídce Výstupy → Vybrat obsah → Kroky cyklu pro tisk lze kroky přidat či odebrat a obnovit automatický výběr. Původní identifikátor sekce a skipSteps zůstávají zachovány. Volitelné extraSteps a hideTurn se ukládají do opts.

Ověřeno v Chromiu pomocí node test.cjs a node test-guided.cjs ../Referencni-032.tech. Desktop 1300 × 840 a dotyková emulace 390 × 840 a 840 × 390. Ukázka zapadnuti má v PDF A4 čtyři stránky celkem. Kontrola textu PDF potvrdila kroky 2, 6, 10 a otočení s druhým ustavením 47 mm. Testy zahrnují i jeden průchod, pevný doraz, pozdní chybu simulace, ruční výběr a návrat k výchozím obrázkům.
