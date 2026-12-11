# Vector Hole — historia wersji

Zwięzła historia. Aktualny opis gry: `docs/GAME_DESIGN.md`.
Starsze, szczegółowe plany wersji (v2–v12) zostały usunięte w v13 —
są w historii gita (`git log -- docs/`).

## GG-ROAD-CAMPAIGN-RASTER-01 — równa jezdnia; Dzielnice i Wyzwanie dnia w grafice Areny (lokalnie; tylko wygląd; zapis nadal v13; zasady, promienie, hitboxy, układ misji, RNG, ekonomia bez zmian)
- Przyczyna czarnych pól (zgłoszenie właścicielki): pod jasną jezdnią `#0e1622` (szer. R − 18) leżały ciemne pobocza `#080d15` po 9 px przy każdym krawężniku; przy skrzyżowaniu łączyły się z poboczem ulicy poprzecznej i z luką pod zaokrąglonym narożnikiem kwartału w ciemny prostokąt tuż pod płytą skrzyżowania, a cień kwartału (dwa czarne wypełnienia przesunięte o 11 i 16 px, alfa 0,4 i 0,22) kładł ciemny pas na wschód i południe od każdego kwartału (przy kaflu Port Syntez). Obok malowanych, jasnych działek wyglądało to jak dziura.
- `game.js` (`CITY_ART.paintChunk`): na podłodze rundy (`contrast`: Arena, Wyzwanie dnia, Kampania) jezdnia na całą szerokość R, wypełnienie pod czterema zaokrąglonymi narożnikami kwartału, bez cienia kwartału na jezdni; pasy, przejścia, płyty, mosiężne pierścienie, krawężnik i ścianka cokołu bez zmian; brzeg świata nadal ciemny. Przełącznik QA (loopback) `?road=base` = stara jezdnia (porównania z bazą piksel w piksel).
- Runda 2 (decyzje właścicielki): cała jezdnia jednym ciemniejszym odcieniem `ROAD_TONE` `#06090f` (dawniej `#0e1622`), dobranym pomiarem `qa/objcontrast1.mjs`: kontrast krawędzi jadalnych obiektów na jezdni co najmniej jak w bazie w każdej scenie (mediana 73,2 vs 65,9; `#070b12` był jeszcze poniżej bazy na telefonie z dużym wirem), zablokowanych też. Scena powitalna / menu (`SCREEN_FLOOR`) dostaje tę samą równą jezdnię — tylko jezdnię (działki, przygaszenie i cień stopnia jak dotąd).
- Kampania: każda misja maluje działki zestawem podłogi swojej dzielnicy (`lotFloor()`, `LOT_TEX_BY_FLOOR`, `campaignLotVariant()`: (i + 2j + nr dzielnicy) mod n, bez RNG); wektorowe kompozycje dzielnicy jako zapas; po zdekodowaniu zestawu kawałki misji przemalowują się raz (`watch` + `drop` dla kluczy Kampanii). Przygaszenie działek jak w Arenie.
- Kampania: obiekty 20 z 21 rodzajów rysowane bitmapą z konturem (`eat` gdy wir może zjeść, `big` gdy nie), w rozmiarze dotychczasowego wektora (`campaignRasterScale()`, `CAMPAIGN_RASTER_FIT` zmierzone: P ±1%); bossowie/landmarki misji, konwój i obiekty specjalne bez bitmap zostają wektorowe. `renderCampaign()` woła `OBJECT_RASTER.fit()`.
- Wyzwanie dnia: zrzut i test — podłoga i obiekty jak w Arenie (bez zmian w kodzie).
- Testy: nowy `qa/roadcamp1.mjs`; `qa/objraster2.mjs` OR-3c/d/e z `&road=base`, OR-5 (Kampania prosi o bitmapy, klatki inne niż baza) i OR-6 (flaga raster także w `CampaignEntity`); `qa/objcontrast1.mjs` OFF/STEP z `&road=base`, WELCOME z `?road=base` = baza i nowa kontrola „WELCOME road”; `qa/roadcamp1.mjs` (r2): „ciemne” liczone względem własnego odcienia jezdni, menu z `?road=base` = baza, domyślnie równa jezdnia i zmiany tylko w pasach ulic.

## GG-OBJ-CONTRAST-01 — obiekty Areny odcinają się od malowanych działek (lokalnie; tylko wygląd; zapis nadal v13; zasady jedzenia, tiery, promienie, spawn, RNG, ekonomia bez zmian)
- `game.js`: `OBJECT_CONTRAST` — zestaw **mocno** wybrany przez właścicielkę (runda 1 pokazała trzy: delikatnie — podłoga 0,16 / 0,22, kontur 1,2 / rant 0,8; średnio — 0,28 / 0,38, 1,6 / 1,05; mocno — 0,42 / 0,55, 2,1 / 1,35). Przełącznik QA tylko na lokalnym serwerze: `?objContrast=off` (wygląd bazy; rundy 1–4 miały też `keep`, usunięty w rundzie 5).
- (T) malowane działki Areny (6 stref) przygaszone i częściowo odbarwione raz przy malowaniu kawałka podłogi (`paintCityChunk()`); 0 przemalowań na nieruchomych klatkach, bez dodatkowej pamięci.
- (O) [runda 1–4, zastąpione w rundzie 5: kontury gotowe w plikach gry, patrz niżej] bitmapy obiektów: ciemny kontur + jasny rant w kolorze klasy; dwie przycięte kopie na bitmapę liczone raz po zdekodowaniu, w kawałkach ≤ 5 ms poza klatką (wstrzymane, gdy runda jest zapauzowana — arkusz pauzy bez obciążenia CPU, `qa/perf1.mjs`), rodzaje z kadru najpierw (`objectContrastQueue()`, `edt1()`), rysowane zamiast bitmapy (0 dodatkowych drawImage); potem bitmapa jest zwalniana (źródło = przezroczysty GIF 1×1; samo usunięcie `src` trzymało w Chromium porzucone obrazy przy zmianie zestawu 2↔3 px — wyciek wykryty przez `qa/perf1.mjs`, długa sesja) — kopie 7,8 / 17,4 MB zamiast 10,0 / 22,5 MB (2 / 3 px; runda 3). Na zestawie 2 px kontur ma min. 4 px bitmapy, rant 3 px.
- (J) jadalne (`holeCanEat()` gracza) z jasnym rantem, za duże z samym konturem; pulsujący pierścień „mogę zjeść” tylko na wyglądzie wektorowym; plakietka blokady bez zmian.
- Runda 3: **kontur wliczony w rozmiar** (decyzja właścicielki) — obiekt z konturem zajmuje na ekranie tyle, co sama grafika: każda kopia jest rysowana w skali `k` dobranej przy jej budowie tak, by postrzegany rozmiar P (miara `qa/objscale1.mjs`) był równy grafice bez obrysu (T1 też); grafika w środku jest odpowiednio mniejsza, ten sam jeden drawImage. Hitbox, promienie, zasięg i jedzenie bez zmian. Kolejka obrysów: jeden kawałek ≤ 4 ms na klatkę (`requestAnimationFrame`, wcześniej 5 ms co 12 ms timerem).
- Runda 4 (decyzje właścicielki 2026-12-05): **za duży obiekt trzyma długość, jadalny rozmiar** — kopia bez rantu (za duże) ma dłuższy bok z konturem równy grafice (z jej miękką krawędzią, alfa > 60, najwyżej +3%), kopia jadalna jak w rundzie 3 (P); `qa/sizecons1.mjs` SC-GEOM-locked-outlined: żaden rodzaj nie jest krótszy od samej grafiki (samochód 0,991 → 1,009). **Kontury liczone w menu**: poza rundą gra dekoduje z wyprzedzeniem zestaw bitmap następnej rundy Areny (`OBJECT_RASTER.prewarm()`, `Game.prewarmObjects()` z `showScreen()`), a kolejka pracuje w wolnych chwilach (`requestIdleCallback` ≤ 4 ms, najwyżej co 50 ms gdy menu nie ma wolnego czasu; bez rIC `setTimeout`), T1 najpierw; w rundzie Areny tylko to, czego menu nie zdążyło (kawałek na klatkę), nic w pauzie, w ukrytej karcie i w misji. Telefon ×1: menu kończy w ~0,7 s; telefon ×4 z Miastem LVL6: menu bez wolnego czasu, 5 s menu = 6–8 z 21 rodzajów — praca pętli p95 po 5 s menu 35,0 vs baza 27,9 ms, po 45 s 33,3 vs 28,1, od razu 58,2 vs 29,7 (mediana z 5).
- Runda 5 (decyzja właścicielki A, 2026-12-07): **kontury gotowe w plikach gry**, nie liczone w przeglądarce — wygląd (`mocno`) i rozmiar (jadalne P, za duże L) bez zmian. Nowe moduły `objects-contrast-2.js` / `-3.js` (obie kopie 21 rodzajów: `eat` kontur + rant, `big` sam kontur, z położeniem x / y, skalą k i połówką), budowane narzędziem dev `node tools/build-object-contrast.mjs` (Playwright, tym samym algorytmem co `objectContrastWork()` z rundy 4; wejście = wysyłane `objects-raster-2.js` / `-3.js`, nie paczka ChatGPT; `--check` = te same bajty). Wobec kopii liczonych w przeglądarce przez 9447da9: te same rozmiary, x / y / k (różnica 0), piksele ≤ 1,3/255 przy kodowaniu bezstratnym; wysyłane: T1 bezstratnie (jak `LOSSLESS`), reszta WebP 0,92 (średnio ~2/255, w paśmie konturu 3,9–5,9% pikseli > 8/255, < 0,5% > 16/255; całość bezstratnie = 6,8 MB WebP zamiast 2,5 MB). Wydanie: +1 185 128 B (2 px) + 2 212 992 B (3 px) = +3,40 MB surowo, +2,46 MB gzip (statyczne importy `./`, `assemble-release.mjs` bez zmian). Runtime: tylko dekodowanie, jak bitmapy w bazie (zwykłe `Image`: na żądanie w pierwszej rundzie Areny, dekodowane leniwie przy pierwszym rysowaniu; wypróbowany w tej rundzie `createImageBitmap()` dekodował od razu wszystkie 42 kopie na wątku głównym i pogarszał pierwsze sekundy rundy — wycofany), usunięte kolejka obrysów, prewarm w menu (rIC / MessageChannel / setTimeout), `Game.prewarmObjects()`, zwalnianie bitmapy i kod pola odległości; menu znów nie ładuje bitmap (`qa/objraster2.mjs` OR-5 = kontrakt bazy); przełącznik `keep` usunięty. Pamięć zdekodowanych kopii 7,82 MB (2 px) / 17,39 MB (3 px) wobec 9,98 / 22,46 MB bitmap bazy. Tempo (telefon 390×844, CPU ×4, przebiegi naprzemienne, mediana z 5; laptop dławiony zasilaniem, więc liczby bezwzględne zawyżone): runda od razu po załadowaniu — praca pętli p95 130,8 vs baza 97,2 ms (cel ≈ baza niepotwierdzony), pop-in ≈ baza (wszystkie rodzaje 5,2 vs 5,2 s); bez dławienia pop-in 697 vs 680 ms; dekodowanie na wątku głównym nie większe niż w bazie (ślad Chromium). perf1: te same FAIL-e co baza w tych samych warunkach (release 11 497 → 13 962 KB gzip).
- Runda 6 (decyzja właścicielki 2026-12-11: b + c, kompresja, cień działek): (1) **dekodowana jest tylko kopia rysowana** — pierwsze żądanie rodzaju ładuje `eat` albo `big` (wg `holeCanEat()`), nie obie; rozgrzewka pozostałych rodzajów bierze kopię, którą rysuje obecny tier jedzenia gracza (`OBJECT_RASTER.eatTier`, ustawiany w `Game.render()`); druga kopia dopiero przy pierwszym rysowaniu (np. przy odblokowaniu) — do jej zdekodowania obiekt jadalny zostaje kilka klatek przy kopii `big` (nigdy odwrotnie: zablokowany nie dostaje jasnego rantu), potem jak dziś. Wygląd, rozmiar (eat = P, big = L), `?objContrast=off`, gfx 0 i Kampania bez zmian. (2) **WebP 0,85 dla T2–T6** (T1 nadal bezstratnie; `tools/build-object-contrast.mjs --lossy=X` do porównań, `--check` = te same bajty): pasmo konturu wobec kopii bezstratnej > 16/255 w 0,93% (2 px) / 0,55% (3 px) pikseli (0,92: 0,48% / 0,28%), wzrokowo bez rozmycia; moduły 1 008 636 + 1 862 260 B (było 1 185 128 + 2 212 992; −527 224 B surowo, −401 146 B gzip). (3) **Cień działki tylko na działkach wektorowych:** pas L 12 px rgba(0,0,0,0,36) („The lot lies a step below the sidewalk”) nie jest już rysowany na malowanych kaflach 6 stref Areny (PM/TG/PS/PI/GG/RM) — niezależnie od kontrastu, więc `?objContrast=off` różni się od bazy tylko tym; Kampania, zapas wektorowy i gfx 0 bez zmian (visual2 i jego obraz wzorcowy bez zmian). Przełącznik QA na pętli zwrotnej `?lotStep=on` przywraca cień do porównań piksel w piksel (`qa/objcontrast1.mjs` OFF = `?objContrast=off&lotStep=on`, nowe STEP i arkusz `final-cien.png`; MEM: jedna kopia na rodzaj = 21 zdekodowanych, obie = 42). Koszt na klatkę zero (malowanie kawałka podłogi).
- Runda 7 (poprawki po recenzji, decyzja właścicielki 2026-12-11: tylko Arena): przygaszenie malowanych działek i brak cienia „stopnia” działają wyłącznie na podłodze rundy (`CityFloor.contrast`); scena powitalna i menu (`SCREEN_FLOOR`) wracają do wyglądu bazy; zablokowany obiekt z jeszcze niezdekodowaną kopią „big” rysuje gotową „eat” zamiast wektora [cofnięte w rundzie 8].
- Runda 8 (poprawki po recenzji 2): flaga kontrastu podłogi przekazywana jawnie (`paintCityChunk(…, contrast)`; w r7 `this.contrast` w `CITY_ART.paintChunk` było zawsze puste, więc przygaszenie nie działało nigdzie), zablokowany obiekt bez kopii „big” znów rysuje się wektorowo (bez jasnego rantu), a w SZALE rozgrzewka dekoduje też „big” rodzajów odblokowanych SZAŁEM; `qa/objcontrast1.mjs` WELCOME z kontrolą pozytywną i nowa asercja FLOOR (luma i chroma działek rundy < baza).
- Runda 9 (tylko opisy): gfx 0 w Arenie ma przygaszone tło bez cienia „stopnia” jak wyższa jakość (kod bez zmian); dekodowanie „big” w SZALE zależy od tego, czy rozgrzewka trwa w czasie SZAŁU.
- Testy: nowy `qa/objcontrast1.mjs` (baza vs kandydat: zrzuty i arkusze, kontrast krawędzi, przemalowania, OFF = wygląd bazy piksel w piksel, pamięć, pop-in); `qa/objraster2.mjs` OR-3c/d/e porównują z wyłączonym krokiem rozkładu po obu stronach i z kandydatem na `?objContrast=off` (wcześniej padały już na bazie); `qa/objfix3.mjs` FX-T4 sprawdza grafikę z `?objContrast=off`; `qa/objscale1.mjs` (draw) i `qa/sizecons1.mjs` (geom) sprawdzają grafikę z `?objContrast=off`, a od rundy 3 także wygląd z konturem tym samym kontraktem (SF-DRAW-scale-outlined, SF-DRAW-T1-outlined, SC-GEOM-locked-outlined, SC-GEOM-unlock-outlined); `qa/objraster2-scale.mjs` czyta bitmapy z `?objContrast=keep` (od rundy 5 z `?objContrast=off`); `qa/objcontrast1.mjs` SHEETS: arkusze < 5 000 000 B.

## GG-FX-RASTER-01 — malowane smugi, efekty pochłaniania i ozdoby Finiszu (lokalnie; tylko wygląd; zapis nadal v13; ceny, odblokowania, id, liczba, prędkość, życie i losowość cząstek, punkty śladu oraz czas i treść banera bez zmian)
- Grafika: generated in ChatGPT (2026-12-03) from the owner's prompt — pięć arkuszy RGBA 1536×1024 i osobny płatek Neonowej Róży 1254×1254 (SHA-256 w narzędziu).
- `tools/build-fx-raster.mjs --sheets=DIR [--check]` (dev-only) → `fx-raster.js` (22 bitmapy WebP jako `data:`, ok. 167 KB, próg 300 KB): zeruje resztki pod progiem alfy, sprowadza barwy do palety z zachowaniem jasności, przycina i wygasza brzegi.
- `game.js`: `FX_RASTER` — przedmiot jest w całości z bitmap albo w całości z Canvas (przed wczytaniem i po błędzie: dotychczasowy rysunek). Dekodowanie na żądanie; noszone przedmioty na starcie rundy. Smuga-pas jest pocięta na plasterki, które się wygładzają i dodają bez szwów wzdłuż śladu; Iskra i Impuls to stemple. Klasyczny bierze kolor zjedzonego obiektu z podręcznej listy stempli; Pryzmat ma jedną bitmapę z czterema kolorami. Ikony Efektów i Finiszów w Warsztacie z bitmap (Finisz Klasyczny bez zmian).
- Kolor jak wir (decyzja właścicielki 2026-12-03): smuga, efekt pochłaniania, ozdoba i napis Finiszu (bitmapy i zapas Canvas) biorą kolor założonego wiru, w Warsztacie wiru na podglądzie (także nieposiadanego; ikony i miniatury też). Horyzont `#37DCEB`, Biała Plazma `#E4F1FF`, Wir Pryzmat cztery kolory. Bez zmian: pozycje „Pryzmat”, Efekt i Finisz Klasyczny, efekty rywali. Nazwy: Fioletowa Szczelina → Szczelina (Rift), Złoty Szczyt → Szczyt (Peak), Zielona Burza → Burza (Storm); nowe opisy Impulsu, Pikselowego Wybuchu, Neonowej Róży, Szczeliny, Szczytu i Burzy (PL/EN). Id, ceny, własność i zapis bez zmian.
- `style.css`: na telefonie (pionowo i poziomo) i w niskiej ramce opis w karcie Warsztatu ma do trzech wierszy i mniejszą czcionkę (pola bez zmian wysokości), bo nowe opisy są dłuższe.
- Duży wir: smuga widoczna ≥ 1,3 r za obręczą — punkty wiru większego niż r 60 żyją dłużej (`trailTiming()`, zostają na podłodze, po zatrzymaniu gasną w 1,5 s), większe i mocniejsze znaki; do r 60 smuga jak dotąd; własny kęs rysowany nad wirem, większy i z obrysem, z krótkim pokazem kształtu przy obręczy (`biteOver()`, `drawBiteShow()`), tak samo w podglądzie Warsztatu. Przyczyna: cząstki kęsa były rysowane pod tarczą wiru, a ślad dużego wiru mieścił się pod nim.
- Punkt śladu ma stały numer: kształt, miejsce i kolor malowanej iskry (w zapasie Canvas tylko kolor Wiru Pryzmat) nie zmieniają się, póki punkt żyje; podgląd Smugi w Warsztacie zostawia punkty w miejscu jak runda.
- Testy: nowy `qa/fxraster1.mjs`; listy plików wydania w `qa/release.mjs` i `qa/crazygames-basic1.mjs`.

## GG-HOLE-RASTER-02 — siedem pozostałych malowanych wirów: Cyjan, Toksyczna Zieleń, Ultrafiolet, Neonowe Złoto, Biała Plazma, Aurora Finału, Pryzmat (lokalnie; tylko wygląd; zapis nadal v13; promień, zasięg, tempo, punkty, RNG, prędkości obrotu i limity pamięci sprite'ów bez zmian)
- Grafika: wygenerowana w ChatGPT (2026-12-02) na podstawie promptu właścicielki — siedem arkuszy RGBA 1536×1536 (SHA-256 w narzędziu): dysk, serce, obręcz, korona.
- `tools/build-hole-raster.mjs` → `hole-raster.js`: 39 bitmap (było 11), ok. 777 KB (próg 850 KB); 11 bitmap Horyzontu, Gorącego Różu i Kryształu bajtowo bez zmian (narzędzie odmawia zapisu, gdy się zmienią). Nowe kroki: serce wygaszone przed mlecznym pasem, czarny środek 0,31–0,32 R; cień obręczy na dysku; obręcze do koła z czystym brzegiem; korony z osobnych części co równy kąt (9 bąbli, 12 płomieni, 6 wyładowań, 6 pryzmatów ostrzem na zewnątrz), orbita Ultrafioletu wyśrodkowana.
- `game.js`: `HOLE_RASTER` dekoduje wyglądy na żądanie (rysowany od razu, potem wyglądy rywali; reszta dopiero, gdy coś ją rysuje, np. Warsztat) — 18 MB zdekodowanych obrazów w rundzie zamiast 27 MB; Biała Plazma, Aurora Finału i Pryzmat nigdy nie są przebarwiane (`HOLE_RASTER_FIXED`).
- Limit łącznego rozmiaru wydań w `assemble-release.mjs` (`RETENTION.maxBytes`): 400 → 600 MiB (decyzja właścicielki 2026-12-02). Krok sprawdzający w `.github/workflows/deploy-pages.yml` nadal ma 400 MiB.
- Testy: `qa/holeraster1.mjs` (10 wyglądów; HR-10 dekodowanie na żądanie; kierunek ramion nowych wirów mierzony małymi krokami), `qa/release.mjs` (limit 600 MiB), `qa/hole1-shots.mjs` (czeka na 10 wyglądów).

## GG-HOLE-RASTER-01 — trzy malowane wiry: Horyzont, Gorący Róż, Kryształ (lokalnie; tylko wygląd; zapis nadal v13; promień, zasięg, tempo, punkty, RNG, prędkości obrotu i limity pamięci sprite'ów bez zmian)
- Grafika: wygenerowane w ChatGPT (2026-12-02) na podstawie promptu właścicielki — trzy arkusze RGBA (arkusz-3.png Horyzont, arkusz-4.png Kryształ, arkusz-roz.png Róż; SHA-256 w narzędziu), po 4 części: dysk, serce, obręcz, korona (Horyzont bez korony).
- `tools/build-hole-raster.mjs --sheets=DIR [--check]` (dev-only) → `hole-raster.js` (11 bitmap WebP jako `data:`, ~227 KB; mało miejsca: kontrola wydania trzyma 26 wydań w 400 MB, `qa/release.mjs` L1): usuwa zakłócenia alfy 1–15, środkuje części (czarny środek, linia obręczy; ≤ 1% R), wyrównuje lekko owalne obręcze i koronę do koła, przycina dysk Horyzontu do wnętrza namalowanej obręczy i dysk Różu do równego koła, ustawia 8 odłamków Kryształu równo co 45°, dodaje lekki barwny cień obręczy przy krawędzi dysku Różu i Kryształu (inaczej obręcz zlewa się z dyskiem).
- `game.js`: `HOLE_RASTER` — wir jest w całości z bitmap albo w całości z Canvas (przed wczytaniem i po błędzie dekodowania: dotychczasowy rysunek); po wczytaniu stare sprite'y tego wyglądu znikają z pamięci; kolor rywala nakładany raz, przy tworzeniu sprite'a (jasność bitmapy + jego kolor), w klatce tylko stemplowanie. Materia, dysk akrecyjny, pierścienie ssania i `look.live` zostają Canvas. Bitmapy są zapisane tak, że po lustrze GG-UX-03 każde ramię ciągnie się za obrotem swojej warstwy (serce Kryształu kręci się odwrotnie niż dysk, więc ma odwrotny skręt).
- Runda 2 (po odbiorze właścicielki): Róż — dysk ciemnieje ku krawędzi, obręcz mocniejsza, czarny środek większy (0,34 R); Kryształ — jaśniejsza obręcz, ciemniejsze wnętrze; złoty rywal — ciepłe złoto zamiast oliwkowego (`HOLE_RASTER_WARM`); bitmapy Horyzontu bez zmian.
- Testy: nowy `qa/holeraster1.mjs`; `qa/ux3.mjs` V znów działa (kopiuje moduły bitmap, porównuje rysunek Canvas z bitmapami wyłączonymi, nie myli końców linii Windows); `qa/hole1-shots.mjs` kopiuje moduły `*.js` i czeka na bitmapy; listy plików wydania w `qa/release.mjs` i `qa/crazygames-basic1.mjs`.

