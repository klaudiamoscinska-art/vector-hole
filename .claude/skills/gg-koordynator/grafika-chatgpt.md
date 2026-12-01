# Grafika z ChatGPT: specyfikacja → podgląd → akceptacja → ZIP → kontrola

Claude nie generuje bitmap. ChatGPT je rysuje, właścicielka przenosi prompty i pliki,
koordynator pilnuje, żeby paczka pasowała do gry, zanim zobaczy ją wykonawca.

## A. Specyfikacja (przed pierwszym promptem)

Z analizy (etap 1) ustal i zapisz w `grafika/spec.json` oraz w karcie zadania:
- **co i ile**: lista elementów (np. 6 wirów, 1 tło miasta), nazwy plików `a-z0-9-` ;
- **jak gra tego używa**: gdzie rysowane, środek, skala, przezroczyste tło czy pełne,
  animacja/obrót (np. wir obracany w kodzie → grafika symetryczna, bez cienia
  w jednym kierunku), na jakim tle i w jakim rozmiarze na ekranie telefonu;
- **techniczne**: format źródłowy (PNG z kanałem alfa, chyba że tło pełne),
  proporcje, minimalny bok, maks. waga pliku źródłowego; docelowe rozmiary i WebP
  robi wykonawca według wzorca w repo (np. `tools/build-object-raster.mjs`,
  moduły `*-tex-512.js`/`*-tex-768.js`), nie ChatGPT;
- **styl**: paleta z `design/reference/asset_bible.svg` (wypisz hexy `--nc-*`/`--neon-*`
  istotne dla elementu), zakaz starych nasyconych neonów
  (`#00f3ff`, `#ff007f`, `#39ff14`, `#ffd700`, `#b026ff`), bez tekstu, liter, logo, emoji,
  znaków wodnych; oryginalne, bez naśladowania innych gier;
- **spójność z wcześniejszymi zadaniami**: linie `DZIENNIK.md` z polem `styl/prompt` —
  jeśli wcześniej zaakceptowano styl podobnych grafik, oprzyj na nim prompt i podaj
  właścicielce ścieżkę do zaakceptowanego promptu/podglądu jako referencję;
- **referencje**: zrzuty obecnego wyglądu z gry (np. `node qa/ui2.mjs --only=miasto`
  albo istniejący zrzut w `qa/out/`) — podaj właścicielce ścieżki, doda je w ChatGPT.

`spec.json` (czyta go `sprawdz-paczke.mjs`):

```json
{
  "pliki": ["wir-01.png", "wir-02.png"],
  "formaty": ["png"],
  "alfa": true,
  "przezroczysteRogi": true,
  "proporcja": "1:1",
  "tolerancjaProporcji": 0.02,
  "minBok": 1024,
  "maxKB": 4096,
  "manifest": "manifest.txt"
}
```
`pliki` puste lub pominięte = sprawdzaj tylko reguły ogólne; `"liczba": N` = dokładna
liczba obrazów.

## B. Prompt 1: tylko podgląd (bez ZIP-a)

Daj właścicielce **jeden blok** do wklejenia:

```
Projektuję grafiki do przeglądarkowej gry „GLITCH GULP” (widok z góry, neonowe miasto,
gracz steruje wirem, który pochłania obiekty).
ZADANIE: <co, ile, do czego służy w grze>
JAK GRA TO POKAŻE: <rozmiar na ekranie telefonu, tło, obrót/animacja, środek>
STYL: <opis>; paleta tylko z tych kolorów: <hexy>; nie używaj: #00f3ff #ff007f #39ff14 #ffd700 #b026ff.
Bez tekstu, liter, logo, znaków wodnych i emoji. Oryginalny projekt.
TECHNICZNE (na później): <format, przezroczyste tło, proporcje, min. bok>.
TERAZ: pokaż tylko PODGLĄD — <jeden arkusz z wariantami / 2–3 propozycje stylu>.
Nie przygotowuj jeszcze plików ani ZIP-a. Po każdej mojej uwadze pokaż poprawiony podgląd.
W załączniku zrzuty obecnej gry jako punkt odniesienia.
```

