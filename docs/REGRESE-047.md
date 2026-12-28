# 0.47 · Zapadající řady při otočení pásu

V nástřihu vyber **2 řady**, **2 průchody** a **Přisunout řady**. Pro ruční šířku přepiš číslo nad výkresem nebo táhni za modrou hranu. Ukázku otevře parametr `?ukazka=zapadnuti`.

## Případ z telefonu

U dílu §59 s úhly 90° a 270° a krokem 63 mm dříve prošla kontrola polygonů, ale kontrola otočení vyžadovala přímý volný pruh mezi obalovými obdélníky. Nyní se ověřují vlastní obrysy i sousední periody. Zůstává kontrola okrajů, shody po otočení, zbytkové délky a omezení ostřihovače.

| Šířka | Skutečný boční okraj | Výsledek při m = 3 mm |
|---|---|---|
| 189 mm | 18 mm | Vyhovuje geometricky |
| 188,99 mm | 18 mm | Můstek 2,99 mm, zamítnuto |
| 159 mm | 3 mm | Automatické přisunutí, můstek 3 mm |

Při přibližování řad počítáme první kontakt vrcholu a úsečky rozšířené o můstek pro daný úhel, krok a podélnou polohu. Šířku zaokrouhlujeme nahoru na setiny mm. U ručně přesunutých dílů lze prostor navíc zrušit tlačítkem Přisunout řady. Výsledek neprokazuje globální optimum ani mechanickou tuhost zbylého pásu.

Na pás 2000 × 159 mm vychází geometricky 31 poloh v každém průchodu, jedna sada střižníků, druhé ustavení 47 mm a využití 73,06 %. Dorazy druhého průchodu, rozběh, doběh a skutečnou vyrobitelnost ověřit zvlášť.

## Testy

- node test.cjs prošel v Chromiu po úpravě geometrie.
- node test-guided.cjs ../Referencni-032.tech prošel včetně přímé ukázky, editace šířky, zpět a znovu, desktop 1300 × 840 a dotyková emulace 390 × 840 a 840 × 390.
- node test-baseline.cjs zopakoval známou chybu MIME 2A-03 ve všech šesti kombinacích. Ostatní porovnání prošla. Kód archivů se neměnil.