## GG-CITY-RASTER-02 — elementy etapów Centrum z bitmap „Paczki B” + malowany Drugi brzeg (lokalnie; tylko wygląd; zapis nadal v13; poziomy, ładowanie, nagrody, etapy, działki i fallback Canvas obu sektorów bez zmian)
- **Runda 2 — Drugi brzeg (LVL 6–12) malowany:** grafiki wygenerowane w ChatGPT (paczka GLITCH_GULP_Drugi_Brzeg_FINAL, ZIP SHA-256 2fec5f0e4ceaac453b5774f65da1b181b2c6cf4dad5c9bc31a28e64210291ac0), prompt: elementy Drugiego brzegu w stylu malowanego Centrum, według zaakceptowanego podglądu panoramy — most wantowy z dwoma pylonami, odciągami, balustradą i filarami w wodzie, brama przyczółka (dwa słupy z lampami na wspólnej płycie), pas nocnej wody z neonowymi refleksami i mur nabrzeża (oba bez szwu w poziomie), wąski plac z misą fontanny bez strumieni, ławką i latarnią po każdej stronie, smukła Wieża Brzegu z pierścieniami-tarasami, rozwidloną koroną i latarnią; PNG (most, brama, plac, wieża z alfą), bez tekstu (6 PNG). Budynki, tło, nabrzeże i dźwig — z trzech paczek Centrum.
- `tools/build-city-raster.mjs --far=DIR` (nagłówek narzędzia i modułu wymienia 4 paczki): most / brama / plac / wieża przycięte do ramki alfa i zmniejszone do największego rozmiaru w grze (most 512 px, brama 128, plac 192, wieża w rozmiarze paczki — nigdy powyżej), WebP z alfą; woda (146 px wys.) i mur (48 px) skalowane okresowo, WebP stratny — szew sprawdzony po zdekodowaniu (woda 37 przy kroku wewnętrznym do 56, mur 19 przy 148); kotwice liczone z obrazów do meta (pokład mostu i jego końce, lampy pylonów, lampy bramy, misa fontanny i lampy placu, latarnia wieży). Istniejące 50 bitmap odtworzone bajt w bajt; `--check` PASS (56 bitmap). `city-raster.js` ~674 KB → ~860 KB (880 364 B; jeden moduł, graf wydania bez zmian).
- `game.js`: `drawShoreScene()` rozdziela jak `drawCityScene()`: bitmapy gotowe → `drawShoreRasterScene()` (fade-in nad Canvas), inaczej / po błędzie dotychczasowy Drugi brzeg, przeniesiony bez zmian do `drawShoreSceneCanvas()`. Ten sam układ (`SHORE_PLOTS` / `SHORE_CENTER_EDGE` / `SHORE_GEO` / `SHORE_BUILT` / `SHORE_WINDOW_STAGE`, woda co najmniej `opts.floor`, `skyTop`, odsłona etapu); plac poszerzony o 0,4% szerokości z każdej strony (nie wchodzi na fasady działek 7 i 8). Warstwy statyczne we własnym slocie (`CITY_RASTER.shore`), klatka blituje i rysuje tylko ruch (odbicia, światła mostu i ulicy, strumienie fontanny, latarnia wieży, dźwig, szyldy). Wspólny helper `cityRasterBuilding()` wydzielony bez zmian z `cityRasterGeom()` (malowane Centrum pikselowo jak w rundzie 1). `canvas.__shoreArt` (QA).
- Testy: `qa/cityraster1.mjs` CR-1 (6 bitmap paczki C, 4 paczki w nagłówkach), CR-4 (a) fallback Canvas Drugiego brzegu pikselowo = baza, (b) malowany LVL 6–12 i 99% na 4 ramkach + DPR 3, przed LVL 6 tylko plan; CR-5 (odsłona LVL 7, miniatury LVL 7–12 malowane), CR-6 (koszt klatki LVL 12); `qa/city2.mjs` czeka na bitmapy przed klatkami Drugiego brzegu (logika sprawdzeń bez zmian).
- Runda 2, poprawki po recenzji: zbyt niskie płótno Drugiego brzegu (do 47 px; żadna obecna ramka) nie zatrzymuje już gry na ok. 0,8 s i nie przełącza Miasta na Canvas do końca sesji (krok kafli tła i nabrzeża nigdy ≤ 0, wysokość zabudowy co najmniej 1 px); zasłona nocy nowego brzegu z wyraźniejszym krokiem LVL 7 → 8 (`SHORE_RASTER_VEIL`; wartości złagodzone w rundzie 4); płótno pomocnicze zasłony zwalniane po złożeniu warstwy. Test CR-7: malowany Drugi brzeg na wszystkich 25 ramkach `qa/responsive.mjs` (portale, telefony poziomo, tablety) oraz płótno 40 / 24 / 12 px.
- Runda 3 (wygląd LVL 11 malowanego Drugiego brzegu): dźwig nad Wieżą Brzegu ma głowicę jak na LVL 8 i krótki maszt, który wspina się z wieżą, a plakietka „NOWY BUDYNEK” bez miejsca nad dźwigiem staje obok głowicy zamiast na placu z fontanną (także na LVL 10); test CR-8.
- Runda 4 (odbiór właścicielki): każdy szyld należy do jednego budynku — pionowy wisi uchwytami na jego ścianie (z prawej lub odbity z lewej) i nie zachodzi na sąsiada, poziomy jest pod dachem na środku fasady z oknami, a gdy brak miejsca, szyldu nie ma; szklane kładki (LVL 4+) biegną za budynkami w prześwitach między wieżami i nigdy nie przecinają szyldów ani budynków (do 2 w jednym prześwicie, najwyżej 3 prześwity); Drugi brzeg na LVL 6–8 wyraźnie jaśniejszy (lekka zasłona zamiast mocnej, jaśniejsza woda). Test CR-9.
- **Runda 1 — elementy etapów Centrum:**
- Grafiki wygenerowane w ChatGPT (paczka GLITCH_GULP_Core_City_Paczka_B_FINAL, ZIP SHA-256 49987b187ecb2393b2a1e7ab432c0c82b81d041460a6b357ea3b85351dffd9a5), prompt: elementy etapów miasta w stylu wdrożonego Centrum — dźwig (głowica + powtarzalny maszt), szyldy pionowe i poziome w pięciu kolorach palety, powtarzalny dźwigar toru kolejki i filar, skład kolejki, szklana kładka bez zakończeń, dron (17 PNG RGBA).
- `tools/build-city-raster.mjs` ma nowy argument `--stage=DIR`; nagłówek narzędzia i modułu wymienia wszystkie trzy paczki (Asset_Pack_v1, Nabrzeze_FINAL, Paczka_B_FINAL). Elementy przycięte do ramki alfa i zmniejszone do tego, co gra rysuje najwyżej (głowica 380 px, szyldy 180 px / 220 px, dron 96 px…); kafle (maszt, dźwigar, kładka) zapisane bezstratnie i skalowane okresowo (szew nie odbiega od reszty kafla); z masztu wycięta słaba cyjanowa poświata wnętrza (alfa < 30); `--check` PASS (50 bitmap). `city-raster.js` ~519 KB → ~674 KB (689 682 B).
- `game.js`: `cityRasterCrane` (głowica na szczycie, maszt = kafel w pionie od zbudowanej części do głowicy w skali głowicy; głowica zmniejsza się, gdy brak miejsca pod nagłówkiem, więc dźwig nigdy nie wchodzi nad `skyTop`; hak, lina i czerwone światło w kodzie), `cityRasterSigns` (szyld pionowy z uchwytami przy prawej krawędzi budynku, poziomy pod dachem; kolor = kolor palety jak dotąd), tor w `cityRasterFront` (dźwigar kafelkowany + filary pocięte na 3 części: głowica / trzon / stopa; warstwa statyczna), `cityRasterTrain` (skład nosem w prawo, reflektor ze stempla), `cityRasterBridges` (kafel między budynkami), `cityRasterDrones` (16–22 px css, światło pozycyjne ze stempla). Bitmapy skalowane raz do rozmiaru urządzenia i trzymane (`cityRasterSprite()` / `cityRasterStrip()`), klatka tylko je blituje. `canvas.__stageArt` (QA) liczy rysowane elementy.
- Dwie poprawki warunków w kodzie, bez których elementy nie pojawiały się wcale (od GG-CITY-RASTER-01): szyld pionowy miał ujemną wysokość (`bodyTop - (ground - base)` zamiast odwrotnie), a kładka wymagała, by budynek pośrodku był niższy od niej o ponad 1,2 piętra — przy stałym układzie miasta nie zachodziło to nigdy. Teraz: do 3 kładek rozłożonych wzdłuż panoramy (przed budynkiem pośrodku), szyldy pionowe na co trzecim budynku.
- Testy: `qa/cityraster1.mjs` (CR-1: 17 bitmap Paczki B dekoduje się w rozmiarach z meta, nagłówek wymienia 3 paczki, brak ścieżek lokalnych; CR-2b: elementy etapów rysowane z bitmap na LVL 1/3/4/5/6 i przy 99% ładunku, dźwig nie wyżej niż `skyTop`).

