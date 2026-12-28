# 0.49 · Přílohy a ochrana stříhání

## 2A-03 · Typ souboru

Před opravou na 6e5280c všech šest kombinací změnilo typ přílohy obrys.json. V projects.js nyní načtení ZIP obnovuje datovou adresu z platného prefixu. Chybějící či neplatný prefix dostává application/octet-stream. Typ přepsaný v dřívějším archivu nelze zpětně určit. Stažení používá obecný binární typ bez ohledu na obsah projektu. Schéma v32 se nemění.

Test test-baseline.cjs porovnává přímo celé projekty po znovuotevření v čistém profilu včetně prefixu a datové adresy. Navíc otevře archiv bez typu, s neplatným typem, s PDF a textem s parametrem znakové sady. Ověří všechny bajty po uložení a skutečné stažení souboru. Testovací obsah těchto příloh je týž kontrolní řetězec, nezkouší se zde čtení formátů PDF či CAD.

Záloha před změnou je backup/technolog-0.48. Při návratu ke staršímu kódu otevírat kopie projektů, protože při novém uložení starší verze opět ztratí typ.

Po opravě prošly node test.cjs, node test-guided.cjs ../Referencni-032.tech a node test-baseline.cjs. Chromium na počítači a dotyková emulace na výšku i na šířku, dvě verze archivů, všech šest porovnání shodných.