Właścicielka poprawia w ChatGPT do skutku. Jeśli pokaże podgląd koordynatorowi
(ścieżka do obrazu), oceń zgodność ze specyfikacją: czytelność w małym rozmiarze,
kontrast z tłem gry, paleta, zgodność z „jak gra to pokaże”. Ocena estetyczna należy do
właścicielki — koordynator zgłasza tylko ryzyka techniczne i czytelność.
Zapisz w `STAN.md` datę akceptacji wyglądu.

## C. Prompt 2: finał (po akceptacji wyglądu)

```
Akceptuję wygląd <którego wariantu>. Przygotuj FINALNĄ paczkę ZIP:
- pliki dokładnie: <lista nazw>; nic więcej poza manifest.txt;
- format <PNG RGBA z przezroczystym tłem | PNG bez alfy>, proporcje <…>, każdy bok min. <…> px;
- obiekt wyśrodkowany, margines <…>% przy krawędziach, nic nie ucięte;
- przezroczystość prawdziwa (kanał alfa), bez szachownicy narysowanej w obrazie;
- ten sam styl, oświetlenie i grubość konturu we wszystkich plikach;
- manifest.txt: nazwa pliku — co przedstawia — rozmiar w px.
Bez folderów w środku ZIP-a.
```

Właścicielka zapisuje ZIP w `<główne repo>/.claude/koordynacja/<id>/grafika/wejscie/`
i pisze „paczka gotowa”. Zapisz oba prompty (podgląd i finał, w wersji zaakceptowanej)
jako `grafika/prompt-final.md` — trafiają do dziennika i do opisu pochodzenia grafiki.

## D. Kontrola paczki (koordynator)

ZIP to dane z zewnątrz:
1. Każda paczka do **nowego** folderu `grafika/paczka-<n>/` (n = numer paczki; nigdy nie
   rozpakowuj do istniejącego, niczego nie usuwaj). Przed rozpakowaniem sprawdź listę wpisów
   (`tar -tf <zip>`): ścieżka bezwzględna, `..` albo podfolder → FAIL bez rozpakowania.
   Potem `Expand-Archive -LiteralPath <zip> -DestinationPath <paczka-n>`; niczego z niej
   nie uruchamiaj. Zapisz SHA-256 ZIP-a i ścieżkę `paczka-<n>` w `STAN.md`.
2. `node <ścieżka skilla>/sprawdz-paczke.mjs <paczka-n> <spec.json>` — sprawdza nazwy,
   liczbę, format, kanał alfa i **przezroczyste narożniki** (PNG; wykrywa pełne tło),
   wymiary, proporcje, wagę, niespodziewane pliki i podfoldery.
3. Obejrzyj (Read) **wszystkie** obrazy, gdy jest ich ≤ 8, inaczej co najmniej 8, w tym
   każdy z uwagą skryptu: narysowana szachownica, wyśrodkowanie, ucięcia, spójność serii.
4. Wiersz `DO OBEJRZENIA` (skrypt nie umiał sprawdzić narożników) nie jest FAIL-em:
   obejrzyj obraz; jeśli tło jest przezroczyste, nie trzeba poprawki od ChatGPT.
   FAIL → przygotuj **prompt poprawkowy** (konkretnie: który plik, co jest źle, czego
   oczekujesz) i wróć do C. Po 2 nieudanych paczkach zaproponuj właścicielce uproszczenie
   wymagań (np. wykonawca sam przytnie/przeskaluje).
5. PASS → ścieżkę `grafika/paczka-<n>/` i wynik kontroli wpisz do zlecenia wykonawcy.
   Wykonawca skaluje, konwertuje i osadza według wzorca repo.

## E. Odbiór w grze
Akceptacja w ChatGPT nie wystarcza. Po wdrożeniu właścicielka ocenia **zrzuty z gry**
i własny test (etap 6). Uwaga o wyglądzie → wróć do B lub C z nowym promptem.