## GG-CITY-RASTER-01 — Centrum Core City jako malowana panorama rastrowa (lokalnie; tylko wygląd; zapis nadal v13; poziomy, ładowanie, nagrody, etapy i Drugi brzeg bez zmian)
- Grafiki wygenerowane w ChatGPT (paczka GLITCH_GULP_Core_City_Asset_Pack_v1, ZIP SHA-256 D6B76972C314F5E6D32977433263FC3EF731A91642469B14A3AA4F41C03BAFCD), prompt: opis Core City — panorama z boku, styl kafli planszy. Nabrzeże (runda 4) jest z drugiej paczki: ChatGPT, paczka GLITCH_GULP_Nabrzeze_FINAL (ZIP SHA-256 4DABC83EA01E4F7B678D7FA57C612BA649C0F2027C617FECD45D0BA103620365), prompt: pas promenady z 2 kwitnącymi drzewami, latarniami, donicami. Do gry trafiają: tło nieba z mglistą panoramą, pas nabrzeża (drzewka, krzewy, latarnie), Wieża Rdzenia i 10 typów budynków z modułów (dach + piętro × n + parter); pełne budynki i podglądy z paczki zostają poza grą.
- `city-raster.js` (WebP jako `data:` URL, ~519 KB, statyczny import `./city-raster.js`), budowany przez `tools/build-city-raster.mjs --pack=DIR --shore=nabrzeze.png` (dev-only): tło przycięte pod pasem horyzontu; nabrzeże z paczki GLITCH_GULP_Nabrzeze_FINAL (RGBA 2172×724, kafelkuje się w poziomie; alfa odtworzona przez ChatGPT z RGB) z trzema poprawkami narzędzia (`cleanShore()`): zamknięte dziury w pniach i gałęziach wypełnione (ciemne, półprzezroczyste piksele wewnątrz drzewa stają się nieprzezroczyste w swoim kolorze; duże przerwy między gałęziami zostają), słaba półprzezroczysta poświata wokół latarni i koron odcięta, miękki brzeg w kolorze sąsiedniej grafiki, pyłki usunięte, cienki ciemny obrys koron zdjęty; chodnik nieprzezroczysty na kolorze ulicy, szum pod chodnikiem usunięty, latarnie wykryte automatycznie; wieża bez dalekiej części ciemnej poświaty; moduły w szerokości 160 px (najszerszy slot: desktop 2560 px × DPR 2).
- `drawCityScene()` rysuje Centrum z bitmap (`drawCityRasterScene()`): sloty, kolejność budowy, wysokości i dachy z `cityLayout()` (strumień RNG bez zmian), typ budynku = kolor `CITY_PALETTE[buildRank % 5]` + najbliższy kształt dachu, fasada tak szeroka jak budynek Canvas, wysokość w całych piętrach, krawędzie segmentów na pełnych pikselach urządzenia (bez szwów przy DPR 1/2/3). Budowany budynek rośnie od parteru piętro po piętrze, a nad nim zostaje mglista sylwetka jego docelowej wysokości; z kolejnych budynków widać tylko 2 następne (na miniaturze 1), a Wieża Rdzenia przed LVL 6 jest taką samą sylwetką — ciemną, mglistą, w kolorze dalekiego miasta (#081C2B, ~12% barw bitmapy, alfa 0,5), bez linii konturu, prążków i poświaty, cofniętą w głąb (pełna wieża dopiero na LVL 6). Kształt budynku z alfy bitmapy, wieży z jasności ≥ 120 (sama bryła, bez poświaty; pierścień zastąpiony prostą między krawędziami nad nim i pod nim, krawędzie wygładzone). Reszta niewidoczna. Pas nabrzeża nigdy nie jest powiększany ponad rozdzielczość bitmapy (1 px urządzenia ≤ 1 px źródła). Tło kafelkowane w poziomie, góra przechodzi w `--nc-bg`.
- Elementy etapów zostały w Canvas, dopasowane do bitmap: miękkie poświaty ze stempli zamiast `shadowBlur` — dźwig kratownicowy ze światłem, latarnie z bitmapy zapalane na etapie 2 (przed nim nabrzeże przygaszone) + smugi świateł na chodniku, szyldy neonowe (etap 3), kładki i kolejka (4), drony (5), pulsująca poświata i światło w trzonie wieży (6); reflektory, zorza, skan i plakietka „NOWY BUDYNEK” jak dotąd; odsłona etapu z miękkimi iskrami (baner wspólny, `drawCityRevealBanner()`).
- Nabrzeże stoi nad przełącznikiem sektora (`opts.floor`, jak rzeka Drugiego brzegu; najwyżej 30% wysokości pod nagłówkiem), pod nim ciemne nabrzeże; tor kolejki etapu 4 (przygaszona belka na słupkach) i pociąg biegną za budynkami; plakietka „NOWY BUDYNEK” bez miejsca nad dźwigiem stoi nad przełącznikiem.
- Wydajność: nieruchome warstwy (tło / nabrzeże + wieża + budynki) składane raz na rozmiar i stan w dwóch płótnach offscreen; klatka = dwa blity + ruchome elementy (LVL 6, telefon 390×844 DPR 2: 0,10 ms vs 0,38 ms Canvas na tej samej stronie, `qa/out/gg-city-raster-01/logs/cityraster1-cost-r2.log` — `--only=cost` uruchomione solo; w przebiegu równoległym z innymi testami liczby rosną, np. 0,50 / 0,97 ms w `cityraster1-cand-r2.log`; zbudowanie sylwetek (zamiast obrysów z r2) to jednorazowo ok. +10 ms przy zmianie poziomu/ładunku na DPR 2–3 — pomiar z r2, nie powtarzany po r3).
- Zanim bitmapy się zdekodują albo gdy się nie da (brak WebP, błąd) — dotychczasowe Centrum Canvas (`drawCitySceneCanvas()`, bez zmian), bez błędu w konsoli; po dotarciu bitmap 0,35 s przenikania (bez niego przy ograniczonym ruchu). Drugi brzeg (`drawShoreScene()`) bez zmian.
- Testy: `node qa/cityraster1.mjs --base=DIR` (nowy), `qa/city2.mjs` porównuje z bazą Centrum Canvas (bitmapy wyłączone), listy plików wydania w `qa/release.mjs` i `qa/crazygames-basic1.mjs` + `city-raster.js`.

## GG-SIZE-CONSISTENCY-01 — wir nie wygląda na większy od obiektów, których nie może zjeść: skok wzrostu ×1,15 na progu tieru + promienie 19 rodzajów T2–T6 (lokalnie, wariant B FINAL; tylko Arena i Wyzwanie dnia; zapis nadal v13)
- Przyczyna (`qa/sizecons1-measure.mjs`): jadalność T2–T6 = tier wiru, wir rysuje dysk do 1,07 R i rośnie w tierze ×1,31–1,67, więc przez 13–84% tieru był dłuższy od zablokowanych obiektów (kiosk T2 już od 1. fragmentu); latarnia, tramwaj i maszt były za to przy odblokowaniu dłuższe od wiru.
- `CONFIG.arena.growthJump` 1,15 / `growthJumpMs` 300, `arenaRadiusForUnits()` / `arenaUnitsForRadius()`: te same jednostki na tier, w tierze do R_m/1,15, skok do R_m; fizyczny (`Hole.arenaGrowTo()` / `stepSurge()`) — zasięg, tier, odblokowanie i baner dopiero przy osiągnięciu progu.
- `ARENA_KIND_RADIUS` (19 rodzajów; pasmo L ≥ dysk przed skokiem, L ≤ 0,95 dysku przy odblokowaniu), te same bitmapy WebP skalowane (`OBJECT_RASTER.get()`); losowanie z `TIERS` zostaje (strumień seeda bez zmian).
- Rywale: zjedzony rywal i start rywala liczone w jednostkach (bez przewagi z płaskiej krzywej). Kampania bez zmian (`radiusForUnits()`), GDD opisuje świadomą różnicę.
- Pilotaż: A (tylko obraz) odrzucony; B na 4 rodzajach (99e30e8), B FULL (e9b9bd8), integracja bez przełącznika `SIZE_PROTO`. Test: `node qa/sizecons1.mjs --base=DIR` (+ `--only=pace --seeds=100`), zrzuty `node qa/sizecons1-shots.mjs --base=DIR`.

## GG-OBJECTS-SCALE-FIX-01 — obiekty Areny T2–T6 tak duże jak ich hitbox + znacznik wymaganego tieru przy wirze + fragment T1 zjadany przez gracza od 1,0 R (lokalnie, wariant C + V2g; zapis nadal v13; progi, hitboxy, ekonomia, nagrody, boty, kampania bez zmian)
- Audyt (`qa/objscale1.mjs`): jadalność = tier wiru, a promień obiektu leży tuż nad startem tieru poniżej, podczas gdy wir rośnie w tierze o 31–67%; bitmapy były też optycznie lżejsze niż r (0,70–0,94 r). Przed zmianą zablokowany obiekt wyglądał na wyraźnie mniejszy od wiru przez 80–100% tieru. REVIEW-01: żadna statyczna skala nie odróżni „zablokowany” od „jadalny” przy progu.
- `OBJECT_VIEW_SCALE` (bitmapa ×1,07–1,44, wektor ×1,00–1,24; `node qa/objscale1.mjs --derive`): postrzegany promień obrazu = r. Pierścień „mogę zjeść” bez zmian (r + 3). `spawnViewBox()` / `spawnSpotFree()` liczą obraz w nowej skali.
- Znacznik blokady (`LOCK_BADGE`, `Game.lockBadgeTargets()`, `Game.drawLockBadges()` po wirach w `render()`): kłódka + „T2…T6” w kolorze tieru nad zablokowanym obiektem przy wirze, zanim krawędź wiru dotknie obrazu; maks. 4 najbliższe; stan z `holeCanEat()`; portal T4 też.
- V2g (zatwierdzone przez właścicielkę i GPT, FINAL INTEGRATION): fragment T1 pochłaniany przez wir gracza od 1,0·R (`CONFIG.arena.fragmentReach` = [1,0, 0, tylko gracz]; dotąd 0,85·R jak każdy obiekt). Powód: wir jest rysowany do ~1,16 R, a fragment 0,85–1,16 R od toru chował się pod brzegiem i wyjeżdżał niezjedzony. Rywale, kapsuła, Złoty Rdzeń, portal, T2–T6, SZAŁ, Kampania, nagrody, wzrost, progi, zapis bez zmian. Warianty V0–V3g zmierzone w symulacjach (bot casual, 2 profile × 40 rund): wersja dla wszystkich wirów wzmacniała rywali. Test: `qa/objscale1.mjs` SF-SOURCE-v2g (kod jedzenia = baza + dokładnie ta zmiana), SF-EAT-v2g-player / rivals / frenzy, SF-EAT-others, SF-EAT-campaign.
- FINAL-03 (odbiór GPT: kłódka za mała na telefonie): plakietka 21 px (było 17), ciemna obwódka i nieprzezroczyste tło (kontrast na jasnych/neonowych podłogach), kłódka i napis w jaśniejszym odcieniu tieru; wcześniej w pełni widoczna (max(0,7 R, 32 px), było max(0,6 R, 26 px)); `Game.lockBadgePlacements()` — nad obrazem / pod / obok, nigdy na wirze, HUD, minimapie, obrazie innego oznaczonego obiektu ani innej plakietce.
- Wariant A (obraz = 0,88 wiru przy progu, ×1,21–2,0) odrzucony w review: obrazy do 2,4 r poza hitboxem, luka „dotyk → pochłanianie” do 1,9 R, +38% czasu klatki w gęstej scenie telefonu.
- Testy: `node qa/objscale1.mjs --base=DIR` (SF-RULE/CAP/GAIN/ORDER/RING/T1, SF-SIGNAL-*, SF-DRAW-*, SF-LAYOUT-*, SF-SOURCE*); zrzuty `node qa/objscale1-shots.mjs --base=DIR`.

## GG-OBJECTS-FIX-03 — ostrzejsze T1 z obręczą i wyraźniejszym pulsem; obiekty Areny nie powstają na sobie (lokalnie; zapis nadal v13; hitboxy, ekonomia, boty, kampania bez zmian)
- Spawn bez nakładania (T1–T6, start rundy, Daily, respawn, Złoty Rdzeń, Burza portali): `settleSpawn()` / `Game.separateObjects()` / `Game.settleRespawn()` w `game.js`; ślad = koło trafienia r, odstęp 6; przesunięcie po stałej spirali bez losowania (seed i liczba obiektów bez zmian). Baza: średnio ~26 nakładających się par na rundę i ~12% respawnów na innym obiekcie; po zmianie 0.
- T1: `fragment` i `kapsula` przeeksportowane z zatwierdzonych natywnych PNG jako bezstratny WebP (`tools/build-object-raster.mjs --only=fragment,kapsula`; pozostałe 38 bitmap bajt w bajt); błąd względem idealnej referencji −19% średnio. Obręcz T1 (`OBJECT_T1`, `drawT1Raster()`), puls ±7% + jaśnienie obręczy.
- Testy: `node qa/objfix3.mjs --base=DIR --pack=DIR` (FX-S0…S10, FX-T0…T6), zrzuty `node qa/objfix3-shots.mjs --root=DIR [--only=full,pulse,overlap]`.
- REVIEW-01: spawn pilnuje też OBRAZU (prostokąt sylwetki bitmapy `SPAWN_VIEW` + obręcz, odstęp 3) — baza miała średnio ~11 niedopuszczalnych nakładań obrazu na rundę (mały obiekt na dużym, schowany za nim lub zakryty), po zmianie 0 (także 0 naturalnego 2.5D przy spawnie). Brak miejsca = obiekt czeka poza planszą (`waitingObjects`), zamiast stać na innym. Fragment ścieżki trafiający na inną ścieżkę idzie na drugi pas / wzdłuż pasa. `qa/objraster2.mjs` OR-2 (wszystko poza pozycją = baza, 0 kolizji) i OR-3c/d/e (rysowanie = baza przy wyłączonym kroku układu) dostosowane.

## GG-OBJECTS-RASTER-02 VISUAL-FIX-01 — podstawa pod bitmapami (cień kontaktowy + pierścień tieru); skala bez zmian (pilotaż lokalny; tylko wygląd)
- Pod każdą bitmapą Areny rysuje się odpowiednik `K.base()` wektora: miękki cień kontaktowy (jeden zbuforowany stamp 64 px) i, od T2, cienki pierścień w kolorze klasy z `TIERS` (`rgba(kolor, 0.42)`, T1 bez pierścienia jak wektor). Geometria per rodzaj (`OBJECT_RASTER_BASE`: środek x, najniższy punkt, pół-szerokość w jednostkach r) zmierzona z samej bitmapy. Bez `shadowBlur`, bez gradientu co klatkę, bez nowych dużych canvasów. Dodatkowa poświata klasy z wektora celowo pominięta (koszt wypełnienia na dużych rodzajach, pierścień już oznacza klasę). Ścieżka wektorowa i gfx 0 bez zmian (testy OR-3c/d/e, OR-5).
- Kontrola skali T4–T6 (`qa/objraster2-scale.mjs`, sylwetka po progu alfa > 200): bitmapy T4–T6 poza masztem (1,35 r) mają szerokość 1,85–2,0 r (wektor 1,2–2,0 r; pojazdy T5 1,6 r), więc pojazdy T5 i kopuła T6 są niższe niż wektorowe odpowiedniki (pojazdy ok. 0,9 r wysokości zamiast 1,8 r) z powodu proporcji zatwierdzonych grafik, nie błędu eksportu. Skala i położenie bitmap NIE zostały zmienione: powiększenie przekroczyłoby średnicę hitboxa (2 r) i dawną szerokość sylwetki albo wymagałoby nieproporcjonalnego rozciągnięcia. Wyniki w raporcie etapu.
- Test OR-7; `qa/objraster2-shots.mjs --tag= --scenes=`; `qa/objraster2-perf.mjs` ze sceną „max”.

## GG-OBJECTS-RASTER-02 — 21 zatwierdzonych bitmap obiektów T1–T6 w Arenie (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, hitboxy, kampania, menu bez zmian)
- Obiekty Areny (`WorldObject`: 21 rodzajów T1–T6 — fragment, kapsula; lawka, kiosk, skrzynia, latarnia, drzewo, znacznik; samochod, wezel, pylon; pawilon, billboard, magazyn, landmark; autobus, tramwaj, ciezarowka; wiezowiec, maszt, kopula) są rysowane zatwierdzonymi bitmapami WebP RGBA z paczki GG_OBJECTS_21_FINAL_SPRITES_V1 (SHA-256 paczki 84/84 zweryfikowane). Jakość: gfx 0 = dotychczasowe wektory, gfx 1 = 2 px na jednostkę świata (`objects-raster-2.js`), gfx 2 = 2 px, a 3 px (`objects-raster-3.js`) tylko przy gęstym ekranie (zoom × DPR ≥ 2,1; powrót do 2 px poniżej 1,8) — pomiar: 3 px przy mocno oddalonym kadrze (wir r=480, laptop) kosztowały ok. +10 ms/klatkę, 2 px dają parytet z bazą; przy zmianie rozmiaru poprzedni obraz rodzaju jest używany do czasu dekodu nowego (bez migania wektora). Płótno bitmapy = 2·ceil(1,5·r+6)·jakość px dla PRAWDZIWEGO r z `TIERS` (fragment 7, kapsula 10, T2 20, samochod 34, wezel/pylon 32, landmark 52, T4 54, T5 76, T6 100) — jak płótno sprite'a wektorowego, środek = środek obiektu.
- Paczka liczyła T1/T2 i wezel/pylon z domniemanych promieni (13/17/32/34); te 10 rodzajów (20 plików) przeliczono wyłącznie z natywnych PNG (`tools/build-object-raster.mjs`, ta sama obwiednia co w paczce: treść mieści się w 2,1 r × 2,48 r, środek na 0,4595 wysokości), bez przemalowania. Pozostałe 11 rodzajów (22 pliki) to bajty paczki bez zmian.
- `OBJECT_RASTER` (`game.js`): lazy decode — pierwsze żądanie rodzaju ładuje obraz, pierwsze żądanie jakości kolejkuje resztę po kilkadziesiąt ms; do czasu dekodu, przy błędzie, dla innego promienia albo rodzaju bez bitmapy (portal, Złoty Rdzeń) rysuje się wektor, identycznie jak w bazie. Bitmapa idzie prosto z `Image` (bez dodatkowego canvasu); trzymany jest tylko jeden zestaw jakości. Flagę `raster` przekazuje wyłącznie `WorldObject.draw` (2×) i połknięte ciało `WorldObject` — Kampania, menu i scena powitalna zostają na wektorach.
- `drawObjectLive()` bez zmian efektów; tylko położenie na bitmapie (raportowane): węzeł (0,1 r; −0,3 r), pylon (0,19 r; −0,66 r), maszt −1,2 r, billboard x −0,98…0,72 r / y −0,72…0,02 r. Iskra fragmentu i pierścień landmarku bez zmian.
- Testy: `node qa/objraster2.mjs --base=DIR [--pack=DIR]` (OR-1…OR-6), zrzuty `node qa/objraster2-shots.mjs [--root=DIR]`; listy modułów w `qa/release.mjs` i `qa/crazygames-basic1.mjs` rozszerzone o oba moduły.

## GG-RM-EXACT-4 — Rdzeń Miasta w Arenie: 4 tekstury RM-A, RM-B, RM-D, RM-F (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 4 kwartały `R` (Rdzeń Miasta, id dzielnicy `rdzen`) w Arenie pokazują tekstury RM wg jawnej mapy `RM_RDZEN_MAP` ((3,3)=A (4,3)=B (3,4)=D (4,4)=F, po jednej, bez losowania). Przypisanie jest PROPOSED (ocena właścicielki przed PR/merge). Pliki WebP bitowo z paczki GG-RM-EXACT-4-FROM-PR-V1 (SHA-256 z manifestu; bajty tożsame z wzorami PR Przemysłu), jako `rm-tex-512.js` / `rm-tex-768.js` (`data:image/webp;base64`, tylko 4 wybrane warianty w każdym; rezerwowe RM-C / RM-E nie są osadzone); gfx 0 → 512, gfx 1–2 → 768. Ten sam `makeLotTex()` (leniwy decode, wektorowy fallback, czyszczenie cache tylko własnej dzielnicy) i ten sam `TG_LOT_INSET` (9 % L/P, 11 % G/D). Na ziemi Rdzenia nie ma napisu dzielnicy (kod napisu pomija `rdzen`); mosiężne pierścienie Rdzenia rysują się jak dotąd nad kafelkami. Plac (12), Dachy (9), Port (12), Park (13), Galeria (14) i cała kampania bez zmian. QA: `qa/rmexact4.mjs`.

## GG-GALERIA-GLITCH-EXACT-6 — Galeria Glitch w Arenie: 6 tekstur GG-A..F (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 14 kwartałów `g` (Galeria Glitch, id dzielnicy `galeria`) w Arenie pokazuje tekstury GG-A..F wg jawnej mapy `GG_GALERIA_MAP` ((3,5)=C (4,5)=E (5,5)=F (2,6)=D (3,6)=A (4,6)=F (5,6)=B (6,6)=E (2,7)=B (3,7)=C (4,7)=E (5,7)=D (6,7)=A (7,7)=F; A2 B2 C2 D2 E3 F3, bez losowania, bez równych sąsiadów bokiem). Przypisanie jest PROPOSED (ocena właścicielki przed PR/merge); napis `GALERIA GLITCH` wypada na polu (4,6)=F (czytelny, ale o niskim kontraście na tej teksturze — do oceny). Pliki WebP bitowo z paczki GG-GALERIA-GLITCH-EXACT-6-V1 (SHA-256 z manifestu), jako `gg-tex-512.js` / `gg-tex-768.js` (`data:image/webp;base64`); gfx 0 → 512, gfx 1–2 → 768. Ten sam `makeLotTex()` (leniwy decode, wektorowy fallback, czyszczenie cache tylko własnej dzielnicy) co PM/TG/PS/PI; lot rysuje tylko powierzchnię wewnątrz ramki arkusza (`TG_LOT_INSET`, 9 % / 11 %). Źródło GG ma ok. 460×440 px (warianty 768 to skalowanie). Plac (12), Dachy (9), Port (12), Park (13), Rdzeń (4) i cała kampania bez zmian. QA: `qa/ggexact6.mjs`.

## GG-PI-EXACT-6 — Park Impulsów w Arenie: 6 tekstur PI-A..F (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 13 kwartałów `k` (Park Impulsów, id dzielnicy `park`) w Arenie pokazuje tekstury PI-A..F wg jawnej mapy `PI_PARK_MAP` ((3,0)=A (4,0)=B (5,0)=C (6,0)=D (7,0)=E (4,1)=F (5,1)=A (6,1)=B (7,1)=C (4,2)=D (5,2)=E (6,2)=F (5,3)=B; A2 B3 C2 D2 E2 F2, bez losowania, bez równych sąsiadów bokiem). Przypisanie jest PROPOSED (ocena właścicielki przed PR/merge). Pliki WebP bitowo z paczki GG-PI-EXACT-6-V1 (SHA-256 z manifestu), jako `pi-tex-512.js` / `pi-tex-768.js` (`data:image/webp;base64`); gfx 0 → 512, gfx 1–2 → 768. Ten sam `makeLotTex()` (leniwy decode, wektorowy fallback, czyszczenie cache tylko własnej dzielnicy) co PM/TG/PS; lot rysuje tylko powierzchnię wewnątrz ramki arkusza (`TG_LOT_INSET`, 9 % / 11 %). Źródło PI ma ok. 460×440 px (warianty 768 to skalowanie). Plac (12), Dachy (9), Port (12) oraz pozostałe 18 kwartałów i cała kampania bez zmian. QA: `qa/piexact6.mjs`.

## GG-PS-EXACT-6 — Port Syntez w Arenie: 6 tekstur PS-A..F (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 12 kwartałów `o` (Port Syntez, id dzielnicy `port`) w Arenie pokazuje tekstury PS-A..F wg jawnej mapy `PS_PORT_MAP` ((0,3)=A (1,3)=F (0,4)=B (1,4)=D (2,4)=F (0,5)=E (1,5)=C (2,5)=A (0,6)=D (1,6)=E (0,7)=C (1,7)=B; każda 2×, bez losowania). Pliki WebP bitowo z paczki GG-PS-EXACT-6-V2 (SHA-256 z manifestu), jako `ps-tex-512.js` / `ps-tex-768.js` (`data:image/webp;base64`); gfx 0 → 512, gfx 1–2 → 768. Ten sam `makeLotTex()` (leniwy decode, wektorowy fallback, czyszczenie cache tylko własnej dzielnicy) co PM/TG; lot rysuje tylko powierzchnię wewnątrz ramki arkusza (`TG_LOT_INSET`, 9 % / 11 %). Źródło PS ma ok. 460×440 px (warianty 768 to skalowanie). Plac (12) i Dachy (9) oraz pozostałe 31 kwartałów i cała kampania bez zmian. QA: `qa/psexact6.mjs`.

## GG-TG-EXACT-6 — Dachy Prądu w Arenie: 6 tekstur Tech Grid TG-A..F (pilotaż lokalny; tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 9 kwartałów `d` (Dachy Prądu) w Arenie pokazuje tekstury TG-A..F wg jawnej mapy `TG_DACHY_MAP` ((7,2)=C (6,3)=A (7,3)=E (5,4)=F (6,4)=B (7,4)=D (6,5)=E (7,5)=A (7,6)=B). Przypisanie sektora `d` jest PROPOSED (ocena właścicielki przed PR/merge). Pliki WebP bitowo z paczki GG-TG-EXACT-6-V2 (RGBA, SHA-256 z `manifest.json`), moduły `tg-tex-512.js` / `tg-tex-768.js`. Wspólna fabryka `makeLotTex()` (PM bez zmian): ten sam lazy decode, wektorowy fallback i unieważnianie cache tylko chunków własnego sektora. Plac Neonów (12 pól, PM-A..F), kampania, drogi, obiekty bez zmian. GG-TG-INTEGRATION-FIX-01: arkusze TG mają własną metalową ramę (~8-10 % boku) i cień, przez co w polu wyglądały jak wklejona karta; teraz `drawImage` pokazuje tylko powierzchnię wewnątrz ramy (`TG_LOT_INSET` = 9 % boki / 11 % góra-dół źródła, tak samo dla 512 i 768; bajty WebP bez zmian, PM bez zmian). QA: `qa/tgexact6.mjs --base=DIR` (+ oczekiwane listy modułów w `qa/release.mjs`, `qa/crazygames-basic1.mjs`).

## GG-PM-RASTER-02 — Plac Neonów w Arenie: 6 tekstur PM-A..F (tylko wygląd; zapis nadal v13; RNG, mechanika, kampania bez zmian)
- 12 kwartałów `plac` w Arenie pokazuje sześć tekstur zamiast trzech wg jawnej mapy graficznej `PM_PLAC_MAP` (każda dokładnie 2×, brak równych sąsiadów bokiem, PM-C pod napisem w (1,1)); to nie jest losowanie. `lotRng.next()` i wektorowy fallback bez zmian. PM-A/B/C bitowo jak w -01, D/E/F dopisane do `pm-tex-512.js` / `pm-tex-768.js`. QA: `qa/pmraster1.mjs` (PM-7), kadry `qa/pmraster2-shots.mjs`.

## GG-PM-RASTER-01 — Plac Neonów w Arenie: tekstury PM-A/B/C (pilotaż graficzny; zapis nadal v13; mechanika, hitboxy, balans, kampania bez zmian)
- **Tylko Arena i strefa `plac` (12 z 64 kwartałów):** wnętrze lotu (`lx, ly, ls`) maluje rastrowa tekstura PM-A/B/C zamiast
  wektorowej kompozycji; wariant z tego samego rzutu `cityHash(i, j, 2)` co dotąd. Drogi, krawężniki, chodniki, lampy, napis
  dzielnicy i pozostałe 52 kwartały bez zmian; Kampania (`theme` ≠ null) maluje jak dotąd.
- **Ładowanie:** `PM_LOT_TEX` — 768 px WebP (gfx 1–2) / 512 px (gfx 0), dekodowane raz; do czasu załadowania lub przy błędzie
  działa wektorowy fallback; po załadowaniu odrzucane są tylko zbuforowane chunki `plac` Areny.
- **Paczka:** tekstury jako moduły `pm-tex-768.js` / `pm-tex-512.js` z `data:` URL (release przyjmuje tylko graf JS/CSS); QA: `qa/pmraster1.mjs`.

## UX-FIX-C — Warsztat: podglądy kategorii, prawdziwe smugi, efekty kształtem, dekoracje finiszu (zapis nadal v13; zależne od UX-FIX-B; ceny, nagrody, ID i posiadanie bez zmian)
- **Smuga:** prawdziwy ślad za wirem w ruchu (≤ 14 punktów, wygasa po zatrzymaniu, reset przy odrodzeniu / skoku); 6 wariantów
  kształtem; dawny pierścień usunięty.
- **Efekt pochłaniania:** kształty (piksele, płatki, szczelina, trójkąty pryzmatu); mały kęs lekki (6 cząstek, od brzegu wiru),
  większy z krótkim wybuchem; hitboxy, czas jedzenia, punkty, hit-stop bez zmian.
- **Finisz:** dekoracja banera (fala, szczyty, burza, pryzmat), ten sam moment i 1,6 s; Pryzmat `#ff00ea` → `#FF54AD` (paleta).
- **Warsztat:** karta podglądu według zakładki (Smuga w ruchu, Efekt w pętli kęsów, Finisz z banerem), opisy PL/EN, ikony
  kształtów w siatce; ograniczenie ruchu i jakość 0 obsłużone. Po odbiorze GPT: zmiana efektu od razu odświeża jego podgląd
  (wcześniej cząstki poprzedniego efektu zostawały do następnego kęsa).
- QA: `qa/uxfix-c.mjs` (T, E, F, W w `run-all`; `--strips` / `--cost` z `--root` = porównanie z bazą); `qa/ux3.mjs` V1 porównuje
  warstwy wiru bez wstawionej linii smugi.

## UX-FIX-B — karty Ewolucji: Skaner, Impuls ssący, Łowca, karty w HUD (zapis nadal v13; zależne od UX-FIX-A; Turbo combo, Magnes, Tarcza, Długie combo i premia +40 bez zmian wartości)
- **Skaner:** cel = najcenniejszy obiekt, który gracz może teraz zjeść, w ograniczonym zasięgu (`600 + 6·r`); znacznik na ekranie,
  strzałka przy krawędzi poza nim; nowy wybór po zjedzeniu / utracie przydatności; brak celu = brak znacznika.
- **Impuls ssący** (dawniej Fala, ID bez zmian): przy awansie rozmiaru krótko przyciąga jadalne obiekty spod brzegu (≤ 70, 0,5 s);
  rywale, punkty, wzrost i reguły pochłaniania bez zmian.
- **Łowca:** cel tylko spośród rywali do zjedzenia teraz, bez czekających na odrodzenie; nowy cel po premii, ponowna próba co 1 s;
  +40 raz, napis „+40 ŁOWCA”.
- **HUD:** najwyżej dwie wybrane karty pod zegarem, podświetlone tylko przy działającym efekcie (Tarcza z licznikiem ochrony).
- QA: `qa/uxfix-b.mjs` (M, H w `run-all`; `--sim` = rundy SIM z rozrzutem, `--root` = inna gałąź).

## UX-FIX-A — poprawki po GG_UX_AUDIT_1, etap A (zapis nadal v13, klucz bez zmian, bez nowego pola; ekonomia, nagrody, balans kart, Arena i kampania bez zmian)
- **Dzielnice (zgł. 1):** kafelek „KAMPANIA · <dzielnica>” od 1. rundy i linia „Drugi tryb: misje z celami · otwarty”, dopóki
  gracz nie poznał kampanii; wstęp po 3. rundzie „DRUGI TRYB · OTWARTY”, zielona plakietka TRYB 2 (nie NOWE) na kafelku i
  zakładce; wynik Areny przy pustej linii „NASTĘPNA RUNDA” wskazuje Dzielnice do pierwszej wizyty. Próg 3 rund bez zmian.
- **Sterowanie (zgł. 2):** Mysz / Klawiatura rozłączne (Mysz: WASD / strzałki nie sterują; skróty UI działają); wybór
  „Sterowanie na Arenie” od razu w pauzie Areny i pierwszy w Ustawieniach Profilu, z podpowiedzią trybu; pauza misji mówi, że
  wybór dotyczy Areny. Telefon bez zmian.
- **Nagroda (zgł. 3):** ZAŁÓŻ zakłada pojedynczy przedmiot (właściwa zakładka, oznaczenie, przewinięcie, potwierdzenie);
  zestaw LVL 6 — POKAŻ W WARSZTACIE bez zakładania; karta bez wyglądu bez przycisku.
- **Ranking i zagrożenie (zgł. 6):** ostrzeżenie liczone od zasięgu zjedzenia rywala (`140 + 0,4·r` przed 0,75·r), jedno bicie
  serca na kilku rywali, bez dźwięku w ochronie; groźny rywal ma czerwoną nazwę ze znakiem i trójkąt w panelu PUNKTY; raz na sesję
  „Miejsce zależy od punktów, nie rozmiaru…”.
- **Karty (zgł. 4, tylko tekst):** Magnes „SŁABNIE, GDY ROŚNIESZ” + jednorazowe „MAGNES: wir zakrył pole”; Turbo combo i Tarcza
  opisane zgodnie z działaniem. Wartości bez zmian.
- QA: `qa/uxfix-a.mjs` (D, K, R, W; w `run-all`); `qa/arena-fix1.mjs` C4 i `qa/ftue1.mjs` (EN) zaktualizowane do decyzji.

## CITY-2 „Drugi brzeg” — Core City LVL 7–12 (zapis nadal v13, klucz bez zmian, bez nowego pola; przyrost, nagrody LVL 2–6, premia LVL 7+, Arena, kampania i ekonomia bez zmian)
- Drugi sektor Core City na tym samym `hub.coreLevel`: Centrum LVL 1–6 bez zmian (rysunek identyczny piksel w piksel z bazą
  `0e67e2f`), Drugi brzeg LVL 7–12 otwarty od LVL 6. `drawShoreScene()` rysuje panoramę z boku istniejącymi elementami
  (`drawCityBuilding()`, dźwig, ulica, niebo, dalsza panorama, reflektory, odsłona etapu) plus most, przyczółek, nabrzeże i pas
  rzeki; części wspólne wydzielone z `drawCityScene()` bez zmiany działania. Etapy 7–12 w `CITY_STAGES` (PL/EN).
- Miasto: przełącznik „Centrum / Drugi brzeg” nad kapsułą nagrody (widok tylko w sesji), szyna 1–6 / 7–12, teksty karty dla
  zablokowanego, rozwijanego i ukończonego sektora, „Następny etap · Drugi brzeg: LVL n „…” + 100 monet + 10 pryzmatów”;
  mapa nagród z LVL 7–12 i miniaturami; wynik rundy pokazuje najwyżej LVL 12.
- Nagrody: LVL 2–6 bez zmian; LVL 7+ nadal ta sama premia (+100 monet + 10 pryzmatów) — bez nowych kosmetyków, walut,
  płatnego odblokowania i przewagi w Arenie. Po LVL 12 premia jak dotąd, licznik w zapisie nie jest obcinany.
- QA: `qa/city2.mjs` (w `run-all`), zrzuty `qa/city2-shots.mjs` → `design/city2/`; `qa/deviceqa1.mjs` (tekst LVL 6 → LVL 12)
  i `qa/visual1.mjs` (mapa nagród 11 wierszy) zaktualizowane do nowego zakresu.

## MISSION-ENTER-1 — Enter na karcie misji = GRAJ (zapis nadal v13; ekonomia, nagrody, Arena, dotyk, Pointer Lock bez zmian)
- Po ARENA-FIX-1 Enter startował Arenę, ale nie misję z otwartej karty w Dzielnicach. Teraz rozszerzony istniejący handler
  Enter (`bindInput()`, bez drugiego globalnego) naciska GRAJ aktywnej karty misji (`missionStartButton()`) — ta sama ścieżka co
  kliknięcie (`launchMission()`: wybrane wzmocnienia naliczone raz, walidacja monet bez zmian). Fokus na przycisku GRAJ pod
  kartą (ten, który ją otworzył) nie blokuje startu. Dodatkowe okno nad kartą, pole tekstowe, inna kontrolka karty, zablokowana
  misja i rozgrywka nadal blokują Enter; ochrona startu pod innymi oknami (`startCovered()`) bez zmian. Na komputerze nakładka „Enter” przy GRAJ karty.
- Karta START („Zegar ruszy po dotknięciu”): Enter = START (`missionGoButton()`, istniejąca akcja, bez ponownego `launchMission()` i naliczania monet / wzmocnień). Naciśnięcie, które uruchomiło misję, ani jego powtórzenia nie ruszają zegara — trzeba puścić klawisz i nacisnąć ponownie; inne okno, reklama, pole tekstowe i inna kontrolka karty (własny Enter) blokują skrót. Nakładka „Enter” także przy START.
- Testy: `node qa/arena-fix1.mjs --only=M` (21 kontroli).

## ARENA-FIX-1 — Arena: Mysz / Klawiatura, Enter = GRAJ, bezpieczny respawn rywali (zapis nadal v13, klucz bez zmian; nowe pole `settings.deskControls` w `defaultSave()`; ekonomia, nagrody, progresja, Dzielnice, dotyk, grafika i audio bez zmian)
- **Sterowanie na komputerze:** „Sterowanie: Mysz / Klawiatura” (Profil → Ustawienia „Sterowanie na Arenie” i pauza Areny →
  STEROWANIE), tylko z myszą / gładzikiem. Mysz domyślna (brak / nieznana wartość → Mysz), działa jak dotąd (z Pointer Lock
  w paczce CrazyGames). Klawiatura: tylko WASD / strzałki, puszczenie klawisza zatrzymuje wir — **naprawiony dryf w stronę
  kursora po puszczeniu klawiszy** (przyczyna: `applyPlayerMovement()` po zwolnieniu klawiszy wracał do pościgu za ostatnią
  pozycją kursora `pointerScreen`). Zmiana trybu, pauza, wznowienie, start rundy i utrata fokusu zwalniają klawisze i punkt kursora.
- **Enter = GRAJ** na Mieście i na karcie powitalnej (jeden start, bez powtórzeń, nie pod arkuszem / w polu tekstowym / na innym
  widocznym przycisku — przycisk ukryty przy zmianie ekranu, który jeszcze trzyma fokus, nie blokuje startu); nakładka klawisza
  „Enter” przy GRAJ na komputerze. EN: „Controls” / „Arena controls”, „Mouse”, „Keyboard”.
- **Respawn rywala:** zjedzony rywal nie pojawia się w zasięgu gracza (≥ r·√2 + r_rywala + 160 j. świata od gracza), do 24
  losowań, bez miejsca — czeka poza planszą i próbuje co 0,5 s. Dotąd przy maks. wirze ok. 13 % respawnów (54/400) lądowało
  w zasięgu pochłonięcia.
- **QA:** `qa/arena-fix1.mjs` (w `run-all`); `qa/bridge.mjs` liczy nowe nasłuchy (1 keydown, 4 click).

## GG-UX-03 „Final gameplay UX & vortex visual corrections” — dwa tryby sterowania, minimapa po lewej, finisz bez zaciemnienia, lustrzane wiry (zapis nadal v13, klucz bez zmian; reguły, ekonomia, RNG, seedy, balans Overdrive, HUD poza minimapą, obiekty i VFX bez zmian)
- **Sterowanie:** dokładnie dwa tryby dotyku — **PRZECIĄGANIE** (domyślne, bez zmian) i **JOYSTICK** (opcja). Joystick jest
  dynamiczny: pojawia się tam, gdzie palec dotknie planszy (góra, środek, dół — koniec strefy dolnych 35 %,
  `CONFIG.input.zoneHeightFraction` usunięte), kierunek z wychylenia, bez skoku przy dotknięciu, natychmiastowe zatrzymanie.
  Naprawione: drugi palec przestawiał kotwicę pierwszego; pauza / wznowienie / obrót telefonu / start rundy zostawiały aktywny
  joystick. Panel HUD i minimapa nie uruchamiają joysticka. Etykiety PL/EN „Przeciąganie” / „Drag to move”, „Joystick”;
  podpowiedź „Dotknij planszy i przesuń kciuk…”. Zapisy: `legacy` → Przeciąganie, `thumbpad` → Joystick, brak / nieznane →
  Przeciąganie (gałąź migracji v2→v3 nietknięta).
- **Minimapa:** domyślnie w **lewym dolnym** rogu (Arena, Kampania, Wyzwanie dnia, wyzwania znajomych); Profil → Ustawienia →
  „Położenie minimapy” LEWA | PRAWA (`settings.minimapSide`, nowe pole w `defaultSave()`, zła wartość → `left`), zapisywane,
  także w kodzie kopii zapasowej. Plakietka dzielnicy przy zewnętrznej krawędzi mapy, podpowiedź i „TERAZ GRA” po drugiej stronie.
- **Wielki finisz:** bez czarnej warstwy `rgba(0,0,0,0.55)` i bez napisu „ZACIEMNIENIE” w ostatnich 12 s Areny; losowanie
  wariantu, moment, punkty, Burza portali (10 × 15) i wynik identyczne z bazą na sparowanych rundach z ziarnem. Ciemność misji
  Kampanii zostaje.
- **Wiry:** każda warstwa sprite'a odbita lustrzanie przy budowie pamięci podręcznej, obrót bez zmian (te same `look.spin`,
  kierunki i prędkości; dane wyglądów, `drawBody()` i `stampHoleLayer()` identyczne z bazą). Warsztat, rywale i połykane wiry
  używają tej samej ścieżki. Ta sama liczba i rozmiar sprite'ów (bez dodatkowej pamięci).
