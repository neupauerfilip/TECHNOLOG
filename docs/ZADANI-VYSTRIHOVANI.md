# Zadání pro Codex: kontroly a výpočty v aplikaci pro návrh vystřihování

Nejdřív projdi stávající kód, navrhni zapojení a pořadí prací. Pak implementuj po kapitolách a ke každému výpočtu přidej testy.

Obecně: koeficienty, meze a materiálové hodnoty jsou editovatelné. Chybějící hodnoty si nevymýšlej a kontrolu označ jako „nezkontrolováno“. Jednotky mm, N, MPa. Počítej nejhorší případ, ne jen nominál.

## 1. Tolerance k tvarům z DXF

DXF tolerance neobsahuje. Po kliknutí na tvar nebo rozměr (i hromadně) umožni zadat:
- mezní úchylky (horní, dolní),
- toleranční pole (h12, H12, js12…) dle ISO 286, jen z ověřených tabulkových dat, a zobraz výsledné úchylky,
- bez tolerance.

U každého obrysu urči vystřihování nebo děrování (navrhni automaticky, uživatel může změnit). Ukládej s projektem.

## 2. Rozměry střižníku a střižnice

- DMRV = D + dolní úchylka, HMRV = D + horní úchylka, Tv = HMRV − DMRV
- Střižná vůle (celková, na průměr): vs = kv · t, kv = 0,05 až 0,1
- Výrobní tolerance nástroje: δ = 0,1 · vs; střižnice +δ/0, střižník 0/−δ

| Operace | Tolerovaný rozměr | Netolerovaný |
|---|---|---|
| Vystřihování | Dce = DMRV + 0,1·Tv; Dku = Dce − vs | Dce = D; Dku = D − vs |
| Děrování | Dku = HMRV − 0,1·Tv; Dce = Dku + vs | Dku = D; Dce = D + vs |

(Dce = střižnice, Dku = střižník)

- U obecných tvarů odsazuj hrany o vs/2 na stranu, neměň měřítko. Rádiusy a navazující prvky musí zůstat spojité.
- Rozměry, které se opotřebením mění opačně (např. zářez), počítej zrcadlově. Rozteče ber na střed tolerance. Co nelze určit, označ.
- Varuj, pokud 0,1·Tv + δ > Tv.
- Upozorni na dosažitelnou přesnost: běžný nástroj IT12–14, s vodicími sloupky IT9–11, speciální IT6–8.
- Výstup: tabulka rozměr, tolerance, střižník, střižnice.

## 3. Pás a vedení

Vstupy: šířka B, tolerance +dp/−dm (kladná čísla), vůle ve vedení vL (pozor, není to střižná vůle vs), boční přítlak (výchozí zapnutý), podélná nepřesnost dx, chyba nastavení dorazu nebo hledáčku pro 2. průchod ds. Šavlovitost pásu zahrň do vL nebo jako zvláštní vstup.

- Vzdálenost lišt: A = B + dp + vL
- p = vL + dp + dm
- Úbytek bočních okrajů:
  - bez přítlaku: oba (vL + dp)/2 + dm
  - s přítlakem: u referenční lišty 0, protější dm

## 4. Druhý průchod

Způsob je volba uživatele (x = směr posuvu), transformují se stopy po 1. průchodu, razník ne:

| Způsob | Transformace | dy s přítlakem |
|---|---|---|
| Bez změny, jen přesazení | (x, y) | 0 |
| Otočení o 180° v rovině | (−x, −y) | dm |
| Převrácení přes podélnou osu | (x, −y) | dm |
| Převrácení přes příčnou osu | (−x, y) | 0 |

- Bez přítlaku je vždy dy = p.
- Můstek mezi průchody: od nejmenší nominální vzdálenosti skutečných obrysů (ne obalových obdélníků) konzervativně odečti sqrt(dy² + (2·dx + ds)²). Zkontroluj všechny sousední dvojice z obou průchodů.
- Můstky v rámci jednoho průchodu příčná vůle neovlivňuje, podélnou chybu 2·dx ale započítej.
- Přepínač „materiál má lícovou stranu“ zakáže převrácení.
- U dílů k ohýbání upozorni na směr vláken a stranu otřepu vůči líci.
- Porovnej povolené varianty: využití materiálu a nejhorší můstek.

## 5. Vyhodnocení okrajů a můstků

Uživatel zadá minimální okraj, minimální můstek a zvlášť minimum pro dvouprůchodové stříhání (tuhost kostry).

- nejhorší hodnota ≤ 0: chyba, návrh nepustit do výstupu
- 0 < hodnota < minimum: varování, lze vědomě potvrdit
- jinak OK

Zobraz nominál, úbytek a nejhorší hodnotu. Tlačítko „Upravit na bezpečné“ zvětší okraje, můstky a B (tím i A) po potvrzení uživatelem.

## 6. Kontroly nástroje

1. Střižná síla: Ft = L · t · τ (výchozí τ = 0,8 · Rm), L = obvod všech současně stříhaných obrysů. Skutečná F = k · Ft, k = 1,3 až 1,6 (výchozí 1,3).
2. Stírací síla: (0,02–0,15)·F pro t < 5 mm, (0,08–0,2)·F pro t > 5 mm. Síla k vracení výstřižku (pokud se vrací): (0,02–0,05)·F. Přičti síly pružin a porovnej se silou lisu.
3. Těžiště střižných sil: X = Σ(Li·xi)/ΣLi, stejně Y. Zobraz odchylku od osy stopky a varuj nad mez.
4. Začátek a konec pásu: simuluj všechny kroky, nepočítej neúplné kusy, upozorni na neúplný (jednostranný) střih, ukaž načínací dorazy, počet dobrých kusů a využití z celé délky pásu.
5. Varuj na tenké stěny matrice, úzké nebo dlouhé razníky (vzpěr) a úzké výběžky obrysu.
6. Poznámky ke kontrole: propad výstřižků a odpadu, výška průchodu ve vedení, zvlnění pásu.

## 7. Testy

- Rozměry (t = 2, kv = 0,1): výstřižek 20 ±0,1 → Dce 19,92, Dku 19,72; otvor 10 ±0,1 → Dku 10,08, Dce 10,28; bez tolerance 20 → Dce 20, Dku 19,8.
- Pás (B = 50, dp = dm = 0,2, vL = 0,2, dx = ds = 0):
  - bez přítlaku: A = 50,4; okraje −0,4; mezi průchody −0,6
  - s přítlakem a otočením: okraje 0 / −0,2; mezi průchody −0,2
  - s přítlakem a převrácením přes příčnou osu: mezi průchody 0
