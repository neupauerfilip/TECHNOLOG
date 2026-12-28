# 0.55 · Ruční rozmístění ve dvou průchodech

Pro dvě řady a dva průchody lze posouvat kterýkoli odemčený díl bez vazeb vedle druhého, nad něj nebo pod něj. Zelená ukazuje první průchod, modrá druhý. Skupina znamená díly, jejichž rozmístění se opakuje podél pásu. Neurčuje počet střižníků.

Při tažení se zachová vzájemný posun. Pro stejný nástroj po otočení o 180° se dvojice vystředí v periodě. Automatický krok vychází z celkového podélného rozsahu dvojice a můstku, automatická šířka z příčného rozsahu a obou okrajů. Jde o konzervativní rozměry pro ruční práci. Přesné přisunutí podle obrysů zůstává na tlačítku Přisunout řady. Pevné rozměry se samy nezvětší. Při překrytí nebo překročení hranic lze v úpravách pokračovat, výrobní plán zůstane neplatný.

Test node test-place.cjs používá fixtures/paka.dxf v Chromiu na 1725 × 945 a s emulací dotyku na 390 × 844. Kontroluje vodorovné zarovnání, rozměry, kolizi, návrat, pevný krok, opětovné zapnutí automatiky a registraci druhého průchodu. Geometrická kontrola nenahrazuje ověření konstrukce a dorazů.