- **QA:** `qa/ux3.mjs` (w `run-all`), `qa/ui1.mjs` liczy plakietkę dzielnicy po stronie mapy. Dowody: `design/ux3/`
  (`tools/ux3-shots.mjs`, `tools/ux3-gallery.mjs`), raport `docs/GG_UX_03_REPORT.md`.

## GG-UI-02 „Premium Game Experience” — Miasto, Dzielnice, odprawa, Warsztat, wyniki i nagrody w rodzinie HUD (zapis nadal v13, klucz bez zmian; reguły, ceny, waluty, nagrody i moment ich przyznania, Core City, FTUE, reklamy, 12 dzielnic i 240 misji, RNG, seedy, sterowanie, HUD GG-UI-01, tła, obiekty, wiry i VFX bez zmian)
- **Zatwierdzona hybryda makiet A + B** (`design/ui2/`, etap 1): B — Miasto, Dzielnice na telefonie, odprawa, Warsztat, wynik misji,
  karty nagród; A — wynik Areny (z kaflami nagród z B), nagroda dzienna, arkusze, nawigacja (bez pływającego doku). Materiały
  `--u2-*` na `:root` (płyta z krawędzią cyjan → fiolet → róż, ciemne szkło z linią, złota krawędź nagród); tokeny HUD `--gh-*`
  wskazują teraz na nie. Bez `backdrop-filter`, bez nowych zależności.
- **Miasto:** panorama Core City jako tło ekranu (`drawCityScene()` bez zmian), herb LVL, kapsuła następnej nagrody z procentem i
  **szyną LVL 1–6** z `save.hub`, GRAJ z wirem gracza (założony wygląd, `Hole.draw()`), kafle trybów z pasem nagłówka, skrzynia w
  złotej krawędzi. Naprawione nakładanie podtytułu karty i plakietki „NOWY BUDYNEK” na 320×568.
- **Dzielnice:** liczniki „ODBUDOWANE DZIELNICE x/12” i „MISJE x/240”, kafle 01–12 ze znacznikiem stanu, **siatka 4×3** na wysokim
  telefonie, rząd całych kafli na niskim; poziomo i na desktopie siatka gry z numerami; lista misji jako trasa; znak **BOSS** na
  misji i na celu z landmarkiem (karta misji, odprawa, karta startu, wynik).
- **Cztery poprawki krytyczne:** (1) 320×568 — pełny tytuł „DZIELNICE”, wszystkie 12 dzielnic do przewinięcia, żaden kafel ucięty;
  (2) **GRAJ przypięty nad nawigacją** w każdym układzie, a cele, czas, nagroda i warunki gwiazdek przewijają się nad nim (także
  360×800, gdzie większa siatka spychała przycisk pod pasek, i ramki poziome, gdzie warunki gwiazdek były ukryte); (3) Warsztat —
  karty kolekcjonerskie 2 w rzędzie na 320 px, 3 od 360 px, więcej na szerokich; opis wyglądu zostaje przy podglądzie; (4)
  nawigacja A: zwykły pasek przy krawędzi, zakładki 44 px, listy kończą się nad nim.
- **Warsztat:** plakietka stanu przy podglądzie (WYPOSAŻONE / DO KUPIENIA / ZA MAŁO MONET · PRYZMATÓW / NAGRODA), kategorie jako
  przełącznik, znak **źródła** przedmiotu w rogu karty (zestaw startowy / monety / pryzmaty / nagroda). Rzadkości nie ma i nie
  została dodana. Dotknięcie karty nadal niczego nie przesuwa (WORKSHOP-BUY) — teraz także na szerokich ekranach.
- **Wyniki i nagrody:** wynik Areny — monety i XP jako dwa kafle, Core City jako szeroka karta (kolejność, pierwszy wynik bez ×2,
  „Menu główne”, reklamy, animacje bez zmian); wynik misji — gwiazdki na płycie; karta-trofeum ze wstążką dla nagród Core City,
  skrzyni i odblokowań; **kalendarz**: znacznik odebranego dnia w rogu kafla (leżał na kwocie).
- **Wejście ekranu:** warstwa menu nie startuje już od `opacity: 0` (`screen-in`, `v12-rise`) — to była przyczyna niestabilnego
  „layer not visible” na 2560×1440; `qa/responsive.mjs` czeka na rzeczywisty stan interfejsu i koniec animacji wejścia (`settled()`),
  nie na stały czas.
- **EN:** „DISTRICTS REBUILT”, „MISSIONS”, „BOSS”, „EQUIPPED”, „AVAILABLE TO BUY”, „NOT ENOUGH COINS / PRISMS”, „REWARD” w
  `I18N_EN`. Przy okazji: dwa drugorzędne przyciski wyniku mieszczą „CHALLENGE A FRIEND” na 320 px.
- **QA:** `node qa/ui2.mjs` (nowa suita), `node design/ui2/tools/ui2-shots.mjs --as=prod` + `ui2-gallery2.mjs`
  (`design/ui2/gallery-prod.html`: baza / makieta / produkcja), `ui2-bench.mjs --base=DIR`. Dostosowane testy: `qa/v21.mjs`
  (kolumny Warsztatu, pasek dzielnic na niskiej ramce), `qa/devices.mjs` (herb obok nagłówka; kolor ekranu względem stanu
  spoczynku), `qa/workshop-buy.mjs` i `qa/responsive.mjs` (czekanie na interfejs), `qa/cg-preview-qa5.mjs` (kafle telefonu bez
  plakietek TERAZ / NASTĘPNA), `qa/ui1.mjs` (zakres GG-UI-01 mierzony na jego własnych commitach). Raport: `docs/GG_UI_02_REPORT.md`.

## GG-UI-01 „Premium Game HUD” — nowy interfejs aktywnej rozgrywki (zapis nadal v13, klucz bez zmian; punktacja, ranking i jego sortowanie, czas rundy, progi T1–T6, pochłanianie, promienie, sterowanie, boty, RNG, seedy, cele misji, zakres danych mapki, ekonomia i reklamy bez zmian)
- **Hybryda B + A** (zatwierdzona po etapie 1, `design/ui1/stage1/`): panele główne w materiale Premium Neon (płyta z krawędzią
  cyjan → fiolet → róż, jedna poświata), panele drugiego planu w Premium Minimal (ciemne szkło, cienka linia). Bez `backdrop-filter`.
- **Czas · tier · wynik:** pauza 44×44 (ikona zamiast znaku tekstowego), kapsuła z dużym zegarem i wynikiem, plakietka tieru w jego
  kolorze i **drabinka T1–T6** (ukończone stopnie pełne, bieżący wypełnia się rzeczywistym postępem, T6 świeci cały); awans = krótki
  błysk; ostatnie 10 s — różowy, pulsujący zegar. Zapisy nadal przez `Game.hudSet()` — tylko gdy wartość się zmienia.
- **Ranking:** plakietka miejsca, wiersz gracza w cyjanowej ramce, lider z koroną, w tle wierszy paski = udział w wyniku lidera.
  Wyzwanie dnia nazywa się w osobnej linii nad nagłówkiem „PUNKTY”. Wiersze nie przechwytują dotyku (tylko nagłówek zwija listę).
- **Cel misji:** kod misji z odprawy, segmenty (do 8 kroków) lub pasek postępu, wyróżniony wiersz **bossa**, długie opisy zawijają się.
- **Combo, cel wyzwania znajomego, SZAŁ** (canvas): jedna kolumna pod zegarem, skalowana z interfejsem (na desktopie ×1,24 płytka
  combo nachodziła na górny pasek), nigdy jedno na drugim. „TERAZ GRA” przeniesione do lewego dolnego rogu.
- **Cztery poprawki z odbioru:** (1) „WYZWANIE DNIA” / „DAILY CHALLENGE” nie wypycha plakietki miejsca (320–402 px, 800×450,
  desktop, PL/EN); (2) baner na środku („AWANS NA 3. MIEJSCE” na 800×450) zajmuje wolny pas obok combo albo — gdy byłby za mały —
  zostaje, a widżety przygasają; podtytuł łamie się na dwie linie zamiast wychodzić poza ekran 320 px; (3) dymek **NELA** w misji
  stoi pod zegarem, obok celu — nie na wirze; pod wirem przygasa, nie skacze; (4) **mapka**: siatka ulic i kwartały w barwach
  dzielnic z bufora (malowane raz), hierarchia znaczników (gracz największy, większy rywal czerwony, ważne obiekty jako romby, boss
  z otworem), plakietka dzielnicy; w misji z ciemnością nadal tylko plansza i wiry.
- **Wąskie telefony:** układ sprawdzony od 320×568; poniżej 380 px kapsuła gubi ikony, poniżej 350 px ranking i cel są węższe.
- **QA:** `node qa/ui1.mjs` (20 testów), `node qa/ui1-shots.mjs` (osiem kadrów etapu 1 na bazie i kandydacie: świat, kamera, wynik,
  losowania i kadr bez HUD identyczne) + `node qa/ui1-gallery.mjs` (`design/ui1/gallery.html`). Raport: `docs/GG_UI_01_REPORT.md`.

## GG-VFX-01 „Premium Swallow Effects” — nowy wygląd samego pochłaniania (zapis nadal v13, klucz bez zmian; czas pochłaniania, progi, promienie, hitboxy, punktacja, wzrost, combo, walka wirów, sterowanie, `hitStop()`, RNG, seedy, balans i ekonomia bez zmian)
- **Jedna rodzina efektów w trzech wagach + rywal** (`swallowWeight()`): małe T1/T2 — szybko i lekko (obiekt wślizguje się po
  spirali, cienka smuga, jeden krótki pierścień; łańcuch małych kęsów odnawia jeden puls, nie mnoży ich); średnie T3/T4 — cała
  sylwetka jest wciągana i rozciągana ku środkowi, zostawia powidoki i odłamki, obręcz rozświetla się tam, gdzie obiekt ją
  przekracza, a po połknięciu wir odpowiada pierścieniem i akcentem skórki; duże T5/T6 i bossowie dzielnic — wir bierze wdech
  (rysowany promień na chwilę maleje), bryła unosi się na krawędzi i zapada, przyciąganie się zacieśnia, po połknięciu gardziel
  rozbłyska, z obręczy wychodzi podwójna fala, a wir jeszcze przez chwilę drga. **Rywal** wpada jako własny wir (jego wygląd i
  kolor), wyżymany i rozrywany na łuki; odpowiedzią jest podwójny pierścień z promieniami w kolorze rywala.
- **Sylwetka zostaje:** obiekt jest rysowany tym samym sprite'em co na planszy — część nad krawędzią i część w wirze w jednej
  pozie (`swallowLook()`), bez zastępowania go kulą światła. Grafiki T1–T6, tło A2.1 i skórki wirów bez zmian.
- **Akcent każdej skórki** (`GULP_ACCENTS`): Horyzont — ciemność wylewa się za krawędź i pierścień fotonowy się zaciska; Cyjan —
  segmentowe impulsy; Gorący Róż — falujący pierścień plazmy; Toksyczna Zieleń — bąble; Ultrafiolet — odrzucone ramiona;
  Neonowe Złoto — korona rozbłysków; Biała Plazma — wyładowania; Aurora — welony; Kryształ — sześciokąt i błyski; Pryzmat —
  widmo. **Efekt pochłaniania** z Warsztatu barwi teraz całą energię kęsa gracza (smugę, obręcz, pierścień), nie tylko cząsteczki.
- **Tylko obraz:** obiekt porusza się po tej samej ścieżce (`swallowPose()` bez zmian), pochłonięcie trwa tyle samo klatek
  (0,28 s / boss 0,8 s / rywal 0,45 s), a nowy kod nie losuje ani jednej liczby (różnorodność z ziarna obiektu) — te same
  cząsteczki, wstrząsy i `hitStop()` co wcześniej.
- **Wydajność:** poświata cząsteczek to stempel zamiast `shadowBlur` na każdą kropkę w każdej klatce; w nowych efektach nie ma
  `shadowBlur` ani filtrów; odpowiedzi wiru są na krótkiej liście (16, na jakości 0 — 8); kęsy rywali, tłum małych kęsów, daleki
  zoom i jakość 0 rysują mniej (sam upadek zostaje zawsze).
- **QA:** `node qa/vfx1.mjs` (39 testów), `node qa/vfx1-shots.mjs --root DIR` + `node qa/vfx1-publish.mjs` (PRZED/PO z gry:
  klatki każdej wagi, każda skórka, jakość 0, ekrany 390×844 / 800×450 / 1366×768, podgląd ruchu `design/vfx1/preview.html`).
  Raport: `docs/GG_VFX_01_REPORT.md`.

## GG-HOLE-01 „Premium Vortex” — nowy wygląd wszystkich wirów (zapis nadal v13, klucz bez zmian; mechanika pochłaniania, promienie, hitboxy, sterowanie, wzrost, punktacja, RNG, seedy, układ map, balans i ekonomia bez zmian)
- **10 skórek + style rywali narysowane od nowa** (`HOLE_LOOKS`): każdy wygląd ma własne wnętrze, serce, obręcz i koronę zamiast
  wspólnej spirali z inną obwódką — Horyzont (czarna dziura, pierścień fotonowy), Cyjan (obwody), Gorący Róż (plazma), Toksyczna
  Zieleń (maź i bąble), Ultrafiolet (galaktyka), Neonowe Złoto (słońce), Biała Plazma (burza), Aurora Finału (zorza), Kryształ
  (szlifowana przesłona), Pryzmat (widmo). Identyfikatory, własność, ceny, nagrody i `SKIN_STYLES` bez zmian.
- **Ruch:** warstwy obracają się z różną prędkością, materia i cienkie pierścienie zbiegają się do środka, obręcz błyska przy
  pochłonięciu; większy wir wciąga mocniej (płynnie od promienia, bez progów). Smuga, Efekt pochłaniania i Finisz bez zmian.
- **Wydajność:** warstwy są rysowane raz (`holeSprite()`, poświata wypalona w sprite) i stemplowane z obrotem — żadna klatka nie
  płaci za `shadowBlur` obręczy; Pryzmat nie jest już malowany na żywo. Jakość 0 pomija opad materii i pierścienie.
- **QA:** `node qa/hole1-shots.mjs --root DIR` (PRZED/PO z gry: katalog, rozmiary, 8 klatek ruchu, Arena początek/środek/koniec,
  misja, Wyzwanie dnia, Warsztat; 390×844, 800×450, 1366×768; jakość 0; identyczny układ i losowania; koszt klatki obok bazy).

## GG-OBJECTS-04 „Premium Vector Objects” — nowe grafiki obiektów T5 i T6 oraz ich landmarków (zapis nadal v13, klucz bez zmian; mechanika, progi T1–T6, promienie, hitboxy, punktacja, RNG, seedy, układ map, balans i ekonomia bez zmian)
- **16 wyglądów T5/T6 narysowanych od nowa w systemie z GG-OBJECTS-02/-03** (`VA_ART`, `vaKit()` — ta sama kamera, światło, kontur,
  podłoże): T5 (srebro) autobus, tramwaj, ciężarówka, landmarki dźwig, galeria, iglica, Stacja Centralna, Brama Bazaru; T6 (zieleń)
  wieżowiec, maszt, kopuła, landmarki Rdzeń Miasta, Fabryka Pikseli, Latarnia Hologramów, Drzewo Światła, Serwer Główny (i iglica w T6).
  Reguły: `docs/GG_OBJECTS_02_ART_RULES.md` §9. Biblioteka T1–T6 jest w jednym stylu; poza nią został tylko złoty bajt.
- **Materiały:** kolor klasy położony na chłodnej stali (`vaHull()`): T5 srebro + lodowy błękit świateł, T6 zieleń + turkus, róż
  i fiolet tylko jako pojedyncze detale. Pojazdy T5 stoją przodem do widza, jak samochód T3.
- **Ikony celów:** autobus, tramwaj, ciężarówka, wieżowiec, maszt, kopuła i klasy „ciężkie pojazdy” / „wieże” to te same grafiki
  (`vaIconSvg()`); cel nazywający bossa pokazuje jego własny landmark (13 bossów, także kino i fontanna) w kolorze tieru — dotąd
  wszystkie miały wspólną budowlę z kolumnami. Brama iglicy (T5) i iglica (T6) dzielą wygląd `lm_iglica` w kolorach swoich tierów.
- **Cache:** sprite’y T5/T6 przy 2× (`VA_BIG`), mniejsze niż dotąd: 7,85 → 5,59 Mpx na komplet 17 sprite’ów.
- Bez zmian: wszystkie wyglądy T1–T4 (źródło, piksele i ikony identyczne z bazą), złoty bajt, nakładki „na żywo” (mrugające światło
  masztu, obracający się pierścień bossa), tabliczki z nazwami bossów, podłoże A2.1, Horyzont, kamera, sterowanie, boty, zapis, integracje.
- **QA:** `node qa/objects4.mjs` (15 kontroli), `node qa/objects4-shots.mjs --root DIR` (PRZED/PO z gry: arkusze A–D, Arena późna
  i oddalona, Wyzwanie dnia, wyzwanie znajomego, misje T5/T6 obu rozdziałów; 390×844, 800×450, 1366×768; jakość 0).
  `qa/objects2.mjs`, `qa/objects3.mjs` nie traktują już T5/T6 jako zamrożonych; `qa/content.mjs` rozróżnia bossów po identyfikatorze.
  Raport: `docs/GG_OBJECTS_04_REPORT.md`, obrazy: `design/objects4/`.

## GG-OBJECTS-03 „Premium Vector Objects” — nowe grafiki obiektów T3 i T4 (zapis nadal v13, klucz bez zmian; mechanika, progi T1–T6, promienie, hitboxy, punktacja, RNG, seedy, układ map, balans i ekonomia bez zmian)
- **13 wyglądów T3/T4 narysowanych od nowa w systemie z GG-OBJECTS-02** (`VA_ART`, `vaKit()` — ta sama kamera, światło, kontur i podłoże):
  T3 (złoto) samochód + wariant konwoju, węzeł energii, pylon, zasilacz, lustro, mostek; T4 (fiolet) pawilon, billboard, magazyn,
  pomnik Areny (`landmark`), kino, fontanna, portal finiszu Areny. Reguły: `docs/GG_OBJECTS_02_ART_RULES.md` §8.
- **Paleta tierów:** kolor klasy niesie bryłę (złoto T3, fiolet T4); cyjan = szyby, woda, ekrany i światła, róż = małe akcenty,
  grafit-granat = cokoły, stopy, opony. Samochód stoi przodem do widza (maska, szyba, boczne okna, koła, reflektory) — jedna orientacja.
- **Ikony celów = ta sama geometria:** pojazd, węzeł, pylon, zasilacz, lustro, mostek, pawilon, billboard, magazyn i ikona klasy
  „budowle” powstają z funkcji rysującej (`vaIconSvg()`). Ikona celu-landmarku (budowla z kolumnami) pozostaje wspólna dla wszystkich
  landmarków.
- **Stany i efekty:** przygaszenie zużytego węzła / lustra (0,35), niezasilonego mostka (0,55) i zablokowanego landmarku (0,45 + kłódka)
  bez zmian; nakładki „na żywo” przeniesione na nowe kształty (łuki wokół rdzenia węzła, puls kuli pylonu, linia skanu billboardu,
  wir w otworze portalu). Napis na kinie nadal przechodzi przez warstwę językową (KINO / CINEMA).
- **Cache:** sprite’y T3/T4 zostają przy 2×, są mniejsze niż dotąd (własne podłoże zamiast ogólnej poświaty): 1,63 → 1,06 Mpx na komplet.
- Bez zmian: wszystkie 15 wyglądów T1/T2 (źródło, piksele i ikony identyczne z bazą), T5, T6, landmarki T5/T6, złoty bajt, portal-pomocnik
  Kampanii, podłoże A2.1, Horyzont, efekty pochłaniania, kamera, sterowanie, boty, zapis, integracje.
- **QA:** `node qa/objects3.mjs` (19 kontroli), `node qa/objects3-shots.mjs --root DIR` (PRZED/PO z gry: arkusze A–D, Arena z oddaleniem,
  Kampania w 5 dzielnicach, Wyzwanie dnia; 390×844, 800×450, 1366×768). Raport: `docs/GG_OBJECTS_03_REPORT.md`, obrazy: `design/objects3/`.

## GG-OBJECTS-02 „Premium Vector Objects” — nowe grafiki obiektów T1 i T2 (zapis nadal v13, klucz bez zmian; mechanika, progi T1–T6, promienie, punktacja, RNG, seedy, układ map, balans i ekonomia bez zmian)
- **15 wyglądów T1/T2 narysowanych od nowa** w jednym systemie (`VA_ART`, `vaKit()`): fragment, kapsuła (T1); latarnia, drzewo, ławka,
  kiosk, skrzynia, moduł dachowy, znacznik, kryształ, paleta, witryna, klucz sektora, emiter, znacznik ogrodu (T2). Kierunek zatwierdzony
  przez właścicielkę: hybryda top-down + pełna sylwetka. Reguły: `docs/GG_OBJECTS_02_ART_RULES.md`.
- **Jedna kamera i jedno światło:** przód obiektu ku dołowi ekranu, głębia zawsze w górę i w prawo (widać górę, przód i prawą ścianę),
  światło z lewej góry jak na podłożu A2.1; kolor klasy (cyjan T1, róż T2) dominuje, cień schodzi w fiolet, akcentem jest przeciwny neon,
  ciemny grafit-granat na podstawach i ekranach, kontur, cień kontaktowy i pierścień podstawki.
- **Stała orientacja:** fragment nie kołysze się już o ±20° (jedyny obiekt, który się obracał); unoszenie i „oddech” bez zmian.
- **Ikony celów = ta sama geometria:** ikony 15 wyglądów oraz ikony klas fragment / kapsuła / element uliczny / znacznik powstają z tej
  samej funkcji rysującej, odtworzonej jako ścieżki SVG (`vaIconSvg()`); logika celów i misji bez zmian.
- **Ostrość i cache:** sprite’y T1/T2 malowane w 2× / 3× / 4× zależnie od gęstości pikseli płótna (telefon 3×), T3–T6 zostają przy 2×;
  nadal jedno `drawImage` na obiekt, poświaty liczone tylko przy malowaniu sprite’a.
- Złoty Rdzeń (rysowany grafiką fragmentu w złocie) i podglądy fragmentu w menu dostają tę samą nową sylwetkę.
- Bez zmian: obiekty T3–T6, landmarki, portal, złoty bajt (źródło ich grafik identyczne z bazą), podłoże A2.1, Horyzont, efekty
  pochłaniania, HUD poza ikonami celów, kamera, sterowanie, boty, zapis.
- **QA:** `node qa/objects2.mjs` (15 kontroli), `node qa/objects2-shots.mjs --root DIR` (PRZED/PO z gry: arkusze, Arena, Kampania,
  Wyzwanie dnia; telefon 390×844, CrazyGames 800×450, desktop 1366×768). Raport: `docs/GG_OBJECTS_02_REPORT.md`, obrazy: `design/objects2/`.

## GG-VISUAL-02 „Premium Vector City” (A2.1) — nowe podłoże miasta (zapis nadal v13, klucz bez zmian; mechanika, RNG, seedy, układ map, balans i ekonomia bez zmian)
- **Podłoże Areny, Wyzwania dnia, wyzwań znajomych i Kampanii** (jeden renderer: `paintCityChunk()` → `CITY_ART`) składa się z materiałów
  z głębią, widzianych z góry: ciemna jezdnia z płytami skrzyżowań i mosiężnym pierścieniem, jasny kamienny krawężnik na cokole
  (ściana i cień od południa i wschodu), działka stopień niżej, jedno światło z lewej góry, mosiężna intarsja jako wspólny detal.
- **36 własnych kompozycji działek** — po 3 dla każdej z 12 dzielnic (dzielnice Rozdziału II nie są już przemalowanymi 1–6). Wybiera je
  `cityHash(i, j, 2)` jak dotąd, nigdy RNG rundy.
- **Czytelność (A2.1):** nieprzezroczyste materiały działek przyciemnione zależnie od jasności (15–34 %), płyty chodnika ok. 20 % —
  kontrast kryształu do podłoża pod obiektem: Arena, mediana 13,3 → 10,1 (przy samym A2: 9,4), na działkach 13,1 → 9,3; najniższy 4,7 : 1.
- **Jakość i cache:** wpis bloku pamięta `rich`; zmiana poziomu jakości (monitorFrame, ustawienia) przemalowuje bloki w kadrze leniwie, w tym
  samym budżecie co zmiana zoomu. Poziom 0: bez faktur, wzoru płyt chodnika, ziarna jezdni i połowy latarni.
- Bez zmian: obiekty, kryształy, kapsuły, Horyzont i efekty pochłaniania, cienie, HUD, minimapa i podgląd Wyzwania dnia (kolorowe kwadraty), ekrany menu.
- **QA:** `node qa/visual2.mjs` (19 kontroli: każdy blok piksel w piksel jak zatwierdzony prototyp `design/visual2/gg-visual2-a2.js`,
  36 różnych kompozycji, RNG/układ/zapis nietknięte, jakość i zoom, cztery tryby), `node qa/visual2-compare.mjs --root DIR` (PRZED/PO).
  Prototyp i raporty rund: `docs/GG_VISUAL_01_REPORT.md`, `_R2_`, `_R3_`; raport wdrożenia: `docs/GG_VISUAL_02_REPORT.md`.

## CG-PREVIEW-QA-1 R5 (R5-01, R5-03, R5-04) (zapis nadal v13, klucz bez zmian; ekonomia, balans i RNG bez zmian)
- **Etykieta na kafelku dzielnicy (R5-01):** NASTĘPNA/TERAZ stoi w wierszu stanu pod nazwą, więc dwuwierszowa nazwa nie wchodzi na etykietę (PC, CrazyGames, telefon, PL/EN). Logika dzielnic bez zmian.
- **Magnes w Arenie jest widoczny (R5-03):** fala przy wyborze, pierścień zasięgu i kreski przy przyciąganych obiektach. Siła i zasięg bez zmian; powyżej promienia 160 pole jest w środku dziury (decyzja właścicielki).
- **Daily Reward i zmiana języka w paczce (R5-04):** zmiana języka przekazuje świeży zapis przez własne przeładowanie, bo portal oddaje ostatni zapis, który dotarł na konto. Nagroda nie wraca, postęp sprzed chwili nie ginie. GitHub Pages bez zmian.
- **Przycięcia Areny (R5-02):** zdiagnozowane, bez zmiany kodu: zatrzymania są w prezentacji klatki w procesie GPU; przyczyna w kodzie gry niepotwierdzona (`docs/CG_PREVIEW_QA1_REPORT.md`).

## CG-PREVIEW-QA-1 R4 (R4-01, R4-02, R4-03) (zapis nadal v13, klucz bez zmian; ekonomia, balans i RNG bez zmian; FTUE: R4-02 decyzją właścicielki)
- **Ekran startowy bez paska przewijania na PC (R4-01):** w układzie poziomym skala UI zostawia 620 px logicznych
  wysokości, a sztywna scena demo 470 px + GRAJ + notka potrzebowały ~631 — kolumna przewijała się o ~11 px (Full HD
  w oknie, 1366×768, 1536×864, 1280×720, pełny ekran przy 125–175%, zrzut z Preview 1867×1006). Scena może się teraz
  skurczyć (do 240 px), gdy brakuje miejsca; gdzie jest miejsce — 470 px jak dotąd. Bez `overflow: hidden`.
- **Karty Ewolucji w 1. rundzie Areny (R4-02, decyzja właścicielki):** FTUE-3 zostawiało pierwszą rundę bez kart;
  teraz dwa wybory — pierwszy przy 25–30 s gry („NOWOŚĆ · EWOLUCJA”), drugi przy 60–65 s; każdy czeka na swój rozmiar
  (46 / 66) i przychodzi przy kęsie, najpóźniej na końcu okna. Wybór zatrzymuje rundę — 2:00 gry w całości. Rundy 2+,
  Wyzwanie dnia i wyzwanie znajomego bez zmian. Wyższy wynik 1. rundy to skutek mocy (wzory nagród bez zmian).
- **Okno dziennej nagrody (R4-03):** po ODBIERZ zamiast wyłączonego niebieskiego „+60 MONET!” — potwierdzenie
  „✓ Odebrano +60 monet” (nie przycisk) i przycisk DALEJ; „Nie, dziękuję” tylko obok „×2 ZA REKLAMĘ”. Tytuł
  „Day 1 of 7” po angielsku (było „Day 1 z 7”). Nagrody, seria i zapis bez zmian.
- `qa/cg-preview-qa4.mjs` (R4; 33 ramki EN/PL, paczka i web, przewijanie innych ekranów, karty w 1. rundzie, okno dziennej nagrody);
  `qa/ftue3.mjs` dostosowany do R4-02.

## CG-PREVIEW-QA-1 R3 (R3-01–04, 06–08) (zapis nadal v13, klucz bez zmian, bez nowych pól; jedyna zmiana ekonomii: R3-07)
- **Wyzwanie dnia ładuje Core City raz dziennie (R3-07, decyzja właścicielki):** +20% za pierwsze ukończenie dnia i
  +10% za pierwszy nowy rekord dnia (×1,6 na LVL 1–2); kolejne podejścia poprawiają rekord bez kolejnych procentów.
  Znaczniki to istniejące daty w zapisie, więc zapis sprzed zmiany nie dostaje dzisiejszej nagrody drugi raz.
- **Wartości Core City wszędzie takie, jakie wpadną (R3-06):** okno nagród, GRAJ, karta Miasta, panel Wyzwania i wynik
  rundy podają liczby z premią już wliczoną, nazywają „Premię startową +60%” na LVL 1–2 i wartości od LVL 3;
  panel Wyzwania pokazuje „Odebrane dziś”. Mnożnik ×1,6 i jego warunki bez zmian.
- **Ekran wyników (R3-02):** „Main menu / Back to City” wyśrodkowane pod PLAY AGAIN w każdym układzie (w paczce było
  przy lewej krawędzi), karty pod rankingiem tej samej szerokości i kształtu co przyciski.
- **Paczka CrazyGames:** bez „Wibracje” w Ustawieniach (R3-01) i bez panelu KOPIA ZAPASOWA (R3-03); GitHub Pages bez zmian.
- **Profil (R3-08):** zamiast „ID gościa: guest_…” — „Grasz jako: Gość” (albo nazwa), statystyki jako cztery kafelki.
- **Zdarzenia SDK (R3-04):** `gameplayStart` w misji dopiero po START na karcie startowej; oferta przedłużenia misji
  to przerwa (`gameplayStop`), przedłużenie — `gameplayStart`; wznowienie do karty / oferty nie wysyła startu.
- `qa/cg-preview-qa3.mjs` (R3; `--legacy-root` sprawdza prawdziwy zapis poprzedniej paczki).

## CG-PREVIEW-QA-1 „Zgłoszenia z CrazyGames Preview” (R1: 8, R2: 3) (zapis nadal v13, klucz bez zmian; ekonomia, balans i FTUE bez zmian)
- **Zdarzenia SDK w paczce (CG-QA-07):** paczka nie wysyłała `gameplayStart/Stop` (reklamowy dostawca był „none”),
  a CrazyGames mierzy rozmiar i czas ładowania do pierwszego `gameplayStart`. Teraz idą przez SDK ładowane dla zapisu:
  start / wznowienie rundy lub misji — start; pauza, koniec, wyjście — stop; bez duplikatów. `loadingStart/Stop` — nie.
- **PL → EN w paczce (CG-QA-05):** wybór języka przechodzi przez przeładowanie w adresie (`#lang=…`), bo Data Module
  zapisuje z opóźnieniem; nazwy języków w języku interfejsu: „Polski | Angielski” / „Polish | English” (CG-QA-03).
- **Bez „Resetuj profil” w paczce (CG-QA-04, decyzja właścicielki);** tekst prywatności mówi, jak usunąć dane.
  GitHub Pages bez zmian.
- **„Menu główne” zamiast „Wróć do Miasta”** na wyniku Areny, dopóki gracz nie zna Miasta (CG-QA-01).
- **Misja dnia na wyniku jako złota karta** zamiast surowej linii (CG-QA-02; nagroda bez zmian, raz dziennie).
- **Haptyka tylko tam, gdzie wibracja może zadziałać** (CG-QA-06, R2-03): telefon z `navigator.vibrate`, poza ramką
  innej domeny (Chrome blokuje tam `vibrate()`), więc nigdy w paczce CrazyGames; gdzie wiersza nie ma, gra nie wibruje.
- **R2-01:** bez „ZMIEŃ WYGLĄD” w arkuszu pauzy (decyzja właścicielki; wygląd zmienia się w Warsztacie).
- **R2-02:** „Tryb sterowania” (pad kciuka) tylko na urządzeniach z dotykiem; „Czułość” bez zmian.
- **Okno „Nagrody Core City”** liczy zakresy tą samą funkcją co GRAJ (+16–27% na LVL 1–2) i mówi, że Wyzwanie dnia daje
  +20% za każde ukończenie (wcześniej „za pierwsze dziś”, niezgodnie z grą) (CG-QA-08). Wzór i liczby bez zmian.
- `qa/cg-preview-qa1.mjs` (64 kontrole R1 + R2; mock SDK zapisuje wywołania `SDK.game` i ma model opóźnionego zapisu konta).

## CG-DATA-2 R1 „Bezpieczny reset profilu w paczce CrazyGames” (zapis nadal v13, klucz bez zmian; GitHub Pages bez zmian)
- **Decyzja właścicielki:** „Resetuj profil” w paczce usuwa z Data Module zapis `vectorHoleSave_v1` i jego kopie
  `.bak`/`.rescue` (każdy klucz osobno, bez `clear()`). Gdy zapis jest zablokowany (inna karta, zalogowanie, brak
  połączenia z zapisem CrazyGames, zapis nieczytelny), nic nie jest usuwane: „Profil nie został zresetowany”. Gdy SDK
  odmówi usunięcia: „Nie udało się zresetować profilu”, bez przeładowania i bez komunikatu o sukcesie.
- Tekst prywatności (gra i szkic polityki) opisuje to dokładnie. GitHub Pages: reset jak dotąd (kopie zostają, PX01).
- `qa/cg-data1.mjs`: reset gościa i konta, ponowne uruchomienie, blokady, częściowe błędy, prawdziwe SDK, wersja web.

## CG-DATA-2 „Audyt Data Module przed CrazyGames Preview” (zapis nadal v13, klucz bez zmian; rozgrywka, ekonomia, FTUE bez zmian; na GitHub Pages bez widocznej zmiany)
- **Logowanie bez przeładowania nie miesza kont:** SDK 3.8.0 umie przełączyć dane na konto w działającej
  stronie. Od zalogowania paczka nie czyta ani nie pisze zapisu żadną drogą (wcześniej kod kopii zapasowej,
  „napraw zapis” i reset profilu mogły zapisać lub skasować dane konta), a komunikat „Zalogowano na konto
  CrazyGames” ma tylko ODŚWIEŻ i nie da się go zamknąć (wcześniej ROZUMIEM pozwalało grać dalej bez zapisu,
  bez kolejnego ostrzeżenia). W trakcie rundy komunikat czeka do jej końca.
- **Ekran ładowania paczki** zamiast pustej strony, gdy gra czeka na SDK: statyczny, po angielsku (GLITCH GULP,
  wirujący wir, po 3 s „Connecting to CrazyGames saving…”), bez paska postępu; znika, gdy gra startuje.
- `qa/cg-data1.mjs`: logowanie w trakcie rundy, blokada po logowaniu, dwie karty zalogowanego gracza, ekran
  ładowania i czas startu (mock, prawdziwe SDK w trybie lokalnym).

## CG-DATA-1 „Zapis paczki CrazyGames przez Data Module” (zapis nadal v13, klucz bez zmian; GitHub Pages, rozgrywka, ekonomia i FTUE bez zmian)
- **Paczka CrazyGames zapisuje postęp przez Data Module CrazyGames SDK v3**: gość w przeglądarce,
  zalogowany gracz na koncie CrazyGames (synchronizacja urządzeń). Bez logowania w grze, bez backendu.
  Oficjalny skrypt SDK w `<head>` paczki; z SDK używany jest tylko zapis (reklam nadal nie ma).
- **Ten sam strażnik zapisu (PX01)** działa na Data Module: zapis nowszej wersji, uszkodzony, druga
  karta, `.bak`/`.rescue`, migracje. Paczka nie dotyka już własnego klucza w `localStorage`.
- **Konta się nie mieszają:** po zalogowaniu strona nic więcej nie zapisuje, dopóki CrazyGames jej nie
  przeładuje (postęp gościa nie nadpisze konta, które ma swój postęp).
- **SDK, które nie działa, nie jest „brakiem zapisu”:** gra czeka na SDK (maks. 20 s), a gdy się nie uda,
  gra z pamięci, nic nie zapisuje ani nie usuwa i mówi „Nie udało się połączyć z zapisem CrazyGames…”.
- Prywatność w paczce opisuje zapis przez CrazyGames. Nowy zestaw `qa/cg-data1.mjs` (mock SDK + opcjonalnie prawdziwe SDK w trybie lokalnym).

## CRAZYGAMES-EN-DEFAULT „Paczka CrazyGames zaczyna po angielsku” (zapis nadal v13; GitHub Pages, rozgrywka i ekonomia bez zmian)
- **W paczce CrazyGames język „auto” to zawsze angielski**, także w polskiej przeglądarce i systemie.
  Polski wraca tylko z wyboru Profil → Polski, zapamiętanego w zapisie; zapis nie jest przepisywany.
- Strona paczki ma `<html lang="en">` i angielski komunikat `<noscript>`. GitHub Pages dalej idzie za przeglądarką.

## CRAZYGAMES-PREFLIGHT-2 „Pełny angielski dla nowego gracza” (zapis nadal v13; polskie teksty, ekonomia i panel TEST bez zmian)
- **28 brakujących tekstów po angielsku**, których nie wyłapywał `?i18n=log` (bez polskiego słowa
  z listy albo rysowane tylko na planszy): m.in. baner wzrostu w misji, „PODIUM · 2. MIEJSCE”,
  otwarta skrzynia, „RYWAL” w pokazie na pierwszym ekranie.
- **Brak informacji o języku = angielski** (wcześniej polski). Zapisany wybór i `pl-*` działają jak dotąd.
- **W paczce nic nie maluje się, zanim `game.js` wybierze język:** przy wolnym łączu gracz
  angielski widział przez kilka sekund martwe polskie menu. GitHub Pages bez zmian.
- **Separator dziesiętny i miejsce na wyniku** zależą od języka (×1.6, #2 po angielsku; ×1,6, 2. po polsku).

## CRAZYGAMES-BASIC-1 „GLITCH GULP i paczka na Basic Launch” (zapis nadal v13; ceny, nagrody, trudność i panel TEST bez zmian)
- **Nowa nazwa: GLITCH GULP**, bez podtytułu, w logo, tytule, metadanych, karcie wyniku i nazwach
  pobieranych plików. Adresy, repozytorium, klucz zapisu i kod kopii zapasowej zostają.
- **Nowy wir startowy „Horyzont”:** czarna dziura z grafitowymi i stalowymi ramionami oraz
  cyjanowym pierścieniem. Identyfikator w zapisie bez zmian; pozostałe wyglądy co do piksela jak wcześniej.
- **Blokada myszy w paczce** (`docs.crazygames.com/resources/mouse-control/`): kliknięcie planszy
  blokuje kursor, wirtualny wskaźnik steruje jak zwykły, menu zwalniają kursor, Esc pauzuje.
  GitHub Pages bez zmian.
- **Jedna gra, osobna paczka:** `tools/export-crazygames-basic.mjs` buduje z tych samych
  plików paczkę HTML5 (`index.html`, `game.js`, `style.css`, ZIP powtarzalny bajt w bajt).
  Znak `data-distribution="crazygames-basic"` stoi tylko w stronie paczki, nigdy w repo,
  na GitHub Pages ani w adresie URL.
- **W paczce nie ma reklam:** bez SDK, bez reklamy demonstracyjnej, bez ofert ×2 MONET,
  darmowych pryzmatów, skrzyni za reklamę, ×2 nagrody dnia, wzmocnienia i +20 s za reklamę
  (+20 s za pryzmaty zostaje). Normalne nagrody są identyczne jak w wersji webowej.
- **Bez WYZWIJ ZNAJOMEGO w paczce** (nie ma jeszcze adresu gry na portalu) i bez pytania
  o statystyki (nic nie jest zbierane). Tekst prywatności w paczce mówi to wprost.
- **Dla wszystkich wersji:** gdy SDK portalu się nie załaduje, gra nie pokazuje ofert
  reklam; `body` ma też formy `-webkit-/-moz-/-ms-user-select`, a pola tekstowe pozostają
  zaznaczalne. Reszta wersji GitHub Pages działa jak dotąd.
- **Materiały i testy:** generator okładek i filmów (`tools/crazygames-covers.mjs`,
  `tools/crazygames-video.mjs`), `qa/crazygames-basic1.mjs`, teksty i projekt polityki
  w `docs/crazygames/`, raport `docs/CRAZYGAMES_BASIC1_REPORT.md`.

## WORKSHOP-BUY „Zakup w karcie podglądu” (zapis nadal v13; ceny, ekonomia i nagrody bez zmian)
- **Warsztat bez okna zakupu (zgłoszenie właścicielki, ocena `vh-ux-gamefeel`):**
  okno zasłaniało karty, gdziekolwiek stało. „KUP I ZAŁÓŻ · cena” i „NIE TERAZ”
  mają stałe miejsce w karcie podglądu, która i tak pokazuje nazwę, opis
  i animację. Dotknięcie karty niczego nie przesuwa, a oglądana karta dostaje
  złote obramowanie. Inna karta od razu zastępuje podgląd.
- **Gdy brakuje waluty:** „Brakuje N · Skąd je wziąć?” (opis źródeł na żądanie)
  i „ZAGRAJ RUNDĘ”; „Darmowe pryzmaty” zostają widoczne, a reklama od razu
  zmienia ofertę na „KUP I ZAŁÓŻ”.
- **Telefon:** karta zostaje przypięta nad przewijaną listą (po przewinięciu
  podgląd znikał z ekranu na 375×667, 360×640 i 320×568) i zwęża się na ten czas;
  na 320 px zakładki mieszczą się w jednym rzędzie.
- `qa/workshop-buy.mjs`: wszystkie ramki platform + laptop właścicielki.

## DEVICE-QA-1 „Ogrywanie 30.10” (zapis nadal v13; ekonomia, ceny, nagrody, zasady jedzenia i trudność bez zmian — poprawki tekstu, układu i czytelności)
- **Core City (019, 023):** naliczanie było poprawne (+10% runda, +2% podium,
  +3% 1. miejsce, +2% rekord, ×1,6 na LVL 1–2 — 67% → 82% to 10 + 2 + 3),
  mylił tekst „+10% za rundę”. Miasto i GRAJ podają zakres („+10–17% za
  rundę · nagroda najpóźniej za N rund”), wynik rundy rozpisuje przyrost
  („runda +10% · podium +2% · 1. miejsce +3%”). Od LVL 6: „Miasto
  zbudowane w całości” i co daje każde dalsze 100% (+100 monet i +10
  pryzmatów — tyle, ile przyznaje gra); instrukcja ładowania mówi o ×1,6
  i o tym, że runda opuszczona nie ładuje miasta.
- **Ranking i rozmiar (020, 022):** ranking był i jest punktowy; tabela
  na żywo nazywa się PUNKTY, pod wynikami „Miejsce liczy się według
  punktów, nie rozmiaru wiru”. Rywal w pasie 1,15× (żaden nie zje
  drugiego — test potwierdza brak błędu kolizji) ma przy graczu szary
  przerywany okrąg na prawdziwej krawędzi, zetknięcie pokazuje „PODOBNY
  ROZMIAR · URÓŚNIJ, BY ZJEŚĆ”.
- **Wzmocnienia (016, 017):** saldo „Masz N ◇” przy WZMOCNIENIA, brak
  monet złotą (nie różową) notką; Tarcza w misji bez zagrożeń: „tu
  zbędna” (było ucięte „brak zagrożeń”) i wyjaśnienie w notce. Ceny,
  efekty, blokada GRAJ i zakup za pryzmaty bez zmian.
- **Karty nagród i odblokowań (003, 006–010, 012, 014, 015, 018):** jeden
  komponent — przyciski na osi tekstu (wisiały przy lewej krawędzi
  kolumny: `.btn` ma maks. 320 px), tekst nad promieniami ikony (007: ucięta
  pierwsza litera), licznik „Nowość 1 z 2” zamiast „1 / 2”. Skrzynia
  gwiazd i darmowa skrzynia mówią „Już na Twoim koncie” (nagroda jest
  przyznana przy otwarciu) i nie mają „PÓŹNIEJ”; Wzmocnienia mają jeden
  przycisk (ŚWIETNIE robiło to samo co DALEJ).
- **Wyniki (002, 011):** ×2 MONET · REKLAMA i WYZWIJ ZNAJOMEGO mają
  szerokość ZAGRAJ JESZCZE RAZ (rząd był węższy i przesunięty).
- **Warsztat (004, 005):** arkusz zakupu na poziomym ekranie na środku
  wysokości nad siatką (był przyklejony do dołu); podglądana Smuga /
  Efekt / Finisz podpisuje podgląd swoją nazwą, Finisz pokazuje baner
  „WIELKI FINISZ!” w swoim kolorze.
- **Plansza (021, 024):** obiekty w kadrze rysują się od największych —
  mały nie chowa się pod budynkiem (pozycje i RNG bez zmian); strzałka
  celu misji nie wskazuje obiektów ukończonego kroku (M73: bajty po
  „4/4”), także w awaryjnym „jedzeniu do wzrostu”.
- **QA:** nowy `qa/deviceqa1.mjs` (w `run-all`; baza 9826baf: 3/18 i 9/32,
  kandydat 18/18 i 32/32); `qa/v17.mjs` — asercja tekstu Miasta na zakres.
  Raport `docs/DEVICE_QA1_PLAYTEST_20261030.md`.

## GAME-READY-1 „Przed testami zewnętrznymi” (zapis nadal v13; rozgrywka, misje, ekonomia, grafika i wydajność bez zmian)
- **Data Wyzwania dnia po angielsku:** etykieta była zawsze formatowana
  po polsku (`pl-PL`), a słownik znał tylko jedną datę — po angielsku
  pokazywało się np. „27 PAŹDZIERNIKA”. Teraz `formatDayMonth()` pisze
  datę w języku gry (`29 PAŹDZIERNIKA` / `OCTOBER 29`, dzień UTC jak
  ziarno wyzwania), niezależnie od dnia miesiąca i od nazw miesięcy
  przeglądarki.
- **Opis strony (`index.html`):** „60 misji” → „240 misji kampanii
  w 12 dzielnicach” (meta description i JSON-LD); JSON-LD bez „Android”
  / „iOS” w `gamePlatform` (nie ma aplikacji natywnych — gra działa
  w przeglądarce), `inLanguage` = polski i angielski. Viewport bez zmian
  (uzasadnienie: `docs/GAME_READY1_REPORT.md`).
- **QA:** `qa/v20.mjs` M11 — losowy układ jedzenia sprawdzany na jednej
  próbce był niestabilny (ok. 1 FAIL na 3 przebiegi); teraz brama w kadrze
  w każdym z 200 układów o stałych ziarnach i średnio ≥ 3 fragmenty.
  `qa/release.mjs` uruchamia checker Pages pierwszym prawdziwym
  Pythonem 3 (`$VH_PYTHON`, `python3`, `python`, `py -3`) — na
  Windows `python3` bywa aliasem Sklepu i dawał pusty FAIL. Nowy
  `qa/gameready1.mjs` (w `run-all`): data PL/EN, ekrany FTUE-2 po
  angielsku, metadane. Raport `docs/GAME_READY1_REPORT.md`.

## MOBILE-PERF-1 „Wydajność i stabilność” (zapis nadal v13; rozgrywka, grafika, misje, ekonomia i balans bez zmian — te same liczby i piksele, `qa/perf1.mjs --equiv`)
- **Menu i pauza bez layoutu co klatkę:** blask przycisków głównych
  (`v8-shine`) przesuwał się przez `left` — layout i przemalowanie
  całego ekranu w każdej klatce (Miasto, Wyzwania, Profil, wyniki, też
  arkusz pauzy) i wymuszony layout w każdej klatce płócien menu. Teraz
  `transform` (kompozytor), ta sama droga i czas. Pasek budowy Miasta
  (`hub-bar-flow`) — przesuwany pas zamiast animowanego
  `background-position`.
- **Miasto (Core City):** okna dalekiej panoramy i stałe dane okien
  budynków liczone raz na rozmiar obrazu zamiast ~3000 sinusów i
  parsowania koloru na okno w każdej klatce; `hexToRgb()`/`shadeColor()`
  zapamiętują wyniki.
- **Jedzenie w Arenie:** `handleObjectEating()` pomija `Math.hypot`, gdy
  już odstęp na jednej osi wyklucza kęs (ten sam test, dokładnie).
- **Poprawka:** obrót telefonu / zmiana rozmiaru okna na arkuszu pauzy
  czyściły płótno — pod arkuszem zostawała czarna plansza do wznowienia.
  Wstrzymana runda rysuje teraz zamrożoną planszę raz w nowej ramce.
- **`qa/perf1.mjs`** (w `run-all`): bramki wydajności i stabilności
  oraz tryby raportu `--bench` / `--compare` / `--equiv` / `--profile`
  / `--gpu`; raport `docs/MOBILE_PERF1_REPORT.md`.

## BALANCE-1 „Ekonomia i progresja” (zapis nadal v13; bez migracji, nic nie znika z zapisów; Arena, Core City, XP, nagrody rund i misji, R1, długość rund i fizyka bez zmian)
- **Symulator kariery i audyt balansu** (`qa/balance1.mjs`, raport
  `docs/BALANCE1_REPORT.md`): czterech graczy-botów (słaby, przeciętny,
  ekspert, przerywający rundy — symulacje, nie obserwacje ludzi) gra
  Arenę, Wyzwanie dnia i misje przez prawdziwy kod nagród, z modelem
  czasu (1. dzień 60 min, potem 30 min dziennie); stan po 5, 15, 30,
  60 min i 2, 5, 10 h, monety według źródła. Do tego działanie każdego
  wzmocnienia, zasięg i wartość Magnesu, zapisy i wyposażenie, R1, 240
  misji na 3 ziarnach eksperta. `--quick` w `run-all`.
- **Drabinka Warsztatu za monety** (było 5370, każdy symulowany gracz
  miał wszystko po 26–45 min, a po 10 h 50–100 tys. niewydanych monet):
  Gorący Róż 220 → 300, Toksyczna Zieleń 450 → 700, Ultrafiolet 800 →
  1500, Neonowe Złoto 1300 → 2500, Biała Plazma 2000 → 3800, Smuga
  „Iskra” 500 → 1000; Cyjan zostaje 100. Razem 9900. Kupione rzeczy,
  założony wygląd i zebrane monety bez zmian; jednorazowy zwrot PX02 D+
  liczony dalej po starych cenach (4870).
- **Magnes działa** (`CONFIG.campaign.magnet`): przyciągał tylko to, co
  było w 1,2 × promieniu wiru (fragment 1,5 × promienia dalej nie ruszał
  się wcale; +6 pkt przejść, w granicach szumu). Teraz pas 70 px poza
  krawędzią wiru, 120 px/s: +12 pkt (Zegar +14). Cena 40 → 60 (jak
  Zegar). Dotyczy też karty mocy „Magnes” w długich misjach.
- **Misje dnia** z prawdziwym celem: 150 punktów, combo ×3 i T4 zaliczała
  prawie każda runda (96–100% rund nawet słabego gracza), 5 rywali prawie
  żadna (0–15%). Teraz: 3 rywali (80), 4000 punktów (70), combo ×30 (60),
  rozmiar T5 (50). Teksty PL/EN.
- **Kalibracja M180 i M226** (`MISSION_BOT_TIME`): bot-ekspert mieścił
  się w limicie tylko 2 razy na 10 ziaren; czasy bota były nieaktualne
  (55 → 71 s, 60 → 124 s z 20 przejść). Limity 70 → 90 s i 80 → 165 s.

## CONTENT-1 „Audyt 240 misji” (zapis nadal v13; cele, liczby, trudność, czasy, nagrody, ekonomia, Arena i kolejność odblokowań bez zmian)
- **Audyt wszystkich 240 misji** (`qa/content.mjs`): dla każdej misji
  prawdziwa plansza (`startCampaignMission`), odprawa i HUD — opisy celów,
  ikona każdego celu, czy obiekty celu leżą na planszy (liczba, wygląd,
  w obszarze gry, nie pod większym obiektem), czy plansza ma dość wzrostu
  na wymagany rozmiar, czy postęp rośnie o 1 za właściwy obiekt i o 0 za
  inny, tłumaczenie EN nazwy / celów / NELA, przejście botem-ekspertem
  (limit misji, a przy porażce bez limitu) i największy wir na ekranie
  telefonu. Raport misja po misji: `qa/out/content/<etykieta>/audit.md`.
  Przed zmianą: 165 misji z problemem (ISSUE), 75 PASS; po zmianie:
  wszystkie 240 sprawdzone, wynik w raporcie etapu.
- **Ikony celów = obiekty z planszy** (`GOAL_ART_ICONS`, `goalArtKind()`,
  `objectiveIconDef()`): ikona wynikała z typu obiektu, więc każdy
  „znacznik” (witryna, kryształ, klucz sektora, emiter, paleta, znacznik
  ogrodu) miał flagę — gracz widział flagę przy „Pochłoń 4 witryny” (M32)
  — maszt, kopuła i wieżowiec miały ikonę wieżowca, magazyn / billboard /
  pawilon jeden domek, autobus / tramwaj / ciężarówka jeden autobus,
  zasilacz i mostek kółko z krzyżykiem węzła, lustro pylon, a cel
  „pochłoń landmark” tę samą gwiazdkę co „zdobądź punkty”. Teraz ikona
  pochodzi z wyglądu, jakim obiekt jest rysowany na planszy
  (`CampaignEntity.artKind()`): 28 ikon obiektów, każda tylko dla jednego;
  cel bez nazwanego obiektu (losowe wyglądy) ma ikonę klasy (elementy
  uliczne, budowle, ciężkie pojazdy, wieże), landmark — budowlę z
  kolumnami. Ta sama funkcja zasila odprawę, HUD, kartę następnej misji
  i kafel na Mieście.
- **Wir w późnej fazie misji (M59 „Rekord Rdzenia”)**: kamera Kampanii
  była stała, a wir rośnie dalej po T6 (5000 pkt = r≈300 px) — na
  telefonie zajmował 77% krótszego boku (średnica ~1,5 szerokości
  ekranu), na iPhonie 13 w poziomie 91%, w ramce Poki 640×360 83%;
  66 misji przekraczało 30%. Teraz kamera Kampanii oddala się tak jak
  w Arenie (`campaignTargetZoom()`, ta sama zasada
  `CONFIG.juice.zoom.holeScreenFrac` = 24% krótszego boku), nie dalej niż
  cały obszar misji na krótszym boku. Tylko obraz: wzrost, progi,
  rozmiary obiektów, prędkość, punkty i obszar misji bez zmian;
  do T5 (r 90) na telefonie w pionie kadr się nie zmienia.
- **Pylony nie leżą pod pojazdami**: pierścień pylonów był dokładany na
  końcu, w dowolnym miejscu; teraz miejsca pylonów są rezerwowane przed
  jedzeniem (M40, M58, M120, M208, M210, M238 losowo miały pylon celu pod ciężarówką,
  autobusem lub masztem).
- **„Pochłoń N wieże” pokazuje wieże**: cel bez nazwanego obiektu kładł
  losowo także kopułę (halę pod kopułą); losowe wyglądy wież to teraz
  wieżowiec i maszt (`CAMPAIGN_RANDOM_LOOKS`), kopuła zostaje obiektem
  nazwanym (M55 „Kopuła”).
- **Nazwy zgodne z obiektem**: M136 „Komin” → „Maszt nad halą” i M145
  „Wieże chłodnicze” → „Maszty fabryki” (cel i plansza to maszty; EN
  „Mast over the Hall”, „Factory Masts”). Pozostałe uwagi tekstowe audytu
  przejrzane ręcznie — klimat dzielnicy (pociągi w metrze, kramy na
  bazarze), liczby bram i rywali w zdaniach NELA — są zgodne z misją.

## VISUAL-1 „Miasto, Dzielnice, Warsztat” (zapis nadal v13; ekonomia, ceny, nagrody, mechanika, rundy i misje bez zmian)
- **Analiza** (zrzuty z gry na bazie `4901499`): Core City na każdym
  poziomie to te same prostokąty — po LVL 6 nic się już nie zmienia,
  awans poziomu widać tylko jako „95% → 22%” w wyniku; kafle Dzielnic
  rysowały tę samą losową panoramę (różnił się tylko kolor), bez
  wskazania bieżącej i następnej dzielnicy, a ekran otwierał się na
  dawno odbudowanym Placu; w Warsztacie przedmiot, na który gracza
  stać, wyglądał jak zablokowany, a założenie nie dawało informacji
  zwrotnej. Porównano 3 kierunki (proceduralne „Żywe Miasto” w canvasie,
  ilustrowane miasto izometryczne z zasobów SVG, sam szlif interfejsu
  CSS); wybrane Żywe Miasto + szlif stanów — zero zasobów, wynika z
  zapisu, tani w rysowaniu.
- **Miasto rośnie etapami** (`CITY_STAGES`, `cityStageLevel()`,
  `drawCityScene()`): budynki mają dachy (uskok, iglica, kopuła, skos),
  z każdym poziomem pali się więcej okien, a każdy LVL dodaje warstwę:
  2 latarnie i ruch na ulicy, 3 neonowe szyldy, 4 kładki i kolejka,
  5 reflektory i drony, 6 Wieża Rdzenia (wcześniej przerywany kontur —
  cel) i zorza. Wszystko z `hub.coreLevel/coreCharge` — istniejący
  zapis od razu widzi swoje miasto, bez migracji.
- **Awans Core City to moment**: po powrocie do Miasta błysk, przejście
  światła, iskry i pasek „NOWY ETAP · NEONY” pod nagłówkiem (~3 s,
  raz; przy ograniczonym ruchu tylko pasek); w wyniku rundy znacznik
  „LVL 3” i „Nowy etap miasta: …”. Mapa nagród Core City pokazuje
  miniaturę miasta na każdym poziomie i to, co poziom dodaje.
- **Dzielnice**: każda ma własną panoramę (kino i szyldy, drzewa,
  dźwigi i kontenery, piramidy, maszty, wieże, kolejka, kramy z
  lampionami, kominy, most nad zatoką, szklarnie, latające wyspy),
  która rozświetla się z misjami; „TERAZ” na dzielnicy, w której grasz,
  „NASTĘPNA” na tej, którą otworzy jej boss (z przebiegającym światłem);
  świeżo otwarta dzielnica raz „wskakuje” z błyskiem. Ekran otwiera się
  na bieżącej dzielnicy i przewija do niej pasek.
- **Warsztat**: karta mówi, czym jest przedmiot — założony, posiadany,
  do kupienia teraz (pełny kolor, złota cena), poza zasięgiem
  (przygaszony, kłódka), nagroda (kłódka + źródło); założenie = pierścienie
  i iskry wokół wiru na podglądzie, „wskoczenie” karty i błysk nazwy,
  zakup = to samo na złoto. Ceny, zakupy i przebieg „KUP I ZAŁÓŻ”
  bez zmian.
- **Wydajność**: miasto LVL 6 rysuje się w ~1 ms na klatkę (telefon,
  `qa/visual1.mjs`); bez nowych plików i zasobów.
- **QA**: `node qa/visual1.mjs` (etapy z zapisu, odsłonięcie raz i pod
  nagłówkiem, ograniczony ruch, mapa z miniaturami, TERAZ/NASTĘPNA,
  stany kart Warsztatu i zakup bez zmiany ceny, wynik z LVL, zapis
  nietknięty, koszt klatki); `node qa/visual1-shots.mjs [--root DIR]
  [--label X]` = zrzuty PRZED/PO (raport, nie test).

## FTUE-3 „Pierwsze 5 minut” (zapis nadal v13; ekonomia, ceny, nagrody, progi odblokowań i długość rund bez zmian)
- **Analiza** (bot „casual” na świeżym profilu, prawdziwe przyciski, te
  same ziarna przed i po): pierwszy kęs 0,5 s i ~19 kęsów w 10 s były
  dobre, ale (1) pierwsza runda zatrzymywała się **dwa razy w 6–32 s**
  na pełnoekranowy wybór z 3 kart Ewolucji, zanim gracz poznał
  sterowanie; (2) duży wir **nie sięgał rywala ani fragmentu w rogu /
  przy ścianie** (środek wiru stoi o promień od brzegu) — bot gonił taki
  cel do 46 s, bez jednego kęsa, i potrafił spaść z podium; (3) wynik
  nie mówił, po co grać dalej (Warsztat i Wyzwania pojawiały się bez
  zapowiedzi). Porównano 4 warianty (szlif bez zmiany struktury,
  krótsza 1. runda 90 s, samouczek scenariuszowy, rozgrzewka przed
  Areną); wybrany szlif — trzecia runda i tak startuje przed 5:00.
- **Pierwsza runda bez kart Ewolucji** (`CONFIG.ftue.evolutionFromRuns`):
  karty od 2. rundy, pierwsza oferta „NOWOŚĆ · EWOLUCJA”. Wyzwanie dnia,
  wyzwanie znajomego i dalsze rundy bez zmian.
- **Wir gracza sięga brzegu miasta** (`edgeReach()`): dociśnięty do
  ściany wciąga mniejszego rywala i obiekty z rogu i pasa przy ścianie.
  Boty bez zmian, zasady rozmiaru bez zmian.
- **Wynik mówi, co da następna runda** (`nextRoundHook()`): „NASTĘPNA
  RUNDA · Odblokujesz Warsztat”, potem Wyzwania, potem nagroda Core
  City, gdy jest ≤ 2 rundy dalej. Bez okna i dodatkowego dotknięcia;
  obietnica zawsze się spełnia. Zdarzenie analityczne `result_next`.
- **Zmierzone** (`node qa/ftue3.mjs --measure=12`, te same 12 ziaren,
  baza produkcyjna `a24cbcf` → FTUE-3): pauzy pełnoekranowe w 1. rundzie
  24 → 0; rundy z przerwą bez kęsa ≥ 20 s 4/36 → 1/36, najdłuższa
  46,3 → 20,2 s; mediana wyniku 1. rundy 6552 → 8982; dotknięcia do
  startu 3. rundy 8 → 6; model osi czasu: 3. runda startuje po 262 →
  256 s; pierwszy kęs 0,5 s bez zmian. To pomiar botem, nie danymi
  graczy — wpływ na retencję do sprawdzenia (GDD §7).
- **QA:** nowy `qa/ftue3.mjs` (w `run-all`).

## FTUE-2 FIX: poprawki po testach na prawdziwych urządzeniach (iPhone 13 Chrome, iPhone 16 Pro z ikonki, laptop z Windows; zapis nadal v13, rozgrywka, ekonomia i balans bez zmian)
- **iPhone z ikonki obrócony poziomo:** gra mierzyła ekran, zanim się
  ustalił (zdarzenie `resize` przychodziło za wcześnie i nie wracało) —
  zostawał układ pionowy w poziomej ramce i płótno dwa razy wyższe od
  ekranu, więc połowa wiru znikała pod dolną krawędzią. Teraz każda
  zmiana ramki (`ResizeObserver` na `#app`, obrót) mierzy ją ponownie.
- **Obszary bezpieczne:** mapka, strzałki do celów i duże komunikaty
  omijają notch / Dynamic Island / pasek gestów; przy krawędzi miasta
  kamera zatrzymuje jego brzeg na granicy obszaru bezpiecznego (wir nie
  chowa się pod wycięciem; widoczny kawałek miasta bez zmian).
- **HUD:** panel (ranking, cel misji, pasek czasu) lub mapka, pod którą
  jest wir, przygasa; turkusowa strzałka do celu misji (to wskaźnik, nie
  artefakt) stoi na brzegu pola gry, nie pod paskiem HUD; komunikaty
  „ZŁOTY RDZEŃ!”, „T4 · WIELKI!” itd. zawsze mieszczą się w szerokości.
- **Przebitki Areny w menu (laptop):** każdy ekran menu pojawia się
  z przezroczystości, a pod spodem płótno trzymało ostatnią klatkę rundy
  (wielki wir) — poza rundą plansza jest teraz czyszczona i ukryta.
- **Miasto / Core City:** budynki, dźwig i „NOWY BUDYNEK” nigdy nie
  wchodzą pod nagłówek (etykieta schodzi pod plac budowy, gdy nad nim nie
  ma miejsca) — także po zmniejszeniu okna; z paskiem zgody lub
  wyzwaniem znajomego w niskiej ramce znika dopisek pod nagłówkiem.
- **Odprawa i start misji:** cele przewijają się w swoim polu, GRAJ /
  START stoi pod nimi (nie na nich); w poziomie opowieść i cele obok
  siebie. **Dzielnice:** nazwy dzielnic mieszczą się w kafelku, GRAJ
  następnej misji widać bez przewijania. **Wynik misji / rundy:** lewa
  kolumna przewija się z wyraźnym wygaszeniem dołu; „Wróć do Miasta” jest
  w pasku akcji (zawsze widoczne), ZAGRAJ JESZCZE RAZ maks. w 2 liniach.
- **Odblokowania:** w niskiej ramce ikona po lewej, tekst i przyciski po
  prawej (ikona nie jest ucięta, PÓŹNIEJ na ekranie). **Pauza:** w
  poziomie dwie kolumny przycisków. **Profil:** POWRÓT to stopka pod
  przewijanymi ustawieniami, pasek przewijania przy krawędzi ekranu.
  **Okna:** cienkie paski przewijania w kolorach gry; codzienna nagroda
  nie przewija się już przez iskry animacji. **Wyzwania:** w niskiej
  ramce pionowej ZAGRAJ nie przykleja się nad mapą.
- **Panel TEST właścicielki:** nadal tylko z kodem twórcy; zakładka omija
  Dynamic Island i w rundzie jest bledsza.
- **QA:** nowy `qa/devices.mjs` (obrót ze spóźnionym `resize`, wir T1–T6
  przy każdej krawędzi, strzałki, komunikaty, klatki w połowie przejścia
  między zakładkami, Core City przy zmianie rozmiaru okna, stopka Profilu,
  paski przewijania, powrót z wyników, panel TEST); `qa/responsive.mjs`
  ma 4 ramki prawdziwych urządzeń z obszarami bezpiecznymi i sprawdza,
  czy główny przycisk nie leży na tekście.

## FTUE-2 „Platformy”: gra na Poki, CrazyGames, telefonach, tabletach i w pełnym ekranie (schemat zapisu nadal v13, rozgrywka i ekonomia bez zmian)
- **Układ według kształtu ramki** (`screenLayout()`): poziomy (pasek po lewej,
  dwie kolumny) dla każdej ramki szerszej niż 1,25× wysokość i od 560 px —
  wcześniej od 960 px, więc telefon obrócony poziomo (844×390), Poki
  640×360 / 836×470 i CrazyGames 800×450 dostawały ucięty układ pionowy
  (kafel Kampanii pod dolną krawędzią, przyciski wyników i nagród poza
  ekranem). Nowy wariant **kompaktowy** dla ramek niższych niż 620 px.
  Skala UI nigdy poniżej 1× (etykiety miały 7–8 px przy 1031×580 i na
  tablecie 1024×768); małe etykiety ≥ 9 px.
- **Ekrany:** pierwszy ekran w poziomie = demo po lewej, logo i GRAJ po
  prawej (logo nie nachodzi na demo przy 640×360); Miasto, Dzielnice,
  Warsztat, Wyzwania, wyniki rundy i misji, Ewolucja (3 karty obok
  siebie), pauza, kalendarz, start misji, okna informacyjne — wszystko
  mieści się albo przewija w środku z głównym przyciskiem na ekranie.
  Pasek zgody rezerwuje miejsce (nie zasłania GRAJ ani kafli). POWRÓT w
  Profilu, START misji, DALEJ wyniku misji i ZAGRAJ Wyzwania dnia zostają
  przy dolnej krawędzi.
- **HUD w poziomie:** ranking = lider + gracz, mniejsza mapka, NELA i
  podpowiedzi przy krawędziach, mniejszy baner wyżej (nie zasłania wiru);
  nagłówek rankingu ma realne pole dotyku. Kamera, zasięg widzenia, skala
  świata i balans bez zmian.
- **Sterowanie w ramce portalu:** strzałki, spacja, PageUp/Down i kółko
  myszy nie przewijają strony portalu (panele gry przewijają się dalej);
  pauza Escape / P / Spacja; kursor poza ramką zatrzymuje dziurę; utrata
  fokusu zwalnia klawisze i pauzuje rundę; pisanie w polu tekstowym nie
  steruje; brak menu kontekstowego i zoomu gestem. Bez własnego przycisku
  pełnego ekranu (CrazyGames go zakazuje) — pełny ekran portalu działa
  (sprawdzone też prawdziwym Fullscreen API).
- **Testy:** nowy `qa/responsive.mjs` (21 rozmiarów × ekrany, iframe na
  stronie-hoście, obrót, pełny ekran, zmiana rozmiaru, mysz, klawiatura,
  dotyk, fokus), w `run-all`. `qa/v21.mjs`: 844×390 ma teraz układ
  kompaktowy (zamierzona zmiana kontraktu).
  `qa/bridge.mjs` (E2): 7 nowych listenerów sterowania jest zadeklarowanych
  w `ADDED_SINCE_BASE` — start modułu musi mieć dokładnie listenery bazy
  63b50d0 plus te, więc zdublowany lub zgubiony nadal oblewa test.

## R1: runda przerwana daje tylko częściowe monety i XP (decyzja właścicielki 24.10.2026; schemat zapisu nadal v13)
Zmiana kontraktu rozgrywki zatwierdzona przez właścicielkę: pełne nagrody
i postęp tylko za ukończoną Arenę.

- Runda opuszczona w pauzie przy wyniku > 0 (`payLeftRun()`): monety
  1,6·√wynik (×1,5 w pierwszych 5 ukończonych rundach) i XP za wynik
  (`xpSqrtK`·√wynik). Bez stałej części za rundę i bonusu miejsca, bez Core
  City, pryzmatów co 3. rundę, misji dnia, premii / rekordu / serii
  Wyzwania dnia, rekordu Areny i bez `runsPlayed` — od teraz liczy tylko
  ukończone rundy (trudność, rundy nowicjusza, bramki Warsztatu / Wyzwań /
  kafelka kampanii); licznik zapisany przez starsze wersje zostaje bez zmian
  (bez migracji, bez nowego pola).
- Runda ukończona (`endRound()` → `finalizeRun()`): bez zmian. Wynik 0 —
  jak w poprawce poniżej (`abandonRun()`).
- Okno „OPUŚCIĆ RUNDĘ?” mówi to wprost: „Monety i XP za dotychczasowy wynik
  zostaną zapisane. Budowa miasta i premie — tylko za ukończoną rundę.”
  (z tłumaczeniem EN).
- Testy: `qa/leave-run.mjs` rozszerzony o R1.

## Poprawka: runda opuszczona bez gry nie buduje Miasta (schemat zapisu nadal v13, ekonomia bez zmian)
Błąd zgłoszony przez właścicielkę (iPhone, staging FTUE-1): wejście do
Areny i wyjście do Miasta (pauza → OPUŚĆ RUNDĘ) bez rozegrania rundy
zwiększało Core City. `leaveRun()` zawsze uruchamiało pełne
`finalizeRun()`: przy wyniku 0 wszyscy remisują, więc gracz był „1.” i
dostawał też premię podium i zwycięstwa (nowy gracz: +24% Core City,
+60 monet, +85 XP i +1 do `runsPlayed` za każde wejście i wyjście; trzy
takie wejścia otwierały Wyzwania i dawały +2 pryzmaty). Błąd był też
w produkcji (810334f).

- Runda opuszczona przy wyniku 0 (nic nie zjedzone — zgodnie z GDD 5.2
  „monety za wynik osiągnięty do tej pory”) niczego nie daje i nie jest
  liczona: bez monet, XP, pryzmatów, Core City, premii i serii Wyzwania
  dnia, misji dnia i bez `runsPlayed` (od niego zależą trudność i bramki
  Warsztatu, Wyzwań i kafelka kampanii) — nowe `abandonRun()`.
- Runda naprawdę rozegrana (wynik > 0) i opuszczona: nagroda częściowa
  bez zmian (jak dotąd, łącznie z Core City). Runda dograna do końca czasu:
  bez zmian. Bez progu czasowego, bez zmian ekonomii i zapisu.
- Testy: nowy `qa/leave-run.mjs` (w `run-all`).

## FTUE-1 „Druga runda” — pierwsze pięć minut (schemat zapisu nadal v13, balans bez zmian)
Decyzja właścicielki: wariant D — Arena jako centrum + drabina trzech rund.

- 1A: wynik pierwszej Areny bez automatycznych kart (karta „DRUGI TRYB ·
  KAMPANIA” wjeżdżała po 650 ms, w trakcie liczenia wyniku). ZAGRAJ JESZCZE
  RAZ zostaje głównym przyciskiem i od razu startuje drugą rundę.
- 1B: kampania przedstawia się dopiero po 3. rundzie Areny, na kafelku
  kampanii w Mieście (plakietka NOWE, także na zakładce Dzielnice), bez
  okna; dotknięcie otwiera Dzielnice. Wizyta w Dzielnicach zapisuje
  „kampania” w `save.unlocks.announced` (ten sam identyfikator i format co
  dotąd); kto poznał kampanię wcześniej (ogłoszenie z poprzedniej wersji,
  wizyta, rozpoczęta lub ukończona misja), nie widzi wstępu. Dzielnice
  dostępne od pierwszej rundy jak dotąd.
- 1C: bez „×2 MONET · REKLAMA” na wyniku pierwszej Areny w historii zapisu
  (`stats.runsPlayed === 1`) — także na pierwszym *ukończonym* wyniku po
  rundzie opuszczonej w pauzie (`leaveRun()` też liczy się do `runsPlayed`;
  ukończone rundy rozpoznaje istniejące `stats.recentArenaScores`, tylko
  u nowego gracza — `runsPlayed` < `CONFIG.economy.newbieRuns` przed rundą —
  bez nowego pola zapisu; starszy zapis bez tej historii zachowuje
  reklamę); nagroda, mnożniki i pozostałe reklamy bez zmian.
- 1D: nowy gracz (sesja rozpoczęta od ekranu powitalnego) dostaje kalendarz
  logowania przy drugiej wizycie w Mieście albo po ponownym uruchomieniu —
  licznik wizyt tylko w pamięci, bez nowego pola w zapisie; nagrody,
  seria i blokada podwójnego odbioru bez zmian.
- 1E: karty „WARSZTAT” (po 2. rundzie) i „WYZWANIA” (po 3.) czekają na koniec
  animacji wyniku (`CONFIG.ftue.resultCelebrationDelayMs` 2400 ms) i nie
  pokazują się, gdy gracz już przeszedł dalej (bez serii kart przy kolejnym
  wyniku; zostaje NOWE). Progi odblokowań bez zmian.
- Testy: nowy `qa/ftue1.mjs` (w `run-all`), `qa/v22.mjs` „first launch”
  zaktualizowany do nowego przebiegu.

## E2 + E3 — natywne moduły ES i bezpieczna publikacja (bez zmian w rozgrywce, schemat zapisu nadal v13)
Decyzja właścicielki (18.10.2026): moduły ES, wiele plików JS dozwolone, bez
bundlera i bez nowych zależności, bez zmian rozgrywki podczas podziału.

- E2: `game.js` ładowany jako `<script type="module">`; lista eksportów
  tylko dla QA i `setSaveMirror()`; mostek QA (`qa/lib.mjs`, `qa/bridge.mjs`)
  na żywych powiązaniach modułu. `file://` nie działa — grę uruchamia się
  przez HTTP(S).
- E3: publikacja przez `.github/scripts/assemble-release.mjs` (tylko CI):
  pliki wydania w niezmiennym `v/<12 znaków commita>/`, `index.html` wskazuje
  tylko swój katalog, w katalogu głównym na stałe zamrożona ostatnia
  klasyczna para `game.js`/`style.css` (63b50d0) dla przeglądarek ze starą
  stroną w pamięci — stara strona + nowy moduł pod starym adresem nie może
  się już zdarzyć. Poprzednie wydania z ostatnich 30 dni zostają; kontrola
  strony live przed i po wdrożeniu; niezależna kontrola artefaktu; brak
  plików QA/dev w artefakcie. Workflow publikuje tylko szczyt `main`.
- E3 L1: retencja liczona z rzeczywistej historii publikacji — rekordów
  wdrożeń GitHub środowiska `github-pages` (uprawnienie `deployments: read`,
  tylko odczyt). Wydanie opublikowane (lub być może opublikowane, gdy
  GitHub usunął już stare statusy) nigdy nie jest pomijane: jeśli nie da
  się go odtworzyć, publikacja się zatrzymuje. Workflow w trzech zadaniach
  (budowanie / wdrożenie / kontrola live), tak by rekord wdrożenia znaczył
  dokładnie jedną publikację.
- E3 L1-R1 (korekta po odczycie prawdziwego API GitHub, K0): kolejne strony
  listy wdrożeń GitHub podaje jako `/repositories/<id>/…` — skrypt sprawdza
  nagłówek `Link`, ale następną stronę buduje z własnego adresu
  `/repos/{o}/{r}/…` (inny host, repozytorium, endpoint lub parametr = STOP);
  stan `waiting` (pierwszy status każdego rekordu) jest znany i liczony jak
  „w toku”; rekord środowiska `github-pages` od daty granicznej E3 musi
  pochodzić z aplikacji `github-actions` (inna, np. publikacja z gałęzi,
  albo brak = STOP i kontrola Settings → Pages → Source).
- Adres gry, `localStorage` i klucz zapisu bez zmian: ten sam zapis v13,
  ekonomia D+, wspólny portfel, izolacja Areny i Kampanii — bez zmian.
- QA: `qa/release.mjs` (artefakt, retencja, rollback, cache, stary/nowy HTML,
  wspólny zapis, ewidencja wdrożeń L1 na atrapie API GitHub); tryb bez gita
  `VH_QA_REVS`.

## PX02 D+ „W Arenie liczy się gra” — izolacja Areny (bez zmiany schematu, nadal v13)
Decyzja właścicielki (2026-10-17): „W Arenie liczy się to, jak grasz.
Monety kupują wygląd i wzmocnienia misji”.

- Wiry to sam wygląd: usunięte perki wszystkich wirów (prędkość, combo,
  magnes, XP, monety, start od T2, punkty, wzrost — również Kryształ i
  Pryzmat z Core City) wraz z `Game.perk()` / `activePerks`. Warsztat
  pokazuje opis wyglądu („WYGLĄD WIRU · BEZ BONUSU W RUNDZIE”).
- Arena bez płatnej przewagi: usunięty ekran „WYBIERZ WSPARCIE” i
  `RUN_TOOLS` (Tarcza 45, Magnes 25, Turbo start 70), karta „Rywale rosną w
  siłę” po przegranej i reklama `turbo_free` (Turbo za reklamę, także w
  rewanżu wyzwania znajomego). GRAJ, ZAGRAJ JESZCZE RAZ i rewanż startują od
  razu. Mutacje w rundzie, Złoty Rdzeń, SZAŁ, Core City i ×2 monet za
  reklamę po rundzie bez zmian.
- Dzielnice bez zmian: 240 misji, `MISSION_BOOSTERS` (ceny, zapas, reklama,
  pryzmaty), +20 s, gwiazdki, NELA. Monety z Areny mogą opłacić wzmocnienie
  misji tylko świadomym zakupem (jawny wyjątek w kontrakcie izolacji).
- Jednorazowy zwrot: zapis sprzed D+ z płatnymi wirami dostaje ich cenę z
  cennika (komplet 4870 monet), raz na linię zapisu (`economy.looksOnly`,
  `settleLooksOnly()`), w tym samym zapisie co znacznik, tylko przez
  `saveGame()` (oryginał pod `.bak`), nigdy przy `SAVE_GUARD`; nieudany
  zapis cofa zwrot w pamięci. Karta z kwotą raz, po udanym zapisie. Wir
  kupiony, zanim linia zapisu została rozliczona (`economy.boughtAfter`),
  nie dostaje zwrotu.
  Poprzednia wersja (5db3b02) zachowuje znacznik przy odczycie i zapisie.
- Panel DEV: usunięte przyciski dodatków Areny (nie ma już czego dawać).
- Poprawki po przeglądzie GPT: karta zwrotu pokazuje się dopiero, gdy jej
  znacznik „widziane” trafi do zapisu (inaczej czeka do następnego
  uruchomienia; zwrot nie jest płacony drugi raz); kod kopii, którego nie
  udało się zapisać (brak miejsca, druga karta), mówi „Kopia wczytana bez
  zapisu” zamiast „Postęp wczytany”; tytuł Warsztatu nie jest ucinany obok
  dużego salda na telefonach (375/360/320 px).
- QA: `qa/px02-isolation.mjs` (ISO-A…D, BOOST-01…03, LEGACY-01…08) w
  `run-all`; testy v22 / design / dev-panel dostosowane do braku ekranu
  dodatków i perków.

## PX01 „Bezpieczny zapis” — naprawa VH-03 (bez zmiany schematu, nadal v13)
Zapis gracza nie może już zniknąć przez zapis z nowszej wersji gry,
obcięty JSON, jedno pole w złym formacie ani drugą kartę.

- `loadSave()` niczego nie zapisuje przy zwykłym odczycie. Zapis, którego
  gra nie odczyta w całości, trzyma `SAVE_GUARD` (`future` / `corrupt` /
  `invalid` / `unavailable` / `stale`): gra działa z pamięci, `saveGame()`
  (jedyna droga zapisu, w tym lustro chmury) nic nie pisze, a gracz widzi
  komunikat z bezpiecznym wyjściem. Odblokowanie tylko jego decyzją
  (NAPRAW ZAPIS, ZACZNIJ OD NOWA, kod kopii, reset w Profilu) — oryginał
  najpierw pod `vectorHoleSave_v1.rescue`.
- Migracja: wynik sprawdzany (aktualna wersja, idempotencja, nic z sald,
  przedmiotów, zakupów, misji i boosterów nie ginie), oryginał najpierw pod
  `vectorHoleSave_v1.bak`; bez udanej kopii nie ma zapisu.
- Dwie karty: zdarzenie `storage` + porównanie przed zapisem — starsza karta
  nie nadpisze nowszego postępu.
- `migrateSave()` nie zamienia już zapisu ze złym `coins`/`owned` na
  `defaultSave()`; `sanitizeSave(save, issues)` zbiera naprawione pola.
- Chmura (CrazyGames): kopia konta, której ta wersja nie odczyta, nie jest
  nadpisywana; uszkodzony zapis lokalny może zostać zastąpiony czytelną
  kopią z konta.
- Poprawki po przeglądzie: reset w Profilu przy zablokowanym zapisie bez
  udanej kopii `.rescue` nic nie usuwa (ani lokalnie, ani w chmurze) i nie
  przeładowuje strony; lustro chmury dostaje tylko to, co naprawdę trafiło do
  `localStorage`; istniejący klucz z pustym tekstem (lokalnie i w chmurze) to
  uszkodzony zapis, nie „brak zapisu”; nieczytelny `localStorage` pokazuje
  komunikat „Zapis nie działa”.
- QA: `qa/save-safety.mjs` (SAVE-01…09, warianty i regresje R1–R4) w `qa/run-all.mjs`.

## v23 „Panel testowy” — narzędzie QA dla twórców
Panel do błyskawicznego testowania mechanik bez przechodzenia misji. Gracze
go nie widzą; balans i zasady gry bez zmian.

- **Dostęp:** 7 szybkich stuknięć w linię „ID gościa” w Profilu albo `?dev`
  w adresie → pole kodu dewelopera. W kodzie gry jest tylko solony,
  iterowany SHA-256 kodu (`DEV_CODE_HASH`, zmiana: `node qa/dev-code.mjs
  "<nowy kod>"`); 5 błędnych prób blokuje pole na 30 s. Na localhost /
  127.0.0.1 / file:// działa też kod `dev` (QA), nigdy na wdrożonej grze.
  Po wpisaniu kodu na urządzeniu pojawia się boczny przycisk DEV/TEST
  (też F2 albo ` na komputerze).
- **Tryb testowy:** wszystkie akcje panelu działają wyłącznie na osobnym
  zapisie (`vectorHoleSave_devSandbox_v1`, kopia postępu albo czysty
  start). Prawdziwy zapis nie jest wtedy czytany ani nadpisywany, a po
  „ZAKOŃCZ TESTY” wraca nietknięty. W trybie testowym: brak lustra
  w chmurze portalu, brak ujścia analityki (zdarzenia oznaczone
  `sandbox`), tylko reklama demo, żadnych płatności i sygnałów
  rozgrywki do portalu.
- **Zakładki:** Dane (tryb, zapisane stany testowe, reset misji/postępu
  z potwierdzeniem, eksport kodu), Postęp (dzielnice, misje po ID,
  „wszystkie misje grywalne”, postęp do misji, poziom gracza, XP,
  Core City, rundy Areny, funkcje), Warsztat (każdy kosmetyk: odblokuj /
  załóż / zabierz, zapas wzmocnień, dodatki Areny, odznaka), Ekonomia
  (monety, pryzmaty, symulacja zakupów przez `grantProduct()`, nagrody),
  Rozgrywka (start dowolnej misji z darmowymi wzmocnieniami, sukces ★/★★★,
  porażki, czas, rozmiar T1–T6/promień, wzmocnienia i moce na żywo,
  mutacje, Złoty Rdzeń, SZAŁ, Wielki finisz, wymuszona wygrana/przegrana),
  Ekrany (wyniki, odprawa, karta startu, oferta +20 s, pauza, celebracje,
  kalendarz, skrzynia, reklama, karty, zgoda, ekran powitalny).
- Listy generowane z danych gry; zmiany idą przez funkcje gry
  (`grantXp()`, `grantCoreCityLevelReward()`, `grantProduct()`,
  `onEquipClick()`, `openFreeChest()`, koniec misji/rundy przez ich
  własną ścieżkę).
- Zmiany w rdzeniu tylko jako haki nieaktywne bez trybu testowego
  (`SAVE_SLOT`, strażniki `DEV.sandbox`, `isMissionPlayable`); bramka
  wzmocnień czyta też `unlocks.announced` (ogłoszone odblokowanie się nie
  cofa) — tylko w trybie testowym; dla graczy bez zmian.
- Testy: nowy `qa/dev-panel.mjs` (dostęp, symulowany host produkcyjny,
  izolacja, każda kategoria i jej realny skutek w grze, telefony
  w pionie/poziomie, komputer).

## v22 „Dwa tryby” — bez energii, Arena i Dzielnice niezależne
Runda 1 przygotowań komercyjnych: uprościć start, nie ograniczać grania,
rozdzielić tryby.

| Było | Jest |
|---|---|
| Energia: 5 punktów, +1 co 20 min, każda runda i próba misji kosztuje 1; arkusz „BRAK ENERGII”, chip w nagłówkach, reklama „+1 energia”, IAP „Godzina bez limitu”, przełącznik per platforma | **Bez limitu**: wszystko usunięte (logika, UI, CSS, sklep, reklama, teksty EN); kolejne rundy i próby startują od razu |
| Pierwsze uruchomienie: samouczek M00 (4 kroki z kartą trenera), Arena dopiero po nim | **GRAJ → od razu runda Areny**; podpowiedzi tylko dla wahającego się gracza (brak sterowania 1,6 s, brak kęsa 4 s, mniejszy rywal, pierwsze pochłonięcie) i nigdy dla tego, kto po prostu gra; nauczona umiejętność nie wraca (`save.coach`) |
| Arena pokazywała tylko obiekty „odkryte” w misjach | Cały bestiariusz Areny od 1. rundy; rozmiary T1–T6 tylko z wielkości wiru |
| Warsztat po M02, Wyzwania po M03 (kampania blokowała Arenę) | Wyzwania po **3 rundach Areny**, Warsztat po **2 rundach albo M02**; wzmocnienia nadal po M04; odblokowanie nigdy się nie cofa |
| Wir „Aurora Finału” (nagroda kampanii) dawał +20% punktów w Arenie | Trofeum bez bonusu — kampania nie zmienia balansu Areny |
| Pryzmaty szły głównie na energię | Wzmocnienie misji za **4 ◆** przy braku monet, nowe Efekty i Finisze za 20–40 ◆ (wcześniej nic do kupienia w tych kategoriach), lista źródeł z obu trybów |

- Po pierwszej rundzie kampania przedstawia się raz („DRUGI TRYB ·
  KAMPANIA”); Core City opisane jako postęp Areny („Każda runda Areny
  buduje Twoje miasto”, GRAJ „Arena · runda 2:00”). NELA przedstawia się
  w M01. Zablokowane zakładki mówią, ile rund Areny zostało.
- Zapis: schemat 13 (`migrateSave()`): usuwa energię, odkryte typy
  i M00, zachowuje misje, gwiazdki, waluty, Core City i otwarte zakładki;
  gracz z postępem nie dostaje podpowiedzi ani prezentacji kampanii.
- Testy: nowy `qa/v22.mjs`; zaktualizowane `edge-cases`, `features`,
  `design`, `flow`, `v15`, `v17`, `v19`, `audio`, `screens`.

## v21 „Komputer” — gra na dużym ekranie
Zgłoszenie: „na kompie w przeglądarce cały interface wygląda jak na
telefon ucięty taki mały” (a portale to głównie komputery).

| Było | Jest |
|---|---|
| Runda w stałej skali: monitor widział kilka razy więcej mapy niż telefon, wir i obiekty malutkie | Obraz dopasowany do ekranu: tyle miasta co na telefonie, duży wir; gracz na monitorze nie widzi dalej |
| Menu jako wąski pasek telefonu na środku monitora | **Układ poziomy**: nawigacja po lewej, każdy ekran w dwóch kolumnach (Miasto, Dzielnice z 12 dzielnicami naraz, Warsztat, Wyzwania, wyniki), szeroki ekran startowy; wszystko bez przewijania, także 960×540 |
| Pasek dzielnic ucięty w pół kafelka, bez przewijania myszą | Na komputerze siatka wszystkich dzielnic; w wąskim oknie kółko myszy przewija pasek, ucięta krawędź się rozmywa |
| Samouczek: „Przeciągnij palcem” także przy myszy | Na komputerze: „Prowadź kursorem myszy (albo strzałki / WASD)” |

- Telefony i tablety w pionie bez zmian. Mapka w rogu i podglądy na
  kanwach rosną i są ostre. Testy: `qa/v21.mjs` (telefony bez zmian;
  1366×768, 1440×900, 1920×1080, 960×540, 1180×820).

## v20 „Bramy impulsu” — bramy i portale jako pomocnicy, nie cel
Zgłoszenie: „portale w misjach bez sensu” — np. M11 „Pierwszy impuls”:
dotknij dwóch migających słupków na pustej mapie, nic do zjedzenia.

| Było | Jest |
|---|---|
| 16 misji z celem „przejdź przez bramę / pas przelotu / portal, gdy świeci” — wir niczego nie je, czeka na mignięcie | Cele z jedzeniem (motyw dzielnicy zostaje); bramy i portale tylko pomagają |
| Brama: mały słupek na środku mapy, rytm otwarcia | **Brama impulsu** na jezdni (koło ze strzałkami): przejazd daje **+50% prędkości na 2,5 s**, potem ładuje się 5 s (łuk ładowania); pierwsza zawsze na ekranie od startu |
| Pas przelotu: pas przez całą mapę, trzeba przelecieć w całości, póki świeci | Ta sama brama impulsu |
| Portal: jednorazowy, w jedną stronę, na mapie, po której i tak można przejechać | **Para portali** w obie strony — skrót do kryształów i z powrotem |

- Odprawa i karta startu mają plakietkę „BRAMY IMPULSU” / „PORTALE”
  z jednym zdaniem, co robią. Nowe kwestie NELI, opis Parku Impulsów.
- Czasy 16 misji skalibrowane botem od nowa (`qa/calibrate.mjs` przyjmuje
  teraz listę misji); bot nie korzysta z bram, więc z nimi gracz łatwiej
  zdobywa gwiazdki.
- Testy: `qa/v20.mjs`.

## v19.1 — „Zmień wzmocnienia” na karcie startu
- Zgłoszenie: na karcie startu M04 „Zmień wzmocnienia” był wielkim
  rozstrzelonym napisem i otwierał odprawę bez żadnych wzmocnień
  (odblokowują się dopiero po ukończeniu M04).
- Teraz to mała pigułka pod START. Przed odblokowaniem nazywa się
  „Wróć do mapy” i wraca do Dzielnic; po odblokowaniu „Zmień wzmocnienia”
  otwiera odprawę z wybranymi wcześniej wzmocnieniami (wracają do zapasu).
- Testy: `qa/v18.mjs` sprawdza wygląd i oba przypadki.

## v19 „Premiera” — angielski, energia per platforma, bezpieczny zapis
Przygotowanie do wydania na portalach (Poki / CrazyGames) i w sklepach:

| Potrzeba | Zmiana |
|---|---|
| Gra tylko po polsku (portale są globalne) | **Wersja angielska**: cała gra — interfejs, 240 misji, NELA, opisy, banery w rundzie — ~1800 tekstów i wzorców. Język z przeglądarki (polski dla `pl-*`, angielski dla reszty), przełącznik w Profilu |
| Energia ucina czas gry na portalach | **Przełącznik energii per platforma**: na portalach wyłączona, w wersji z GitHuba i w aplikacji włączona; `?energy=0/1` do testów — można włączyć w każdej chwili |
| Ryzyko utraty postępu | **Zapis w chmurze CrazyGames** (konto gracza, synchronizacja urządzeń; wygrywa zapis z większym postępem), **kopia zapasowa** w Profilu (kod do skopiowania i wczytania na innym urządzeniu), prośba o trwałe przechowywanie |

- **Jak działa tłumaczenie:** warstwa na wyjściu — wszystko, co trafia na
  ekran (napisy i tekst rysowany w grze), przechodzi przez słownik `I18N_EN`;
  teksty składane z kawałków mają wzorce.
- **Testy:** `qa/v19.mjs` — bot przechodzi po angielsku wszystkie ekrany,
  241 odpraw, rundy i wyniki i sprawdza, że nic po polsku nie dotarło na
  ekran; energia na portalu (udawane SDK CrazyGames); zapis w chmurze w obie
  strony; kopia zapasowa. Pozostałe testy działają jak polska przeglądarka.

## v18 „Złoty strzał: ekonomia” — wzmocnienia jako lejek monetyzacji
| Uwaga | Zmiana |
|---|---|
| Przegląd monetyzacji i balansu | Monety tracą wartość (ekspert: ~9 700 niewydanych po 20 rundach) → wzmocnienia misji jako stałe ujście monet; sklep i reklamy dostały drogę do wzmocnień; ceny wzmocnień zbalansowane botem (Sprint +15% za 70, Turbo start 80 → 70, Magnes 50 → 40) |
| Kupowanie tooli przed misją (szybkość, start od T2…) | Było od v15 (po M04): Zegar, Turbo start (T2), Magnes, Tarcza. Nowe: **Sprint** (+15% prędkości). Po porażce przycisk **„SPRÓBUJ Z: …”** z wzmocnieniem dobranym do przyczyny; brak monet → **wzmocnienie za reklamę** (3/dzień); **Pakiet wzmocnień** (7,99 zł, 5× każde) i 3× każde w Pakiecie Startowym |

- **Balans (bot „casual”, 24 misje TRUDNE i EKSTREMALNE × 3):** bez
  wzmocnień 59%, Zegar 79%, Sprint 76%, Magnes 73%, Turbo start 71%; żadne
  nie robi z EKSTREMALNEJ pewniaka. Pierwsza wersja Sprintu (+25% za 50)
  dawała +29 pkt — przycięta.
- **Testy**: `qa/v18.mjs` (Sprint, prezent dla obecnych graczy, propozycja
  po porażce dla każdej przyczyny, odprawa z wybranym wzmocnieniem bez
  wydawania, reklama za wzmocnienie z limitem, pakiety sklepu, pomiar
  balansu) w `run-all`.

## v17.1 „Miasto jako haczyk”
| Uwaga | Zmiana |
|---|---|
| Na ekranie głównym nieporządek; wcześniej budowa miasta była haczykiem, teraz nie czuć, czemu to fajne | Jeden bohater: duża karta Core City nad GRAJ (scena Areny zeszła z Miasta). W niebie karty: „Każda runda buduje Twoje miasto · +16% za rundę · nagroda za 7 rund”, nad dźwigiem znacznik „NOWY BUDYNEK”, kontury kolejnych budynków; GRAJ: „runda 2:00 · +16% budowy miasta”. Bez pustych pasów i przewijania |

## v17 „Pierwsze wrażenie” — ekran startowy, który zaprasza do gry
Uwagi właścicielki i co zmieniono:

| Uwaga | Zmiana |
|---|---|
| Pusty kafelek dzielnicy (iPhone) | WebKit rysował animowaną kanwę kafelka nad jego napisem; napisy nad żywymi kanwami (kafle dzielnic, Core City, mapa dnia) mają teraz własną warstwę |
| Ekran startowy nie zachęca do gry | **Start**: demo to prawdziwa mini-runda (wir je, rośnie T1→T4, zjada rywala, punkty) zamiast wiru stojącego w pustym mieście. **Miasto**: na górze żywa scena Areny tuż nad GRAJ (dotknięcie = gra), GRAJ z rekordem do pobicia, zwarta karta Core City, pełna nazwa następnej misji, bez pustych pasów |

- **Testy**: `qa/v17.mjs` (demo gra całą pętlę, kolejność i brak
  przewijania na 375×667 i 402×874, haczyk z rekordem, dotknięcie sceny,
  warstwy napisów nad kanwami) w `run-all`.

## v16 „Brzmienie” — 15 utworów, muzyka, która się zmienia
Uwaga właścicielki i co zmieniono:

| Uwaga | Zmiana |
|---|---|
| Więcej muzyczek, aby się zmieniały i nie było monotonnie | Zamiast jednej 4-akordowej pętli — **15 syntezowanych utworów** (0 KB plików audio): 3 spokojne do Miasta i menu, **motyw każdej z 12 dzielnic**. Arena: inny utwór w każdej rundzie i kolejny po ~50 s (runda = 2–3 utwory); misja gra motyw swojej dzielnicy; menu rotują |
| (w środku utworu) | Sekcje zwrotka / refren z melodią / mostek / drop, przejścia perkusji, talerze, co drugie przejście inny arpeggiator i bas; w końcówce rundy takt narastania i **skok do dropu**, w SZALE melodia w oktawach; boss dzielnicy zaczyna od dropu |

Poza uwagą:
- **Szafa grająca** w Profilu: lista utworów, dotknij = posłuchaj i ustaw
  ulubiony na stałe, „Mieszanka” wraca do zmian. Motywy Rozdziału II
  odblokowuje dotarcie do ich dzielnicy (odprawa bossa: „nowa dzielnica
  i jej utwór”) — kolejny powód, by iść dalej w Kampanii.
- **„TERAZ GRA”**: plakietka z nazwą nowego utworu w rundzie; w pauzie
  nazwa utworu i przycisk **NASTĘPNY**; pauza ścisza muzykę „pod wodę”.
- **Miks**: pady „oddychają” ze stopą, echo i pogłos na melodiach,
  osobne brzmienia (lo-fi, chiptune, klaśnięcia, dzwonki, organy).
- **Efekty grają z muzyką**: combo wspina się po skali bieżącego utworu,
  fanfary i awanse w jego tonacji. Nowe sygnały: start rundy/misji,
  „za duże”, objęcie/utrata prowadzenia, tarcza, portal, WIELKI FINISZ,
  karty ewolucji, większy rywal w pobliżu.
- **Runda recenzji (audio/design + kod, dwóch niezależnych recenzentów)**:
  końcówka rundy bez „składanki” (utwór zostaje i krąży refren → drop),
  różne progresje akordów w każdym utworze, nowe nazwy utworów Rozdziału II
  (nie dublują nazw dzielnic), plansza „NOWY UTWÓR”, podgląd w szafie
  z perkusją i melodią, tempo słowami zamiast „BPM”, fanfary we właściwej
  tonacji w utworach durowych, stopa i bas słyszalne w głośniku telefonu,
  mniej basu w efektach (nie ściskają muzyki), bicie serca słyszalne na
  telefonie, boss uderza dropem na START, NASTĘPNY w trakcie przejścia,
  zapis odporny na nazwy z prototypu, echo/pogłos wyłączone bez muzyki.
- **Testy**: `qa/audio.mjs` (render offline każdego utworu, logika scen,
  drop, szafa grająca, stres, runda bota z dźwiękiem) w `run-all`.

## v15 „Wyzwanie” — 240 misji, rosnąca trudność, 3 gwiazdki, energia
Uwagi właścicielki i co zmieniono:

| Uwaga | Zmiana |
|---|---|
| Druga dzielnica nie ma nazwy | Każdy boss dzielnicy ma neonową tabliczkę z nazwą (jak „KINO” na Placu): FONTANNA, DŹWIG, GALERIA…; kafel Kampanii na Mieście nosi nazwę dzielnicy |
| Start levelu na kliknięcie, żeby przeczytać komunikat | Misja otwiera się zamrożona z kartą startu (NELA, cele, zwroty akcji, wzmocnienia, czasy gwiazdek); zegar rusza dopiero po dotknięciu |
| Przed levelem dokupić toole | Odprawa przed każdą misją: Zegar +15 s, Turbo start (T2), Magnes, Tarcza (2 zderzenia); z zapasu albo za monety, koszt widoczny na GRAJ; po M04 po jednym w prezencie |
| Rosnąca trudność, niektóre levele bardzo trudne | 5 poziomów trudności (ŁATWA → EKSTREMALNA), limity liczone z czasu bota-eksperta; zmierzone przejścia za 1. razem (bot „casual”): 100% → 99% → 89% → 60% → 53% |
| Trzy medale | Trzy gwiazdki na misję (ukończ / szybki czas / czas eksperta lub wyzwanie), skrzynia gwiazd co 15 gwiazdek, tytuł „PERFEKCYJNIE!” |
| Więcej dzielnic i ciekawszych misji, na miesiąc gry | Rozdział II „Głęboki Glitch”: 6 nowych dzielnic × 30 misji (razem 240), 6 nowych bossów, 6 zwrotów akcji: Łowcy, Złodziej, Ciemność, Strefy glitcha, Kruchy wir, Złote bajty |
| Limitowany czas gry w sesji z dokupieniem | Energia: 5 punktów, +1 co 20 min; runda/próba = 1, wygrana misja zwraca; przy 0 arkusz „BRAK ENERGII”: pełna za 12 pryzmatów, +1 za reklamę, „Godzina bez limitu” w sklepie |

Poza uwagami:
- **Porażki z sensem**: trzy przyczyny („CZAS MINĄŁ”, „ZŁODZIEJ BYŁ
  SZYBSZY”, „WIR ROZBITY”) z podpowiedzią NELA; po 3 porażkach z rzędu
  NELA pożycza Zegar; rewanż „+20 s” także za 8 pryzmatów.
- **Każdy start przez odprawę** (Dzielnice, Miasto, wynik, powtórka,
  restart z pauzy) — wzmocnienia i koszt energii zawsze przed grą.
- **Uczciwość planszy**: skupiska combo nigdy tuż przy starcie (combo
  w 3 s), nic w rogu poza zasięgiem wiru, strzałka prowadzi do jedzenia,
  gdy cel jest jeszcze za duży (w ciemności nie było jak go znaleźć).
- **Runda recenzji (design + kod, dwóch niezależnych recenzentów)**:
  formy neutralne płciowo w nowych tekstach, „Nocny Bazar odzyskany”,
  progi ★★/★★★ nie szybsze niż 1,3×/1,1× ekspert, najwyżej 3–10 misji
  EKSTREMALNYCH na dzielnicę (reszta BARDZO TRUDNA), „Kruchy wir” zawsze
  z zagrożeniem, Tarcza wyłączona tam, gdzie nic nie uderza, i liczy
  zderzenie do wyzwania „bez zderzeń”, „Zmień wzmocnienia” na karcie
  startu (zwraca energię i wzmocnienia), Złodziej nie wygrywa po
  wygranym już wyścigu, GRAJ z pustą energią nie pobiera podwójnie,
  reklama nigdy przed pustą energią, karta startu nie zasłania pauzy,
  duplikaty i nazwy misji poprawione.
- **Dźwięk**: dzwonek każdej gwiazdki, „power-up” startu i energii.
- **Telemetria**: `mission_end` z trudnością, gwiazdkami, przyczyną
  porażki, numerem próby i wzmocnieniami; `energy_spend/empty/refill/gain`,
  `booster_use`, `pity_booster`, `star_chest`, `mission_go`.
- **Zapis v12** z migracją: stary medal → 2. albo 3. gwiazdka, gracz po
  finale dostaje Rozdział II, pełną energię i wzmocnienia w prezencie.
- **QA**: `qa/v15.mjs` (41 testów systemów), `qa/difficulty.mjs` (każda
  z 240 misji grana przez eksperta i „casuala”), `qa/calibrate.mjs`
  (kalibracja czasów), wspólny bot kampanii w `qa/lib.mjs`; test cofania
  zegara nie zależy już od godziny uruchomienia.

## v14 „Czytelność” — jedna jasna akcja na ekran, misje z odprawą
Uwagi właścicielki i co zmieniono:

| Uwaga | Zmiana |
|---|---|
| Ekran startowy ma dużo niepotrzebnych elementów | Logo + żywe demo gry + jeden przycisk GRAJ (bez 3 kart cech i akapitu premisy) |
| GRAJ „lewituje” z ekranem | Miasto bez przyklejonej płyty: nagłówek z poziomem gracza, karta Core City (poziom, następna nagroda, pasek w środku karty), duży GRAJ w treści ekranu, kafle Kampania/Wyzwanie dnia, skrzynia — wszystko mieści się bez przewijania (także 375×667) |
| Po misji „DALEJ: M12”, ale nie wiadomo, dokąd się idzie | Wynik misji: kafle wynik/czas/medal, NELA w dymku, a nad przyciskiem „GRAJ M12” karta następnej misji (cele z ikonami, czas, medal, nagroda); po porażce „SPRÓBUJ PONOWNIE” i lista brakujących celów |
| W Dzielnicach trzeba zjechać na sam dół, żeby uruchomić misję | Dzielnice: poziomy pasek dzielnic, karta „NASTĘPNA MISJA” z własnym GRAJ na górze, każda misja z listy otwiera odprawę (arkusz od dołu) z przyciskiem GRAJ |
| Opisy misji mało czytelne | Cele jako numerowane wiersze z ikoną i dużą czcionką (odprawa, karta następnej misji, wynik); większe pole celu w misji z rozbłyskiem na starcie; baner „CEL ZALICZONY” po każdym zaliczonym celu |
| Teksty fabularne niezauważalne | NELA jako postać: awatar (soczewka SI w heksagonie), różowe dymki, sygnał dźwiękowy; historia każdej dzielnicy w Dzielnicach i w świętowaniu nowej dzielnicy |
| Dużo elementów zaburzających czytelność | Usunięte: napisy „VECTOR HOLE” nad tytułami, przyciski POWRÓT/DO MIASTA dublujące nawigację, osobne karty monet/XP/Core City w wyniku Areny (teraz jedna karta NAGRODY), podpis „Liczą się punkty…”, kafelki „jak grać”, droga poziomów i dwa czipy nagród w Mieście, „AKTYWNE ELEMENTY” w Warsztacie |

Poza uwagami:
- **Warsztat**: dotknięcie posiadanego przedmiotu od razu go zakłada
  (przycisk ZAŁÓŻ był pod całą siatką); przedmiot na sprzedaż pokazuje się
  na podglądzie i wymaga potwierdzenia „KUP I ZAŁÓŻ” (wcześniej jedno
  dotknięcie wydawało monety); przedmioty z nagród mówią, skąd je zdobyć.
- **Pauza**: „ZACZNIJ RUNDĘ/MISJĘ OD NOWA” zamiast „RESTART MISJI / RUNDY”.
- **Balans misji combo**: misje z łukiem fragmentów (M03, M33) dostają
  zapasowe skupisko — zerwane combo nie przekreśla już misji.
- **Runda recenzji (UX + kod)**: dymek NELA nisko nad minimapą, zamykany
  dotknięciem i chowany pod pauzą/rewanżem/ewolucją; „rozmiar T2” zamiast
  „poziom T2” (poziom = tylko gracz); medal jako „Medal: Ukończ w 0:35”;
  wynik misji bez kafla WYNIK, gdy cel nie dotyczy punktów, „POSTĘP” po
  porażce, trzy równe wyjścia POWTÓRZ / DZIELNICE / MIASTO; zakup
  w Warsztacie jako arkusz od dołu z „NIE TERAZ”; zablokowana misja
  prowadzi do tej, która ją odblokowuje; stare zapisy (M01 bez M00) nie
  wracają do samouczka; powtórka pamięta wcześniejszy medal; „CEL
  ZALICZONY” raz na cel; przyciski ≥ 40 px.
- **QA**: nowy zestaw `qa/flow.mjs` (36 testów przepływu i regresji), bot kampanii
  goni małe kąski, gdy cel combo jest otwarty (jak człowiek), nowe zrzuty
  17–25 w `qa/screens.mjs`. Arkusz stylów odchudzony o ~100 martwych reguł.

## v13.5 — iPhone 13 Pro: plansza ucięta na dole
v13.4 rozciągało aplikację, ale `html`/`body` zostawały krótsze i obcinały
dół planszy z minimapą. Przyczyna u źródła: pasek statusu
`black-translucent`. Teraz pasek jest `black` — widok zaczyna się pod nim
i ma dokładną wysokość; rozciąganie (`fitStandalone()`) usunięte.

## v13.4 — iPhone 13 Pro: aplikacja z ekranu głównego
Na iPhonie z notchem w trybie z ekranu głównego był czarny pas na dole
(WebKit liczy `100dvh`/`innerHeight` bez paska statusu, ~47 px), a tytuł
wchodził pod pasek statusu. Teraz w tym trybie aplikacja ma pełną wysokość
ekranu (`max(100vh, 100dvh)` + `fitStandalone()`), płótno mierzy się z
rozmiaru aplikacji, a każdy ekran ma odstęp `safe-area-inset-top`.

## v13.3 — dźwięk na iPhonie, cd.
v13.2 nie wystarczyło w aplikacji z ekranu głównego ani w Chrome na iOS
(WKWebView bez `navigator.audioSession`): przełącznik „cicho” dalej wyciszał
Web Audio, choć silnik raportował „działa”. Teraz na iOS w geście startuje
ciche, zapętlone `<audio>` (WAV zbudowany w pamięci), które przełącza
stronę w tryb odtwarzania mediów. W Profilu doszedł „Test dźwięku” z
linijką diagnostyczną (stan silnika, tryb iOS).

## v13.2 — dźwięk na iPhonie
Na iPhonie dźwięk w przeglądarce nie grał albo znikał (np. po samouczku):
iOS wycisza Web Audio przełącznikiem „cicho”, przełącza kontekst w stan
`interrupted` (powiadomienie, zmiana aplikacji, blokada), którego stary kod
nie wznawiał, a odblokowanie startowało na `pointerdown`, który w Safari nie
jest gestem. Teraz: sesja audio „playback”, wznawianie z każdego stanu przy
każdym tapnięciu, odbudowa „zablokowanego” kontekstu, ciche „pobudzenie”
wyjścia w geście, ponowna synchronizacja zegara muzyki. Nowe testy w
`qa/features.mjs` symulują stany iOS (stary kod oblewa 5 z nich).

## v13.1 — iPhone (dolna nawigacja i reset profilu)
Na iPhonie 16 Pro w Safari podpisy dolnych zakładek i przycisk „RESETUJ
PROFIL” chowały się pod paskiem przeglądarki: `#app` miał `100vh`, które
w iOS ignoruje paski Safari. Teraz `100dvh` (widoczna wysokość) oraz
margines na pasek domowy i wyspę na ekranie profilu. Testy układu na
402×874, 402×740 i 375×667 w `qa/design.mjs`.

## v13 — pas designu i rozgrywki
Diagnoza z audytu (2 niezależnych recenzentów + boty) i co zmieniono:

| Problem | Zmiana |
|---|---|
| Na starcie rundy ~4 obiekty na ekranie, pierwszy kęs po 1,1 s, 7 kęsów w 10 s | Ścieżki energii wzdłuż ulic + uczta wokół startu: 0,5 s i ~17 kęsów |
| Wynik Areny to nokaut w jedną stronę (wygrana o 20 000 albo 5. miejsce) | Rywal-pacer dopasowany do formy gracza, banery zmiany lidera i „BRAKUJE N PKT” |
| Dziura sama jechała do środka mapy przed pierwszym dotykiem i stawała pod trzymanym palcem | Palec przeliczany co klatkę, start w miejscu, puszczenie = stop |
| Samouczek: pusty ekran, limit 90 s (można przegrać i dostać ofertę reklamy), lista 4 zadań naraz, okna blokujące zła kolejność | Bez limitu, jedzenie wokół startu, jeden krok w karcie trenera, strzałka do celu |
| 5 ekranów między samouczkiem a 1. rundą | „ZAGRAJ TERAZ” startuje rundę; nowicjusz bez ekranu wsparcia i kalendarza |
| Za duży obiekt — cisza | „ZA DUŻE · URÓŚNIJ DO Tn” |
| Teksty: gracz jako kobieta, angielski żargon, „Rdzeń” w 5 znaczeniach, brak premisy | Forma neutralna, polskie nazwy (Wir/Smuga/Finisz, Wielki finisz, Godzina szczytu), premisa z NELA |
| Sklep pusty po 5–10 rundach | Ceny ×~3,3 |
| Godzina szczytu w 1. rundzie, ściana trudności jak klif | Brak modyfikatora przy t = 0, rampa do 24 rund, 2,5 s ochrony na starcie |

Plus: lżejsze rysowanie obiektów na najniższej jakości grafiki, przyklejony
pasek GRAJ 2:00 z tłem, nowy zestaw `qa/design.mjs`, porządek w dokumentacji.

## Wcześniej
- **v12 „Złoty Strzał VISUAL”** — Neonowe Miasto jako podłoga (dzielnice,
  ulice, cache kafli), widoczne wpadanie obiektów do wiru, korona lidera,
  oddalanie kamery i limit promienia, kompaktowy HUD, przyklejone akcje wyniku.
- **v11 „Złoty Strzał ULTRA”** — dźwięk syntezowany w WebAudio, adapter
  monetyzacji (portal/natywny, demo w przeglądarce), wyzwania znajomych i karta
  do udostępnienia, zgoda RODO, pieczęć i sanityzacja zapisu, adaptacyjna
  jakość, boty QA w repo.
- **v10** — klasy obiektów T4–T6, 61 misji zapisanych jako cele, kalibracja
  czasów automatycznym przejściem.
- **v9** — spójny wygląd, Wiry z bonusami, Złoty Rdzeń i SZAŁ, fonty.
- **v8** — poziom gracza (XP), kalendarz logowania, darmowa skrzynia, krzywa
  trudności kariery, zoom kamery, efekty (teksty, banery, konfetti).
- **v6** — unikalne obiekty misji, sylwetki landmarków, mechaniki Portalu,
  Mostku i Pasu przelotu.
- **v5** — zgodność UI z makietami w `design/screens/`, paleta z asset bible.
- **v4** — ekonomia Core City, pełna kampania, nawigacja dolna, Warsztat.
- **v3** — tryb Kampanii.
- **v2 „Golden Shot”** — joystick, ewolucje, Overdrive, hub, sklep, wyzwanie
  dnia, analityka.
