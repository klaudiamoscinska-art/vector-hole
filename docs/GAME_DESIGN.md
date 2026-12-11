# GLITCH GULP (dawniej Vector Hole) — jak działa gra (stan v23 + etapy do MOBILE-PERF-1, zapis v13)

Jedyny aktualny opis projektowy gry. Liczby pochodzą z `CONFIG` i tabel w
`game.js` — przy zmianie balansu poprawiaj **ten** plik razem z kodem.
Historia wersji: `docs/CHANGELOG.md`. Architektura kodu: `docs/claude/ARCHITECTURE.md`.

**Wir startowy „Horyzont” (CRAZYGAMES-BASIC-1):** czarna dziura, nie tęczowy portal: czarny
środek, ramiona w grafit, ciemny granat i stal, jedno cyjanowe, cyjanowy pierścień z jasnymi
łukami, które pokazują obrót nawet przy małej dziurze na telefonie. W zapisie to nadal `rainbow`,
więc postęp i zakupy zostają.

**Pochłanianie (GG-VFX-01):** to, co widać, zależy od tego, co wpada — przy tym samym czasie pochłonięcia
(0,28 s; boss dzielnicy 0,8 s; rywal 0,45 s) i tych samych zasadach. Małe obiekty (T1/T2) wślizgują się szybko
i lekko. Średnie (T3/T4) są wciągane całą sylwetką: rozciągają się ku środkowi, zostawiają powidoki, a wir
odpowiada pierścieniem i akcentem swojej skórki. Duże (T5/T6) i bossowie mają ciężar: wir bierze wdech, bryła
zapada się, z obręczy wychodzi podwójna fala i wir chwilę drga. Rywal wpada jako własny wir, rozrywany na łuki.
Obiekt zawsze zachowuje własną sylwetkę (ten sam rysunek co na planszy). Kęsy rywali i jakość 0 rysują mniej.
Kosmetyk „Efekt pochłaniania” barwi całą energię kęsa gracza. Wyłącznie obraz — nic z tego nie zmienia gry.

**Wygląd wirów (GG-HOLE-01):** każdy wir to osobny projekt, nie ta sama spirala w innym kolorze —
własne wnętrze, serce, obręcz i korona, obracające się z różną prędkością; materia i cienkie pierścienie
zbiegają się do środka (wir wciąga), przy pochłonięciu obręcz błyska. Horyzont — czarna dziura z pierścieniem
fotonowym; Cyjan — obwody i przesłona; Gorący Róż — plazma z segmentami energii; Toksyczna Zieleń — kipiąca
maź z bąblami; Ultrafiolet — galaktyka z orbitą; Neonowe Złoto — słońce z rozbłyskami; Biała Plazma — burza
z wyładowaniami; Aurora Finału — wstęgi zorzy; Kryształ — szlifowana przesłona z odłamkami; Pryzmat — rozszczepione
światło. Większy wir wciąga mocniej (płynnie, bez progów). To wyłącznie wygląd: promień, zasięg, tempo
i punktacja są takie same dla każdej skórki. Rywale noszą te same wyglądy w swoich kolorach.
**Malowane wiry (GG-HOLE-RASTER-01 i -02):** wszystkie dziesięć wyglądów jest malowanych z bitmap (dysk, serce,
obręcz, korona); pomysł, kolor, prędkości obrotu i rozmiary bez zmian. Gracz ma oryginalne barwy, rywal tę samą
bitmapę w swoim kolorze. Biała Plazma, Aurora Finału i Pryzmat są wielobarwne i nosi je tylko gracz: nigdy nie są
przebarwiane. Zanim obrazy się wczytają — albo gdy się nie wczytają — cały wir jest rysowany jak dotąd.
**Lustrzane wiry (GG-UX-03, decyzja właścicielki):** rysunek każdej warstwy jest odbity lustrzanie (lewo ↔ prawo)
już w pamięci podręcznej sprite'a, a potem obracany o ten sam kąt co wcześniej — kierunki i prędkości obrotu
(`look.spin`), kolory, promienie, hitboxy, pochłanianie, smugi, dysk akrecyjny i cząstki bez zmian. Ramiona
większości warstw „ciągną się” teraz za obrotem, jak w lejku czy galaktyce (pomiar: `qa/ux3.mjs` V3).

## 1. Premisa i ton

> Glitch skaził Neonowe Miasto — latarnie, auta i wieżowce zamieniły się w
> zepsuty kod. Ty sterujesz żywym wirem, który pochłania skażone miasto,
> a NELA, sztuczna inteligencja miasta, przerabia tę energię i odbudowuje
> centrum (Core City).

- Pochłanianie = oczyszczanie; energia z rund Areny odbudowuje Core City,
  misje kampanii odzyskują dzielnice. NELA przedstawia się w M01
  (v22: samouczka już nie ma).
- **NELA jest postacią (v14)**: awatar (soczewka SI w heksagonie,
  `NELA_AVATAR`), różowy dymek z podpisem „NELA” i krótki sygnał dźwiękowy
  (`SoundEngine.nela()`). Mówi: w odprawie misji, na starcie misji (dymek
  w grze), w wyniku misji i w historii każdej dzielnicy (`DISTRICT_STORY`,
  także w świętowaniu nowej dzielnicy). Szare kursywy z v13 nikt nie
  zauważał.
- **Gracz jest zawsze adresowany neutralnie płciowo**: czas teraźniejszy
  („rośniesz”), tryb rozkazujący, albo podmiotem jest wir/dziura („Twój wir
  urósł”). Żadnych form „urosłaś/urosłeś”, „gotowa/gotowy”
  (`qa/design.mjs` pilnuje listy zakazanych form).
- Polski interfejs bez angielskiego żargonu. Kategorie Warsztatu: **Wir**
  (wygląd dziury), **Smuga** (ślad za wirem w ruchu), **Efekt pochłaniania** (kształt cząstek), **Finisz** (dekoracja banera)
  (kolor wielkiego finału). Marki zostają: GLITCH GULP, Core City, COMBO,
  GRAJ 2:00, LVL (tylko dla Core City — poziom gracza to „POZIOM”).
- Miejsca w zdaniach: „2. miejsce”, nie „#2” (wyjątek: zwarte tabele HUD).

## 1a. Dwa niezależne tryby (v22 „Dwa tryby”)

Arena (GRAJ 2:00, Wyzwanie dnia, wyzwania znajomych) i Dzielnice
(kampania, 240 misji) to **dwa osobne tryby**, oba dostępne od pierwszego
uruchomienia, bez wzajemnych blokad i **bez limitu grania** (energii nie
ma od v22 — kolejne rundy i próby misji startują od razu).

| | Arena | Dzielnice |
|---|---|---|
| Progresja | Core City LVL 1–12 (+%): Centrum LVL 1–6 z nagrodami kosmetycznymi, Drugi brzeg LVL 7–12 (CITY-2), rosnąca trudność rywali (od liczby rund), pacer | 12 dzielnic, gwiazdki, Skrzynie gwiazd, nowe dzielnice i ich utwory |
| Rozmiary T1–T6 | tylko z wielkości wiru w rundzie; cały bestiariusz od 1. rundy | tylko z jednostek wzrostu w misji |
| Odblokowania | **Wyzwania** po 3 rundach Areny | **wzmocnienia** po M04 (+ po jednym w prezencie) |
| Ulepszenia | **brak** (PX02 D+: nic, co zmienia rundę, nie jest na sprzedaż; wiry to sam wygląd) | wzmocnienia misji, pożyczka NELI |
| Nagrody | monety, XP, Core City, co 3. runda +2 pryzmaty, rekord dnia | monety za misję, XP, Skrzynie gwiazd (monety, pryzmaty, wzmocnienie) |

- Wspólne są tylko: **portfel** (monety, pryzmaty — oba tryby je
  zarabiają i wydają; żaden nie wymaga waluty zdobywanej tylko w drugim —
  sprawdza bot: 6 misji opłaca wzmocnienie, 3 rundy Areny pierwszy Wir),
  **wygląd wiru** (Warsztat), poziom konta (XP z obu trybów, nic nie
  blokuje) i ustawienia.
- **PX02 D+ (decyzja właścicielki, 2026-10-17): „W Arenie liczy się to, jak
  grasz. Monety kupują wygląd i wzmocnienia misji”.** Wiry nie dają
  żadnego bonusu (prędkość, combo, magnes, XP, monety, start, punkty,
  wzrost — wszystkie usunięte, także Kryształ i Pryzmat z Core City); przed
  rundą Areny nie ma ekranu dodatków (Tarcza / Magnes / Turbo start za
  monety), a po przegranej nie ma Turbo za monety ani za reklamę — także w
  Wyzwaniu dnia i wyzwaniach znajomych. GRAJ, ZAGRAJ JESZCZE RAZ i rewanż
  startują od razu. Jedyny przepływ między trybami to **świadomy zakup**:
  monety z Areny mogą opłacić wzmocnienie misji w odprawie (jawny,
  zaakceptowany wyjątek, `ARENA_DISTRICT_CONTRACT.md`); w drugą stronę nic
  nie płynie — postęp, nagrody i zakupy Dzielnic nie zmieniają Areny.
- **Jednorazowy zwrot (D+, `settleLooksOnly()`):** zapis sprzed D+, który
  ma płatne wiry z dawnym bonusem, dostaje raz ich cenę z cennika z tamtego
  czasu (Cyjan 100, Gorący Róż 220, Toksyczna Zieleń 450, Ultrafiolet 800,
  Neonowe Złoto 1300, Biała Plazma 2000 — komplet 4870; nowe ceny z
  BALANCE-1 nie zmieniają zwrotu, `LOOKS_ONLY_REFUND`). Wiry zostają (posiadane i
  założone). Kryształ i Pryzmat (nagrody Core City) tracą bonus bez zwrotu;
  Horyzont (dawniej Tęcza) i Aurora nigdy go nie miały. Zwrot i znacznik `economy.looksOnly`
  trafiają do zapisu w tym samym `saveGame()` (oryginał najpierw pod
  `.bak`); przy zablokowanym zapisie (`SAVE_GUARD`) zwrotu nie ma, a przy
  nieudanym zapisie jest cofany w pamięci (następne uruchomienie próbuje
  ponownie). Karta „Wiry są teraz tylko wyglądem” z kwotą pokazuje się raz,
  tylko po udanym zapisie — i dopiero gdy zapisze się też jej znacznik
  „widziane” (inaczej wraca przy następnym uruchomieniu). Nowy profil rodzi się rozliczony, więc wir
  kupiony po D+ nigdy nie dostaje zwrotu; wir kupiony w sesji, w której
  linia zapisu nie była jeszcze rozliczona (zapis zablokowany albo
  nieudany), trafia do `economy.boughtAfter` i też go nie dostaje.
- **Warsztat** otwiera się po 2 rundach Areny **albo** po misji M02 — co
  pierwsze; odblokowanie nigdy się nie cofa (`CONFIG.unlockGates`).
- Postęp kampanii nie zmienia Areny (mapa, rywale, trudność, obiekty —
  wcześniej Arena pokazywała tylko typy „odkryte” w misjach), a postęp
  Areny nie zmienia misji (limity, start, plansza). Wir „Aurora Finału”
  (nagroda za M24) jest trofeum — jak każdy wir, sam wygląd.
- **Pierwsze uruchomienie:** ekran powitalny z jednym GRAJ → od razu runda
  Areny (z linkiem wyzwania — ta runda). Po niej pojawia się nawigacja.
- **Drabina trzech rund (FTUE-1, wariant D, `CONFIG.ftue`):** wynik
  pierwszej Areny nie pokazuje żadnej karty ani reklamy „×2 MONET” (nagroda
  bez zmian, „WYZWIJ ZNAJOMEGO” wypełnia rząd; po rundzie opuszczonej
  w pauzie bez reklamy jest pierwszy *ukończony* wynik); główny przycisk to
  ZAGRAJ JESZCZE RAZ — od razu druga runda, bez Miasta i Dzielnic. Po 2.
  rundzie karta „WARSZTAT”, po 3. — „WYZWANIA”; każda czeka, aż skończy się
  animacja wyniku (2,4 s), i nie pojawia się, jeśli gracz zdążył już
  przejść dalej (zostaje plakietka NOWE na zakładce). Kampania nie ma już
  karty nad wynikiem: od 3. rundy Areny Miasto przedstawia ją na swoim
  kafelku kampanii („DRUGI TRYB · OTWARTY · Kampania: 240 misji · 12 dzielnic ·
  otwarte od początku”, zielona plakietka TRYB 2 — także na zakładce Dzielnice;
  UX-FIX-A: nie różowe NOWE, bo tryb był dostępny od początku) — bez okna, GRAJ
  zostaje nad nim. Dotknięcie kafelka otwiera Dzielnice. Kto już poznał kampanię
  (wizyta w Dzielnicach, rozpoczęta lub ukończona misja, wstęp z poprzedniej
  wersji w `save.unlocks.announced`), nie widzi wstępu. Dzielnice są dostępne od
  pierwszej rundy jak dotąd; progi odblokowań bez zmian. **UX-FIX-A:** kafelek
  od 1. rundy ma nadtytuł „KAMPANIA · <dzielnica>”, a dopóki gracz nie poznał
  kampanii, jego ostatnia linia brzmi „Drugi tryb: misje z celami · otwarty”
  (potem cel misji). Wynik Areny, gdy linia „NASTĘPNA RUNDA” byłaby pusta (brak
  bliskiego odblokowania i nagrody Core City), od 3. rundy mówi „DRUGI TRYB ·
  OTWARTY · Dzielnice: 240 misji z celami · wejdź z Miasta” — do pierwszej
  wizyty w Dzielnicach (ten sam znacznik `kampania`, bez nowego pola).
- **Pierwsza runda uczy, nie samouczek (`CONFIG.coach`,
  `updateArenaCoach()`):** podpowiedź pojawia się tylko wtedy, gdy gracz
  się waha, i znika na zawsze, gdy pokaże umiejętność (`save.coach`):
  brak sterowania przez 1,6 s → „Przeciągnij palcem…” (mysz / kciuk —
  własny tekst; zostaje, dopóki wir nie ruszy); 4 s sterowania bez kęsa →
  „Najeżdżaj na świecące fragmenty…”; mniejszy rywal na ekranie przez 2 s
  (po 12 s rundy) → „Ten rywal jest mniejszy…”; pierwsze pochłonięcie
  przez większy wir → zasada o większych rywalach (raz). Kto gra od razu,
  nie widzi nic. Za duży obiekt objaśnia „ZA DUŻE · URÓŚNIJ DO Tn”.
- **Pierwsze 5 minut (FTUE-3, `CONFIG.ftue.firstRoundEvolution` /
  `coreHookRounds`):** pierwsza runda Areny (bez ukończonej rundy; nie
  Wyzwanie dnia ani wyzwanie znajomego) ma **dwa wybory kart Ewolucji
  w ustalonych oknach** (R4-02, decyzja właścicielki 2026-11-08; FTUE-3
  z 2026-10-25 zostawiało tę rundę bez kart, bo w starym rytmie
  zatrzymywały ją dwa razy w 6–32 s): pierwszy przy 25–30 s gry, drugi
  przy 60–65 s. Każdy czeka na swój rozmiar (promień 46 / 66) i przychodzi
  przy kęsie, gdy minie początek okna, a najpóźniej na jego końcu —
  także gdy wir jest mniejszy. Pierwsza oferta ma nagłówek „NOWOŚĆ ·
  EWOLUCJA”. Wybór zatrzymuje rundę, więc 2:00 gry zostaje w całości.
  Od 2. rundy karty przychodzą przy rozmiarach jak dotąd. Runda opuszczona
  w pauzie nie jest ukończona, więc następna nadal jest „pierwsza”. **Każdy wynik
  Areny mówi, co da następna runda** (`nextRoundHook()`, linia pod
  rozmiarem i miejscem, bez okna i bez dodatkowego dotknięcia): po 1.
  rundzie „NASTĘPNA RUNDA · Odblokujesz Warsztat · nowy wygląd wiru”, po
  2. — „… Wyzwania · nowa mapa każdego dnia” (Warsztat otwarty misją M02
  → od razu Wyzwania, „ZA 2 RUNDY”), potem nagroda Core City, jeśli
  zwykła runda doprowadzi do niej w ≤ 2 rundach („ZA 2 RUNDY · Nagroda
  Core City: Smuga „Impuls””); dalej nic. Obietnica zawsze się spełnia
  (progi i przyrost Core City liczone tak jak w grze; podium i rekord
  tylko przyspieszają). Progi, nagrody, karty FTUE-1 i długość rund bez
  zmian (2:00 — analiza FTUE-3: 3. runda startuje ok. 4:16).

## 2. Pętla rdzenia (Arena, GRAJ 2:00)

- Runda 120 s, gracz + 5 rywali na świecie 3000×3000 (siatka 8×8 kwartałów
  Neonowego Miasta, 6 dzielnic). Wygrywa **najwyższy wynik** (`rankHoles()`),
  rozmiar jest tylko dogrywką.
- **Pierwsze sekundy (v13):** 170 fragmentów + 40 kapsuł; 10 „ścieżek
  energii” po 8 fragmentów wzdłuż pasów ruchu (`layStreetTrails()`, combo ×8
  na start) i „uczta” wokół startu każdej dziury — 10 fragmentów na spirali
  + 2 kapsuły (`layStarterFeasts()`). Połowa zjedzonych fragmentów odradza
  się na jezdniach. Cel zmierzony botem „casual”: pierwszy kęs < 1 s,
  ≥ 12 kęsów w 10 s (było: 1,1 s i 7).
- **Wzrost:** wspólne jednostki wzrostu (`CONFIG.growth`): progi
  rozmiaru T2–T6 przy 6/22/50/100/180 jednostkach = promień 30/46/66/90/118.
  **Świadoma różnica Arena ↔ Kampania (GG-SIZE-CONSISTENCY-01):** oba tryby przekraczają każdy tier po tych samych
  jednostkach i mają te same promienie progów, ale wewnątrz tieru Arena (i Wyzwanie dnia) rośnie wolniej i na progu robi
  skok wzrostu (`arenaRadiusForUnits()`, opis niżej), a Kampania zostaje na liniowej krzywej `radiusForUnits()`.
  Fragment 1 jedn., kapsuła 3, element uliczny 3, pojazd 6, budowla T4 16,
  ciężki pojazd T5 24, wieża T6 40. Obiekt jest jadalny dopiero od swojego
  rozmiaru (bez warunku proporcji); najechanie na za duży obiekt pokazuje
  „ZA DUŻE · URÓŚNIJ DO Tn” (`lockedBump()`, z limitem częstotliwości).
  Maks. promień 480.
- **Punkty:** wartość obiektu × combo (okno 1,8 s, +0,15 za kęs, maks. ×3)
  × SZAŁ ×2. Zjedzenie rywala: 2× jego promień × combo. Bycie zjedzonym:
  powrót do rozmiaru startowego, wynik zostaje, 2 s ochrony.
- **Bezpieczny respawn rywala (ARENA-FIX-1, `CONFIG.arena.respawn`):** zjedzony rywal wraca od razu
  (rozmiar startowy, losowe miejsce, 2 s ochrony — bez zmian), ale nigdy w zasięgu gracza: środek
  co najmniej `r_gracza·√2 + r_rywala + 160` jednostek świata od środka gracza (√2·r to najdalszy
  zasięg pochłaniania gracza przy krawędzi, `edgeReach()`; 160 ≈ sekunda jazdy startowego wiru).
  Do 24 losowań; gdy żadne miejsce nie jest bezpieczne, rywal czeka poza planszą (bez kolizji,
  nagród i rysowania, z miejscem w rankingu) i co 0,5 s próbuje ponownie wobec aktualnej pozycji
  i rozmiaru gracza. Nigdy awaryjnie na graczu. Rozstawienie na starcie rundy bez zmian.
- **Obiekty nie powstają na sobie (GG-OBJECTS-FIX-03 + REVIEW-01, `settleSpawn()`):** przy
  pojawieniu się obiekt musi zachować dwa odstępy od każdego żywego obiektu: (1) ślad = koło trafienia
  (promień r), odstęp `SPAWN_GAP` = 6; (2) obraz = prostokąt nieprzezroczystej sylwetki bitmapy
  (`SPAWN_VIEW`, zmierzony z zatwierdzonych bitmap 3 px, alfa > 64, w jednostkach r) razem z obręczą
  podstawy, powiększony o oddech i podskok, odstęp `SPAWN_VIEW_GAP` = 3. Mniejszy obiekt rysuje się
  zawsze na większym (DEVICE-QA-1), więc bez (2) wyglądałby jak postawiony na nim. Przy spawnie nie ma
  więc ani kolizji, ani zachodzenia obrazów (także naturalnego 2.5D — to może pojawić się dopiero, gdy
  coś się przesunie, np. Magnes). Dotyczy T1–T6 na starcie rundy (`separateObjects()`: najpierw ścieżki
  fragmentów, potem uczty startowe, potem reszta od największych), Daily (podgląd = prawdziwy układ),
  respawnu w trakcie gry, Złotego Rdzenia i Burzy portali. Zajęte miejsce przesuwa się do najbliższego
  wolnego (stała spirala, potem kwadratowe pierścienie od miejsca losowania) — bez losowania (strumień
  seeda bez zmian; ten sam seed = ten sam układ), w obrębie dotychczasowego obszaru spawnu. Fragment
  ścieżki, który trafił na inną ścieżkę (dwie wylosowane na tym samym pasie), idzie najpierw na drugi
  pas tej samej jezdni, potem przesuwa się wzdłuż pasa — zostaje na jezdni. Gdy wolnego miejsca nie ma
  wcale (tylko przy przepełnionej planszy; przy gęstości gry nawet ×6 wszystko się mieści), obiekt
  **czeka poza planszą** (`waitingObjects`, co 0,5 s jeden próbuje ponownie) — nigdy nie trafia na
  inny i nigdy nie jest usuwany; Złoty Rdzeń bez miejsca przesuwa się o 1 s. Liczba obiektów,
  promienie, hitboxy, progi i ekonomia bez zmian.
- **Wygląd T1 (GG-OBJECTS-FIX-03):** bitmapy fragmentu i kapsuły są bezstratne (WebP VP8L);
  pod nimi cyjanowa obręcz z ciemnym obrysem, miękkim cieniem i lekką poświatą (czytelna na jasnej
  i ciemnej podłodze), a puls T1 to ±7% skali (inne obiekty ±3%) w tej samej fazie i tempie
  (3 rad/s) plus jaśnienie obręczy 0,5→1. Bez `shadowBlur`; wektor (gfx 0) bez zmian.
- **Skala obrazu obiektów Areny i znacznik blokady (GG-OBJECTS-SCALE-FIX-01, wariant C):** jadalność obiektu
  T2–T6 to próg tieru wiru, więc tuż przed progiem i tuż po nim obiekt wygląda tak samo — sama wielkość obrazu nie może
  powiedzieć „jeszcze nie”. Dwie części: (1) **skala** `OBJECT_VIEW_SCALE`: postrzegany promień obrazu (średnia geometryczna
  połowy dłuższego boku sylwetki i promienia równoważnego powierzchni) = promień obiektu r (pasmo 0,97–1,06 r, nie mniej niż ×1,
  najwyżej ×1,45; `qa/objscale1.mjs`). Bitmapy były optycznie lżejsze niż r (0,70–0,94 r); teraz ×1,07–1,44, wektor (gfx 0)
  ×1,00–1,24. Obraz rośnie wokół środka hitboxa razem z podstawą; pierścień „mogę zjeść” jak dotąd (r + 3). (2) **znacznik
  blokady** (`LOCK_BADGE`, `Game.lockBadgeTargets()/drawLockBadges()`): zablokowany obiekt (`holeCanEat()` = fałsz, ta sama
  bramka co jedzenie, z +1 tierem SZAŁU) przy wirze pokazuje przy obrazie plakietkę — kłódka i wymagany tier („T3”). Wysokość
  21 px ekranu przy każdym zoomie (17 px było za małe na telefonie); nieprzezroczyste ciemne tło z ciemną obwódką (czytelne na
  jasnych i neonowych podłogach), brzeg w kolorze tieru, kłódka i napis w jaśniejszym odcieniu tego koloru. Pojawia się, zanim
  narysowana krawędź wiru (~1,16 R) dotknie obrazu: gdy odstęp krawędzi < max(0,7 R, 32 px ekranu), z wygaszeniem na zewnętrznych
  35%; najwyżej 4 najbliższe obiekty, nigdy na całej mapie; nie, gdy wisi napis „ZA DUŻE” (`lockedBump()`). Miejsce
  (`Game.lockBadgePlacements()`): nad obrazem, a gdy tam nie wolno — pod nim, potem obok (od strony z dala od wiru); nigdy na
  narysowanym wirze, panelu HUD, minimapie, obrazie innego oznaczonego obiektu ani innej plakietce, zawsze w bezpiecznym obszarze
  ekranu; brak miejsca = brak plakietki w tej klatce (napis „ZA DUŻE” i tak pojawi się przy kontakcie). Jadalny obiekt nie ma
  plakietki, ma pierścień (od GG-OBJ-CONTRAST-01 na bitmapach: jasny rant). Obejmuje też mały portal T4 (Burza portali). Plakietka to jedna płócienna kopia na tier w cache,
  jedno `drawImage`. Tylko Arena/Wyzwanie dnia (`render()`; Kampania ma własny renderer).
  Zasięg jedzenia (poza fragmentem T1 gracza — patrz V2g niżej), progi, hitboxy, wygląd T1, Złoty Rdzeń, Kampania, menu bez zmian. Reguła spawnu „obraz nie na obrazie” liczy obraz
  w nowej skali (RNG, liczba i rodzaje obiektów, promienie bez zmian). Wariant A (obraz = 0,88 wiru przy progu, ×1,21–2,0)
  odrzucony: obrazy daleko poza hitboxem i +38% czasu klatki w gęstej scenie telefonu.
- **Równa jezdnia i Dzielnice w wyglądzie Areny (GG-ROAD-CAMPAIGN-RASTER-01, tylko wygląd):** na podłodze rundy (Arena,
  Wyzwanie dnia, misje Dzielnic) jezdnia ma jeden odcień od krawężnika do krawężnika — bez ciemnych 9-pikselowych poboczy i bez cienia
  kwartału padającego na jezdnię (przy malowanych działkach składały się w czarne prostokąty pod płytą każdego skrzyżowania i ciemny pas
  na wschód i południe od kwartału); pasy, przejścia, płyty skrzyżowań z mosiężnym pierścieniem, krawężnik i jego ścianka zostają.
  Odcień jezdni jest ciemniejszy niż dawny (`#06090f` zamiast `#0e1622`), żeby obiekty leżące na jezdni miały kontrast krawędzi
  co najmniej jak przed zmianą (decyzja właścicielki, runda 2). Scena powitalna i menu mają tę samą równą jezdnię; ich działki
  (bez przygaszenia, z cieniem stopnia) bez zmian. Misje wszystkich 12 dzielnic mają malowane działki podłogi swojej dzielnicy
  (Rozdział II — podłogi Rozdziału I: Tunele Metra → Rdzeń, Nocny Bazar → Plac, Fabryka Pikseli → Port, Zatoka Hologramów → Galeria,
  Wiszące Ogrody → Park, Chmura Danych → Dachy); działka wybiera teksturę z numeru kwartału (bez losowania, sąsiedzi obok siebie różni),
  do czasu dekodowania rysuje się wektorowo. Obiekty 20 z 21 rodzajów z bitmapami (T1–T6) rysują się w misjach bitmapą z konturem jak
  w Arenie (jasny rant, gdy wir może je zjeść teraz) i w tej samej wielkości co dotychczasowy wektor (postrzegany rozmiar ±1%);
  bossowie, landmarki misji, obiekty specjalne misji (Mostek, Zasilacz, Lustro, konwój, złoty bajt, znaki misji) zostają wektorowe.
  Przygaszenie malowanych działek jak w Arenie. Promienie, hitboxy, zasady jedzenia, układ misji i RNG bez zmian.
- **Kontrast obiektów Areny (GG-OBJ-CONTRAST-01, tylko wygląd; Arena i Wyzwanie dnia):** malowane działki były jasne i w tych
  samych neonach co obiekty (różowa skrzynia znikała na różowej działce). Wybrany zestaw: **mocno** (decyzja właścicielki
  2026-12-04, po porównaniu z „delikatnie” i „średnio”). (T) Każda malowana działka Areny (Plac, Dachy, Port, Park, Galeria, Rdzeń)
  jest przy malowaniu kawałka podłogi raz przygaszona ku nocnemu granatowi (42%) i w 55% odbarwiona (jasność pikseli zostaje);
  jezdnie, chodniki, krawężniki, latarnie, napisy dzielnic i pierścienie Rdzenia bez zmian. (O) Obiekt-bitmapa ma ciemny kontur
  przy sylwetce. (J) Obiekt, który wir gracza może zjeść teraz (ta sama bramka co jedzenie, z SZAŁEM), ma dodatkowo jasny rant na
  zewnątrz konturu — w kolorze klasy rozjaśnionym ku bieli (barwa klasy zostaje, jasność odcina go od działki w tym samym kolorze);
  za duży — sam ciemny kontur. Rant zastępuje pulsujący pierścień „mogę zjeść” na obiektach-bitmapach (jeden znak, nie dwa);
  pierścień zostaje na wyglądzie wektorowym (gfx 0, bitmapa jeszcze niezdekodowana). Plakietka blokady bez zmian. Na małych oknach
  (zestaw bitmap 2 px) kontur ma co najmniej 4 px bitmapy (2 jednostki świata), rant 3 px (1,5 jednostki); w oknie CrazyGames
  800×450 to ok. 1 px ekranu, więc zysk jest tam mały (kontrast krawędzi jadalnych 45 → 51, na komputerze 33 → 183). **Kontury są gotowe w plikach gry**
  (decyzja właścicielki A, runda 5, 2026-12-07): obie kopie każdej bitmapy — „jadalna” (kontur + rant) i „za duża” (sam kontur) —
  powstają raz przy budowie (`tools/build-object-contrast.mjs`, ten sam algorytm co w rundzie 4) i leżą w `objects-contrast-2.js` /
  `-3.js`; przeglądarka tylko je dekoduje, jak wcześniej same bitmapy (na żądanie w pierwszej rundzie Areny, T1–T6 co kilkadziesiąt ms),
  i nie liczy nic — ani w menu, ani w rundzie, ani przy zmianie zestawu 3 px → 2 px. Menu nie ładuje żadnej bitmapy (jak w bazie).
  Wygląd i rozmiar bez zmian względem rundy 4 (T1 zapisane bezstratnie, reszta WebP 0,85 od rundy 6 — kontur nie rozmywa się). Dekodowana jest tylko kopia, którą
  obiekt właśnie pokazuje (jadalna albo za duża); druga dopiero, gdy jest potrzebna (np. przy odblokowaniu — do tego czasu, przez kilka
  klatek, obiekt zostaje przy kopii „za duża”). Obiekt za duży nigdy nie dostaje jasnego rantu: dopóki jego kopia „za duża” się nie
  zdekoduje, rysuje się wektorowo; gdy rozgrzewka trwa w czasie SZAŁU (np. po zmianie zestawu), gra z góry dekoduje kopie „za duża” obiektów odblokowanych SZAŁEM, więc po jego końcu
  od razu wracają do samego konturu; w innym razie mogą przez chwilę dekodowania rysować się wektorowo (nigdy z jasnym rantem). Przygaszenie działek i brak pasa „stopnia” dotyczą tylko podłogi rundy (Arena, Wyzwanie dnia);
  scena powitalna i menu wyglądają jak w bazie. Malowane działki Areny nie mają już ciemnego pasa „stopnia” u góry i z lewej (zostaje na
  działkach wektorowych: zapas przed dekodowaniem, scena powitalna; gfx 0 w Arenie i Wyzwaniu dnia rysuje teksturę 512, więc ma przygaszone tło bez pasa „stopnia”, jak wyższa jakość). Do czasu
  zdekodowania obiekt rysuje się wektorowo, jak w bazie. **Kontur jest wliczony w rozmiar** (decyzja właścicielki, runda 3; miary z rundy 4): obiekt jadalny (kontur + rant)
  ma postrzegany rozmiar P (miara SCALE-FIX) równy grafice bez obrysu (±2%, T1 też); obiekt za duży (sam kontur) ma dłuższy bok L
  równy grafice razem z jej miękką krawędzią (do 3% dłuższy niż sam nieprzezroczysty obrys), więc nigdy nie wygląda na krótszy od
  grafiki ani na mniejszy od wiru (L/dysk 1,01–1,11, sama grafika 0,99–1,08). Grafika w środku jest odpowiednio mniejsza (zestaw 3 px:
  jadalne ×0,69–0,90, za duże ×0,84–0,97), więc przy odblokowaniu grafika w środku maleje o 6–21% (k jadalne / k za duże ×0,79–0,94;
  najwięcej latarnia, fragment, kapsuła), a cały obiekt z dłuższego boku przechodzi na rozmiar P. Szerokości konturu i rantu na
  ekranie zostają jak w „mocno” (kopia ma je szersze o 1/skala); wyjątek: bardzo mały obiekt (T1 na zestawie 2 px), którego grafika
  zmalałaby poniżej ×0,7 — tam kontur jest węższy albo bez poszerzenia. Przy odblokowaniu obiekt z obrysem ma 0,80–0,92 dysku wiru
  (sama grafika 0,86–0,94). Cienkie obiekty (latarnia, węzeł, ławka) są przez kontur grubsze, więc jadalne mają dłuższy bok do ~13%
  krótszy niż sama grafika.
  Hitbox, promienie, zasięg i jedzenie bez zmian. Siły podłogi w stałej `OBJECT_CONTRAST` (`game.js`), szerokości konturu i rantu w `EDGE` narzędzia
  `tools/build-object-contrast.mjs` (zmiana = przebudowa kopii); bez przełącznika dla gracza.
  Kampania, menu, gfx 0 (obiekty wektorowe, bez konturów; tło gfx 0 w Arenie — jak wyżej) bez zmian.
- **Skok wzrostu i rozmiary obiektów Areny (GG-SIZE-CONSISTENCY-01, wariant B; Arena i Wyzwanie dnia):** jadalność T2–T6 to
  próg tieru, a wewnątrz tieru wir rósł ×1,31–1,67 — przez 13–84% tieru wyglądał na większy od obiektów, których jeszcze nie
  mógł zjeść (wir rysuje nieprzezroczysty dysk do 1,07 R). Teraz:
  (1) **krzywa ze skokiem** (`CONFIG.arena.growthJump` 1,15, `growthJumpMs` 300): wewnątrz tieru promień dochodzi do R_m/1,15
  (26,1 / 40 / 57,4 / 78,3 / 102,6), a jednostka, która przekracza próg, daje skok do R_m (30 / 46 / 66 / 90 / 118). Te same
  jednostki odblokowują każdy tier. Skok jest fizyczny: sam promień rośnie przez 300 ms (`Hole.arenaGrowTo()/stepSurge()`), więc
  zasięg pochłaniania, tier, odblokowanie obiektów i baner tieru przychodzą dopiero, gdy wir naprawdę osiągnie próg; narysowany
  wir nigdy nie jest mniejszy od fizycznego. Zjedzony w trakcie skoku wraca do rozmiaru startowego (skok porzucony). Za T6 —
  liniowo jak dotąd.
  (2) **promień obiektu według rodzaju** (`ARENA_KIND_RADIUS`; losowanie z `TIERS` zostaje, więc strumień seeda bez zmian):
  każdy rodzaj T2–T6 w paśmie „dłuższa półoś obrazu L ≥ dysk wiru tuż przed skokiem” i „L ≤ 0,95 dysku przy odblokowaniu”:
  ławka 25, kiosk 27, skrzynia 26, latarnia 18, drzewo 26, znacznik 22; samochód 35, węzeł 33, pylon 32; pawilon 54,
  billboard 56, magazyn 54, landmark 52; autobus 73, tramwaj 68, ciężarówka 72; wieżowiec 94, maszt 85, kopuła 98 (rodzaje
  już w paśmie bez zmian). Te same zatwierdzone bitmapy, skalowane do promienia. Zablokowany obiekt nigdy nie jest krótszy od
  wiru, po odblokowaniu mieści się w nim (L = 0,87–0,95 dysku). Płaskie obiekty (autobus, tramwaj, ciężarówka, kopuła)
  pozostają niższe od dysku w krótszej osi.
  (3) **rywale bez przewagi:** zjedzony rywal daje tyle jednostek, co na liniowej krzywej (jego pole dodane na `radiusForUnits()`
  i odczytane jako jednostki); start rywala (`botStartRadius`) liczony w jednostkach, więc żaden nie startuje w luce skoku.
  Wzór punktów (2× promień rywala × combo), nagrody i wartości bez zmian. Równy rywal staje się jadalny tuż po moim skoku
  (×1,16 > 1,15) — zgodnie z zasadą „wygląda na mniejszego = da się zjeść”.
  Zmierzone (`qa/sizecons1.mjs`, 100 rund × 2 profile, bot „casual”): tiery osiągane w tym samym czasie (+0–9%), rozmiar po
  60 i 120 s jak dotąd, najlepszy rywal ±5%, wygrane ±1 pkt; wydajność bez zmian. Kampania, menu i scena powitalna bez zmian.
  Zadanie dnia „Urośnij do rozmiaru T5” (id `reach_size_60`, próg R 90) zalicza się przy tym samym progu T5.
- **Rywal-pacer (v13, `CONFIG.rival`):** pierwszy bot jedzie po krzywej
  „par” = mediana 5 ostatnich ukończonych rund gracza (2600, dopóki nie ma
  3 rund; w Wyzwaniu dnia i wyzwaniach znajomych zawsze 2600) ×
  0,72–1,05 wg trudności × (czas)^1,5, ale nigdy niżej niż 70–90% bieżącego
  wyniku gracza. Pod krzywą je z dalszego zasięgu, a jego kęsy liczą się
  do ×8 (wzrost do ×2); nad krzywą — od ×0,35. Efekt: zamiast wygranej
  o 20 000 pkt albo 5. miejsca jest wyścig. Banery: „X PROWADZI” (gdy
  tracisz prowadzenie), „PROWADZISZ!”, „AWANS NA N. MIEJSCE”, w ostatnich 15 s
  „BRAKUJE N PKT do 1. miejsca”.
- **Trudność kariery (`CONFIG.difficulty`):** t = 0 przez 3 pierwsze rundy,
  liniowo do 1 przy 24. rundzie (boty: start r 15→24, prędkość 0,78→1,12,
  polowanie na gracza z 0→560 px, pasywny wzrost). 2,5 s ochrony na starcie
  rundy, rywale startują ≥ 500 px od gracza. „Godzina szczytu” (szybsi rywale, 35% rund) nigdy przy t = 0.
  Ostatnie 40 s: rywale +10% prędkości.
- **Zasięg pochłaniania fragmentu T1 przez gracza (GG-OBJECTS-SCALE-FIX-01, V2g — decyzja właścicielki i GPT):**
  w Arenie/Wyzwaniu dnia obiekt jest pochłaniany, gdy jego środek jest bliżej środka wiru niż 0,85 R. Wir jest jednak
  rysowany do ~1,16 R, więc fragment 0,85–1,16 R od toru chował się pod brzegiem i wyjeżdżał niezjedzony („kryształek w
  Porcie Syntez”). Teraz **fragment T1 i tylko wir gracza** mają 1,0 R (`CONFIG.arena.fragmentReach` = [1,0, 0, tylko gracz],
  `handleObjectEating()`): fragment, którego środek wszedł pod korpus wiru, zostaje zjedzony. Rywale zostają przy 0,85 R
  (ten sam zasięg dla nich przyspieszał ich wzrost: najlepszy rywal +16–20% punktów w symulacjach), tak jak `edgeReach()`
  dotyczy tylko gracza. Kapsuła, Złoty Rdzeń, portal i T2–T6 bez zmian (0,85 R); SZAŁ (0,85 × 1,35 R) nadal wygrywa;
  Kampania ma własne jedzenie (`handleCampaignEating()`) — bez zmian. Nagroda za fragment, wzrost, progi, ekonomia, zapis
  bez zmian. Fragment w pasie 1,0–1,16 R (pod zewnętrzną poświatą) nadal nie jest zjadany. Wpływ (bot casual, 2 × 40 rund):
  fragmenty gracza +4…7%, wynik −1…+3%, czas do T4 nowego gracza 17,4 → 15,7 s, T2/T3 bez zmian — w szumie między
  seedami. `qa/objscale1.mjs` SF-SOURCE-v2g / SF-EAT-*.
- **Krawędź miasta (FTUE-3, `edgeReach()`, `CONFIG.arena.edgeReachSlack`):**
  środek wiru zatrzymuje się o promień od brzegu miasta, więc duży wir nie
  sięgał tego, co leżało między nim a brzegiem — mniejszy rywal albo
  fragment w rogu był nie do zjedzenia („narożny azyl”; bot „casual”
  tracił na taki pościg 35–47 s pierwszej rundy i spadał z podium). Wir
  **gracza** dociśnięty do brzegu (środek ≤ ¼ promienia od najbliższego
  punktu, do którego może dojechać) wciąga też to, co leży w tym pasie.
  Boty bez zmian (mały gracz w rogu nadal jest przed nimi bezpieczny);
  zasady rozmiaru (1,15× przy rywalach, progi T przy obiektach) bez zmian.
- **Rywal podobnej wielkości (DEVICE-QA-1):** w pasie 1,15× żaden z dwóch
  wirów nie zje drugiego. Taki rywal blisko gracza ma szary przerywany
  okrąg na swojej prawdziwej krawędzi (ozdoby obręczy, np. kolce „słońca”,
  sięgają dalej), a zetknięcie pokazuje „PODOBNY ROZMIAR · URÓŚNIJ, BY
  ZJEŚĆ” (jak „ZA DUŻE” przy obiektach). Zielony przerywany = ofiara,
  czerwona poświata = zagrożenie. Ranking na żywo nazywa się **PUNKTY**
  (miejsce = punkty, nie rozmiar — 1. miejsce może mieć mniejszy wir),
  wyniki mówią to samo pod tabelą.
- **Zagrożenie (UX-FIX-A, `rivalThreat()`, `CONFIG.juice.danger`):** rywal,
  który może zjeść gracza (promień > gracz × 1,15, nie czeka poza planszą), ma
  nazwę na czerwono ze znakiem ostrzeżenia, a w panelu PUNKTY trójkąt przy
  swoim wierszu. Ostrzeżenie (poświata, wibracja, jedno bicie serca) zaczyna
  się w odległości `140 + 0,4 × r_rywala` jednostek świata **przed** jego
  zasięgiem zjedzenia (0,75 × r_rywala) — dawniej stałe 260 od środka, więc
  rywal r ≥ 347 zjadał bez ostrzeżenia. Jedno bicie serca na kilku rywali
  naraz (najwyżej co 4 s), ponowne dopiero po oddaleniu na 1,25 × wyprzedzenia;
  w czasie ochrony po odrodzeniu bez dźwięku. Raz na sesję, gdy gracz prowadzi
  obok takiego rywala, linia podpowiedzi: „Miejsce zależy od punktów, nie
  rozmiaru. Wir z czerwonym znakiem jest większy — może Cię zjeść.”
- **Kolejność rysowania planszy (DEVICE-QA-1):** obiekty w kadrze rysują
  się od największych, równe od tyłu do przodu — mały obiekt nigdy nie
  chowa się pod budynkiem. Pozycje, jedzenie i RNG bez zmian.
- **Ewolucja (R4-02: w 1. rundzie przy 25–30 s i 60–65 s gry, od 2. rundy przy rozmiarze):** przy promieniu 46 i 66 gra się zatrzymuje i oferuje 3 karty
  (`MUTATIONS`: Magnes, Turbo combo, Tarcza, Długie combo, Skaner, Impuls ssący,
  Łowca) albo POMIŃ. Działają do końca rundy.
  **Magnes (Arena, R5-03):** pole 160 od środka dziury, siła 90 × (1 − d/160); widać falę przy wyborze, pierścień zasięgu i kreski przy przyciąganych obiektach. Od promienia 160 pole jest w środku dziury i nic nie przyciąga (zmiana zasięgu to decyzja właścicielki). UX-FIX-A: tag „SŁABNIE, GDY ROŚNIESZ”, opis mówi o stałym polu, a gdy wir je zakryje, raz pojawia się napis „MAGNES: wir zakrył pole”.
  **Skaner (UX-FIX-B, zmiana mechaniki za zgodą właścicielki):** co 4 s (jak dotąd) wybiera obiekt, który gracz może teraz zjeść, w promieniu `600 + 6 × r` jednostek świata od środka wiru (r 46 → 876, r 118 → 1308 — ok. dwa ekrany telefonu), o największej wartości `value / (1 + d/400)`; nigdy Złotego Rdzenia (ma własną strzałkę) ani obiektu w paszczy. Cel jest oznaczony pulsującym pierścieniem, poza ekranem — cyjanową strzałką przy krawędzi (`edgeMarkerPos()`). Zjedzony, zniknięty, niejadalny albo dalej niż 1,25 × zasięgu → nowy wybór od razu; brak celu → brak znacznika.
  **Impuls ssący (UX-FIX-B, dawniej „Fala”, ID `shockwave` bez zmian):** przy awansie rozmiaru obiekty jadalne leżące do 140 jednostek od brzegu wiru są przyciągane o ≤ 70 × (1 − odległość od brzegu / 140) przez 0,5 s, nigdy bliżej środka niż 0,5 r; bez rywali, punktów i wzrostu — połyka zwykła reguła. Pierścień zamyka się do wiru, smugi pokazują kierunek. Nazwa nie powtarza Finiszu „Fala”.
  **Łowca (UX-FIX-B):** celownik tylko na rywalu, którego gracz może teraz zjeść (gracz > rywal × 1,15, rywal bez ochrony, na planszy), najbliższym; rywal, który urósł, czeka na odrodzenie albo został zjedzony przez innego, traci celownik; brak celu → kolejna próba co 1 s. Premia +40 dokładnie raz za zjedzenie celu, z osobnym napisem „+40 ŁOWCA”, potem nowy cel.
  **Karty w HUD (UX-FIX-B, `updateCardsHud()`):** pod zegarem najwyżej dwa paski wybranych kart (ikona, nazwa, stan); świecą tylko wtedy, gdy efekt działa (Magnes przyciąga / „POLE ZAKRYTE”, Turbo „+60% PRĘDKOŚCI”, Tarcza „OCHRONA n s” z rzeczywistego czasu ochrony, Skaner „CEL WSKAZANY”, Impuls ssący „PRZYCIĄGA”, Łowca nazwa celu / „BRAK CELU”). Płytki COMBO / cel znajomego / SZAŁ rysują się pod nimi.
  **Turbo combo (UX-FIX-A, tylko tekst):** od 3. kęsa w combo każdy kęs daje +60% prędkości na 1,5 s i odnawia ten czas (tag „OD COMBO ×3”). **Tarcza (UX-FIX-A, tylko tekst):** „Nie chroni przed zjedzeniem” — po odrodzeniu 4 s ochrony zamiast 2 s (tag „PO ODRODZENIU”).
- **Złoty Rdzeń:** po 10 s, potem co 20 s; kto zje — SZAŁ na 7 s
  (punkty ×2, zasięg ×1,35, prędkość ×1,2, obiekty o rozmiar większe).
- **Wielki finisz:** ostatnie 12 s — losowo (z ziarna) jeden z dwóch
  wariantów: zwykły finisz albo Burza portali (10 bonusowych obiektów).
  GG-UX-03 (decyzja właścicielki): wariant wewnętrznie nazwany `blackout`
  nie przyciemnia już planszy i nie ma napisu „ZACIEMNIENIE” — baner mówi
  tylko „WIELKI FINISZ!”. Losowanie, moment, punkty i bonusy bez zmian.
  Ciemność misji Kampanii (`setup.dark`) zostaje.
- **Kamera:** oddala się z rozmiarem (1,08 → 0,58), a dalej tak, by dziura
  zajmowała ≤ 24% krótszego boku ekranu. Przy krawędzi miasta zatrzymuje
  jego brzeg na granicy obszaru bezpiecznego telefonu (notch, Dynamic
  Island, pasek gestów), nie ekranu — wir nigdy nie chowa się pod
  wycięciem (FTUE-2 FIX; widoczny kawałek miasta bez zmian).

## 3. Sterowanie

- Dokładnie **dwa tryby dotyku** (GG-UX-03): **Przeciąganie** (domyślne
  dla każdego nowego profilu) i **Joystick** (opcja). Zapis: `legacy` →
  Przeciąganie, `thumbpad` → Joystick, brak / nieznana wartość →
  Przeciąganie; wybór gracza nie jest nadpisywany.
- **Przeciąganie**: dziura jedzie w stronę palca / kursora. Od v13 pozycja
  palca na ekranie jest przeliczana co klatkę (trzymany palec prowadzi
  dalej), nic się nie rusza przed pierwszym dotykiem, puszczenie palca
  zatrzymuje dziurę.
- **Joystick** (dynamiczny): podstawa pojawia się tam, gdzie palec dotknie
  planszy — u góry, na środku albo na dole (dawna strefa dolnych 35 %
  zniknęła); ten punkt jest kotwicą, kierunek i siła wychylenia (martwa
  strefa 10 px, promień 55 px, krzywa ^1,6) sterują ruchem. Dotknięcie nie
  przesuwa wiru, puszczenie od razu zatrzymuje, joystick gaśnie po 0,4 s.
  Drugi palec nie zmienia kotwicy; podniesienie palca joysticka zatrzymuje
  wir, nawet gdy drugi zostaje. Panel HUD i minimapa nie uruchamiają
  joysticka. Pauza, wznowienie, utrata fokusu, `touchcancel`, obrót
  telefonu, start rundy / misji i wybór karty zerują kotwicę.
- **Komputer w Arenie — Sterowanie: Mysz / Klawiatura (ARENA-FIX-1, `settings.deskControls`):**
  UX-FIX-A (decyzja właścicielki): tryby są **rozłączne** — w Mysz klawisze ruchu nie sterują
  (Enter, P / Spacja / Esc i Tab działają), w Klawiaturze kursor nie steruje. Wybór „Sterowanie na
  Arenie” jest od razu w pauzie Areny (nie za STEROWANIEM) i jako pierwszy wiersz Ustawień w Profilu
  (koło zębate), z jedną linią podpowiedzi dla trybu; pauza misji w STEROWANIU mówi, że w misjach
  sterujesz myszą albo klawiszami, a wybór dotyczy Areny. Wcześniej:
  wybór w Profil → Ustawienia („Sterowanie na Arenie”) i w pauzie Areny → STEROWANIE („Sterowanie”),
  tylko tam, gdzie jest mysz / gładzik (`(any-pointer: fine) and (any-hover: hover)`; telefon i tablet
  go nie widzą). **Mysz** (domyślna dla nowego profilu; brak / nieznana wartość → Mysz): jak dotąd —
  wir jedzie za kursorem, WASD / strzałki pomagają, gdy są wciśnięte, w paczce CrazyGames Pointer Lock
  bez zmian. **Klawiatura**: steruje wyłącznie WASD / strzałkami; puszczenie klawisza zatrzymuje wir,
  a kursor (stojący czy poruszany) nigdy go nie prowadzi — mysz służy tylko do klikania przycisków;
  bez blokady kursora i bez napisu o niej. Zmiana trybu, pauza, wznowienie, start rundy i utrata fokusu
  zwalniają trzymane klawisze i punkt kursora; przejście na Klawiaturę zwalnia blokadę kursora od razu
  (bez pauzy), powrót na Mysz blokuje go tak jak wcześniej. Dotyk działa zawsze, niezależnie od
  zapisanego trybu. Misje (Dzielnice) sterują po staremu (WASD + kursor) — wybór dotyczy Areny.
- **Enter = GRAJ (ARENA-FIX-1):** na Mieście (i na karcie powitalnej przy pierwszym uruchomieniu)
  Enter naciska GRAJ — ten sam przycisk, ten sam start; jedno naciśnięcie = jedna runda (powtórzenia
  trzymanego klawisza pomijane). Nie działa w polu tekstowym, gdy fokus ma inny przycisk (Enter
  należy do niego), pod arkuszem / oknem / kartą, na innych ekranach ani w trakcie rundy. Na komputerze
  przy GRAJ dyskretna nakładka klawisza „Enter”.
- **Enter na karcie misji (MISSION-ENTER-1):** na otwartej karcie misji (Dzielnice / skrót kampanii w Mieście)
  Enter = jej GRAJ, dokładnie jak kliknięcie: ta sama misja, wybrane wzmocnienia naliczone raz (ta sama
  ścieżka `launchMission()`), jedno naciśnięcie = jeden start. Karta jest dozwolonym ekranem startu mimo
  że jest oknem; inne okno nad nią, pole tekstowe, inna kontrolka karty (wzmocnienie, ×, reklama),
  zablokowana misja i rozgrywka blokują Enter. Na następnej karcie „Zegar ruszy po dotknięciu” Enter =
  START (istniejąca akcja, bez ponownego `launchMission()` i naliczania): potrzebne puszczenie klawisza i nowe
  naciśnięcie (to samo naciśnięcie, które uruchomiło misję, ani jego powtórzenia nie ruszają zegara); blokują ją
  inne okno, reklama i pole tekstowe, a inna kontrolka karty (np. „Zmień wzmocnienia”) zachowuje własny Enter.
  Na komputerze nakładka „Enter” przy GRAJ karty i przy START.
- WASD/strzałki i mysz poza powyższym bez zmian (desktop, paczka CrazyGames).
- **Mysz w paczce CrazyGames (CRAZYGAMES-BASIC-1):** portal wymaga blokady myszy w grach
  z widokiem z góry. Tylko w paczce: kliknięcie planszy w trwającej rundzie blokuje kursor
  (Pointer Lock), a wir jedzie za wirtualnym wskaźnikiem tak samo jak za zwykłym kursorem.
  Do tego czasu steruje zwykły kursor, a mały napis proponuje blokadę. Każde menu
  (pauza, karty, wynik) zwalnia kursor; po powrocie do rundy blokada wraca sama lub
  po kliknięciu. **Esc lub utrata blokady pauzuje grę;** przycisk pauzy działa też
  wirtualnym wskaźnikiem. Gdy przeglądarka nie ma API albo odmawia, zostaje zwykły kursor.
  WASD, strzałki i dotyk bez zmian; GitHub Pages bez blokady.
- **Portale (FTUE-2):** pauza klawiszem **Escape, P lub Spacją** (Poki:
  „ESC albo spacja”; P, bo portal może używać Escape do wyjścia z pełnego
  ekranu). Kursor wychodzący poza okno gry zatrzymuje dziurę (bez jazdy
  „samej” do ostatniego punktu), a utrata fokusu (klik na stronie portalu,
  przełączenie okna) zwalnia trzymane klawisze i pauzuje rundę. Strzałki,
  spacja i kółko myszy nigdy nie przewijają strony portalu; pisanie w polu
  tekstowym nie steruje. Bez własnego przycisku pełnego ekranu — pełny
  ekran daje portal (CrazyGames go zakazuje w grze), gra tylko poprawnie
  się do niego dopasowuje.

## 4. Kampania (Dzielnice) — v15 „Wyzwanie”

- **12 dzielnic, 240 misji** (v22: bez samouczka M00). Rozdział I (6 × 10:
  Plac Neonów, Park Impulsów, Port Syntez, Galeria Glitch, Dachy Prądu,
  Rdzeń Miasta, M01–M60) i Rozdział II „Głęboki Glitch” (6 × 30: Tunele
  Metra, Nocny Bazar, Fabryka Pikseli, Zatoka Hologramów, Wiszące Ogrody,
  Chmura Danych, M61–M240). Numeracja na mapie według kolejności,
  wewnętrzne id zostają dla zapisów. Ostatnia misja dzielnicy (boss —
  budowla z neonową tabliczką z nazwą) otwiera kolejną; M24 otwiera
  Rozdział II, finał M240 „Serwer Główny”. Rozdział I to opisy
  w `MISSION_SPECS`, Rozdział II — zwięzłe wiersze `CHAPTER_II`
  (`[nazwa, cele, zwroty akcji, trudność]`, parser `chapterTwoSpecs()`),
  wszystko kompiluje `compileMission()`.
- Rozgrywka na miesiąc: 240 misji × 3 gwiazdki, misje bardzo trudne
  wymagające kilku podejść (bez limitu prób), Arena i Wyzwanie dnia obok.
- **Trudność 1–5** (`DIFFICULTY`): ŁATWA, ŚREDNIA, TRUDNA, BARDZO TRUDNA,
  EKSTREMALNA — chip z paskami na każdej karcie i wierszu misji. Limit
  czasu = mediana czasu bota-eksperta (`MISSION_BOT_TIME`, mierzona
  `qa/calibrate.mjs`, 10 przejść bez limitu) × 2,1 / 1,75 / 1,5 / 1,24 /
  1,12 (+20…3 s), ale nie mniej niż wolniejsze przejście eksperta (p90, do 1,6–1,2 × mediana); zapasowe obiekty też maleją (40% → 15%). Krzywa
  piłokształtna w dzielnicy, boss zwykle najtrudniejszy. Zmierzone
  (`qa/difficulty.mjs`, bot „casual”: widzi ekran, reaguje co 0,4 s,
  celuje z rozrzutem ±12°): **100% → 99% → 89% → 60% → 53%** przejść za
  pierwszym razem od ŁATWEJ do EKSTREMALNEJ; ekspert ~90% ogółem.
  BALANCE-1 (`qa/balance1.mjs`, 3 ziarna eksperta na misję + 10 ziaren
  dla podejrzanych): żadna misja nie jest dla eksperta nie do przejścia
  w limicie; M180 (boss Zatoki) i M226 przechodził tylko 2 razy na 10 —
  ich czasy bota były nieaktualne (55 → 71 s i 60 → 124 s, 20 przejść),
  limity po ponownej kalibracji 90 s i 165 s (ekspert 8/10 i 9/10).
- **Zwroty akcji (twisty)** — chip + wskazówka w odprawie, NELA tłumaczy
  zwrot przy jego pierwszym pojawieniu się w dzielnicy:
  - **Łowcy** (`hunters`): więksi rywale gonią gracza seriami (3 s pościgu,
    2,4 s odpoczynku, 6 s po trafieniu); przerośnięci uciekają.
  - **Złodziej** (`racer`): złoty rywal zbiera te same cele; rusza, gdy
    gracz już może je jeść; jeśli zbierze tyle, ile cel misji — porażka
    „ZŁODZIEJ BYŁ SZYBSZY”. Można go pochłonąć (wraca na start).
  - **Ciemność** (`dark`): widać tylko krąg wokół wiru, minimapa pokazuje
    same dziury, strzałka prowadzi do celu (albo do jedzenia, gdy cel
    jest jeszcze za duży).
  - **Strefy glitcha** (`glitch`): różowe, dryfujące pola; dotknięcie
    zabiera 25% wzrostu i combo.
  - **Kruchy wir** (`fragile`): jedno zderzenie (rywal, strefa) =
    porażka „WIR ROZBITY”.
  - **Złote bajty** (cel `runner`): uciekają przed wirem (i Złodziejem)
    z ~78% jego prędkości; łapie się je przy ścianie.
- **Trzy gwiazdki** zamiast medalu: ★ ukończ, ★★ szybki czas, ★★★ czas
  eksperta albo specjalne wyzwanie misji (np. bez zderzenia). Każda
  gwiazdka liczy się z najlepszej próby; co 15 gwiazdek **Skrzynia
  gwiazd** (120 monet, 3 pryzmaty, wzmocnienie) — otwiera się sama,
  nagroda jest na koncie od razu, a karta mówi „Już na Twoim koncie” i
  przy ilu gwiazdkach będzie następna (bez „PÓŹNIEJ”). Trzy gwiazdki = tytuł
  „PERFEKCYJNIE!”.
- **Wzmocnienia** (`MISSION_BOOSTERS`, po M04 + po jednym w prezencie):
  Zegar +15 s (60), Turbo start od T2 (70), **Sprint +15% prędkości**
  (70, v18), Magnes na całą misję (60 — BALANCE-1: przyciąga to, co wir
  może zjeść, z pasa 70 px wokół jego krawędzi, `CONFIG.campaign.magnet`),
  Tarcza na 2 zderzenia (70 monet;
  chroni też kruchy wir). Wybiera się je w odprawie (najpierw z zapasu,
  resztę za monety — koszt widać na GRAJ, nic nie znika jednym
  dotknięciem). Po 3 porażkach z rzędu NELA pożycza jeden Zegar (raz na
  misję).
- **Po porażce (v18)**: główny przycisk proponuje wzmocnienie, które
  odpowiada na przyczynę — czas minął blisko celu → Zegar, daleko → Turbo
  start, Złodziej → Sprint, rozbity wir → Tarcza („SPRÓBUJ Z: ZEGAR · +15 s
  · 60 ◇” albo „masz ×1”); otwiera odprawę z wybranym wzmocnieniem, cena na
  GRAJ, POWTÓRZ = bez wzmocnienia. NELA dopowiada, co da wzmocnienie.
- **Brak monet w odprawie (v18)**: „▶ Zegar za reklamę” — jedno z wybranych
  wzmocnień za reklamę (3 dziennie), trafia do zapasu i zostaje wybrane.
  v22: obok „Zegar za 4 ◆” — to samo za pryzmaty (bez reklamy; drożej niż
  w Pakiecie wzmocnień, więc monety zostają codzienną drogą).
- **Balans wzmocnień (v18, `qa/v18.mjs 3`, bot „casual”, 24 misje TRUDNE
  i EKSTREMALNE × 3 próby)**: bez wzmocnień 59% przejść, Zegar 79% (+20),
  Sprint 76% (+17), Magnes 73% (+14), Turbo start 71% (+12). Sprint przy
  +25% za 50 monet był najmocniejszy i najtańszy (+29), więc ma +15% za
  70; Turbo start dawał najmniej przy najwyższej cenie, więc 80 → 70;
  Magnes 50 → 40. Żadne nie robi z EKSTREMALNEJ pewniaka (≤ 77%). Szum
  pomiaru przy ~50 próbach to ±7 pkt.
- **Magnes (BALANCE-1, `qa/balance1.mjs`)**: dawny zasięg 1,4 × promień
  od środka z siłą spadającą do zera na brzegu — fragment oddalony o
  1,5 × promień nie ruszał się wcale, a na sparowanych układach (32 misje
  ŚREDNIE–EKSTREMALNE × 2, bot „casual”) Magnes dawał +6 pkt (w granicach
  szumu). Teraz przyciąga z pasa 70 px poza krawędzią wiru (120 px/s przy
  krawędzi, maleje do 0): +12 pkt — tyle co Zegar (+14), Turbo start
  (+11) i Sprint (+11) — więc kosztuje tyle co Zegar (60). Ta sama siła
  działa w karcie mocy „Magnes” w długich misjach.
- **Start na dotknięcie (v15)**: po GRAJ misja otwiera się zamrożona
  z kartą startu (dzielnica, trudność, NELA, cele, zwroty akcji
  z wyjaśnieniem, wzmocnienia, czasy gwiazdek) — zegar rusza dopiero po
  dotknięciu; mały przycisk pod START oddaje wzmocnienia:
  „Zmień wzmocnienia” wraca do odprawy z dotychczasowym wyborem, a zanim
  wzmocnienia się odblokują (przed ukończeniem M04) — „Wróć do mapy”.
- Najwyżej 3–10 misji EKSTREMALNYCH na dzielnicę Rozdziału II
  (`EXTREME_CAP`; boss i ostatnie misje), reszta oznaczonych 5 staje się
  BARDZO TRUDNA. Tarcza jest wyłączona w misjach bez zagrożeń (bez rywali,
  glitchu i Złodzieja): kafel „tu zbędna”, notka wyjaśnia dlaczego.
  W odprawie przy „WZMOCNIENIA” stoi saldo („Masz N ◇”); brak monet —
  złota notka „Brakuje N monet…” i (gdy dostępne) jedno wzmocnienie za
  reklamę lub za 4 ◆; GRAJ pokazuje łączny koszt i bez monet niczego nie
  pobiera.
- **Odprawa**: każda misja startuje przez arkusz odprawy
  (`openMissionBriefing()`): z Dzielnic, z kafla na Mieście, z wyniku
  („GRAJ Mxx”, „SPRÓBUJ PONOWNIE”, „POWTÓRZ”) i z pauzy („zacznij od
  nowa” = nowa próba). Tam: cele, zwroty, czas, gwiazdki, nagroda,
  wzmocnienia (przy braku monet: jedno za reklamę albo za 4 pryzmaty).
- **Bramy impulsu i portale (v20) to pomocnicy, nigdy cel misji.**
  Świecąca brama na jezdni daje wirowi impuls (+50% prędkości na 2,5 s),
  potem się ładuje (5 s, łuk pokazuje ładowanie). Portale są połączone
  parą i działają w obie strony (skrót na drugą stronę mapy). Misje
  z nimi mają cele z jedzeniem; kto z nich korzysta, szybciej zdobywa
  gwiazdki. Mostek ma własną mechanikę; rewanż „+20 s” od 40% postępu za
  reklamę **albo 8 pryzmatów**.
- W misji: pole celu rozbłyska na starcie, „CEL ZALICZONY”, strzałka na
  krawędzi ekranu do najbliższego celu; skupiska combo nigdy tuż przy
  starcie; nic nie chowa się w rogu poza zasięgiem wiru.
- **Ikona celu = obiekt z planszy (CONTENT-1):** odprawa, HUD, karta
  następnej misji i wynik pokazują przy celu ikonę tego wyglądu, jakim
  obiekt jest rysowany na planszy (witryna, kryształ, maszt, kopuła,
  tramwaj, zasilacz, lustro… — 28 ikon, każda tylko dla jednego
  obiektu). Cel bez nazwanego obiektu („Pochłoń 3 budowle”) ma ikonę
  klasy, a jego obiekty mają tylko pasujące wyglądy (wieże = wieżowiec
  albo maszt; kopuła tylko jako obiekt nazwany). Landmark ma ikonę
  budowli z kolumnami, nie gwiazdkę wyniku. Pylony celu nigdy nie leżą
  pod pojazdem ani budowlą.
- **Wygląd obiektów T1 i T2 (GG-OBJECTS-02):** 15 wyglądów (fragment,
  kapsuła; latarnia, drzewo, ławka, kiosk, skrzynia, moduł dachowy,
  znacznik, kryształ, paleta, witryna, klucz sektora, emiter, znacznik
  ogrodu) jest narysowanych w jednym systemie: plansza z góry, obiekt
  jako mała figura 2.5D z pełną sylwetką — przód ku dołowi ekranu,
  widać górę, przód i prawą ścianę, światło z lewej góry. Kolor klasy
  dominuje (cyjan T1, róż T2), cień schodzi w fiolet, akcent to
  przeciwny neon. Obiekt nie obraca się; ikona celu to ta sama grafika
  odtworzona jako SVG. Reguły: `docs/GG_OBJECTS_02_ART_RULES.md`.
  Klasy, progi, promienie i punkty bez zmian.
- **Wygląd obiektów T3 i T4 (GG-OBJECTS-03):** 13 wyglądów w tym samym
  systemie — T3 (złoto): samochód (i pojazd konwoju), węzeł energii,
  pylon, zasilacz, lustro, mostek; T4 (fiolet): pawilon, billboard,
  magazyn, pomnik Areny, kino, fontanna, portal finiszu Areny. Kolor
  klasy niesie bryłę, cyjan to szyby, woda i światła, róż małe akcenty,
  grafit cokoły. Ikony celów T3/T4 (pojazd, węzeł, pylon, zasilacz,
  lustro, mostek, pawilon, billboard, magazyn i klasa „budowle”) to te
  same grafiki; cel-landmark zachowuje wspólną ikonę z kolumnami.
  Stany specjalne bez zmian (zużyty węzeł i lustro przygaszone,
  niezasilony mostek półprzezroczysty, zablokowany landmark z kłódką).
  Klasy, progi, promienie, punkty i mechanika bez zmian.
- **Wygląd obiektów T5 i T6 (GG-OBJECTS-04):** 16 wyglądów w tym samym
  systemie — T5 (srebro na chłodnej stali, lodowy błękit świateł):
  autobus, tramwaj, ciężarówka oraz landmarki dźwig, galeria, iglica
  (także jej brama), Stacja Centralna, Brama Bazaru; T6 (zieleń na
  grafitowej stali, turkus świateł): wieżowiec, maszt, kopuła oraz
  landmarki iglica, Rdzeń Miasta, Fabryka Pikseli, Latarnia
  Hologramów, Drzewo Światła, Serwer Główny. Pojazdy stoją przodem do
  widza jak samochód T3. Ikony celów T5/T6 i ikony klas „ciężkie
  pojazdy” / „wieże” to te same grafiki; cel nazywający bossa (także kino
  i fontannę) pokazuje ikonę tego landmarku — brama iglicy (T5) i iglica
  (T6) mają jeden wygląd w kolorach swoich tierów. Klasy, progi,
  promienie, punkty i mechanika bez zmian; cała biblioteka T1–T6 jest
  już w jednym stylu.
- **Kamera misji (CONTENT-1):** kadr stały, dopóki wir nie przekroczy
  24% krótszego boku ekranu (ta sama zasada co w Arenie,
  `holeScreenFrac`); dalej kamera się oddala, ale nie dalej niż cały
  obszar misji na krótszym boku. Na telefonie w pionie do T5 kadr się
  nie zmienia; w misjach na punkty wir rósł do ~77% ekranu (M59).
  Wzrost, progi, rozmiary obiektów i obszar misji bez zmian.
- **Audyt treści:** `node qa/content.mjs` sprawdza każdą z 240 misji
  (cele, ikony, obiekty na planszy, postęp, EN, przejście botem,
  wielkość wiru) — uruchamiać po każdej zmianie misji.
- **Misje nigdy nie napełniają Core City** — tylko Arena i Wyzwanie dnia.

### Pierwsza misja (v22)
Samouczka M00 już nie ma (grę poznaje się w pierwszej rundzie Areny —
§1a). Kampania zaczyna się od M01 „Pierwszy apetyt”, w której NELA się
przedstawia; numeracja misji (M01…M240) i zapisy bez zmian.

## 5. Meta i ekonomia

- **Monety za ukończoną rundę:** 15 + 1,6·√wynik + bonus miejsca (25/15/8);
  pierwsze 5 ukończonych rund ×1,5; reklama ×2 (nie na wyniku pierwszej
  Areny w historii zapisu — FTUE-1). Co 3. ukończona runda +2 pryzmaty.
- **Runda przerwana przez gracza (pauza → OPUŚĆ RUNDĘ) — R1, decyzja
  właścicielki 24.10.2026:** tylko częściowe monety i XP za faktyczny wynik
  — 1,6·√wynik monet (pierwsze 5 ukończonych rund ×1,5) i część XP za wynik
  (XP_√·√wynik; awans poziomu z tego XP daje zwykłą nagrodę poziomu). Bez
  stałej części za rundę (15 monet, bazowe XP), bez bonusu miejsca, Core
  City, pryzmatów co 3. rundę, misji dnia, premii, rekordu i serii Wyzwania
  dnia, rekordu Areny i bez zaliczenia rundy (licznik rund = ukończone
  rundy: trudność, rundy nowicjusza, odblokowanie Warsztatu po 2 i Wyzwań
  oraz kafelka kampanii po 3 rundach; licznik ze starszych zapisów zostaje,
  jaki jest). Runda przerwana przy wyniku 0 (nic nie zjedzone) nie daje
  niczego. Pełne nagrody i postęp — tylko za rundę dograną do końca czasu.
- **Core City (LVL):** ukończona runda Areny +10% (+2% podium, +3% zwycięstwo, +2%
  rekord — części się sumują); **Wyzwanie dnia raz dziennie (R3-07, decyzja właścicielki
  2026-11-07):** +20% za pierwsze ukończenie w danym dniu UTC i +10% za pierwszy nowy rekord
  dnia — kolejne podejścia mogą poprawiać rekord (monety i pryzmaty za Wyzwanie bez zmian), ale
  nie ładują już miasta; runda przerwana nic nie zużywa. Znacznikami wypłaty są istniejące pola
  zapisu (`lastPlayedDate` = podstawa wypłacona dziś, `lastSeedDate` = bonus za rekord
  wypłacony dziś — dawna gra ustawiała je zawsze razem z tymi wypłatami), więc zapisy sprzed
  zmiany nie dostają ponownej nagrody, a zapis v13 nie ma nowych pól. **Premia startowa** na
  LVL 1–2: suma ×1,6, zaokrąglona (według poziomu przed doliczeniem — runda, która kończy
  LVL 2, też ją ma). Jedno źródło liczb (`coreGainScaled()`, `coreRewardValues()`, R3-06): okno
  „Nagrody Core City”, GRAJ, karta Miasta, panel Wyzwania dnia i wynik rundy pokazują wartości
  już przemnożone (Arena +16–27% na LVL 1–2 / +10–17% od LVL 3; Wyzwanie +32% i +16% /
  +20% i +10%), na LVL 1–2 nazywają premię („Premia startowa: +60% postępu miasta na LVL 1–2”,
  „z premią startową”) i podają wartości od LVL 3; wynik rozpisuje części tak, jak wpadły
  („runda +16% · podium +3% · z premią startową +60%”, suma = przyrost). Panel Wyzwania mówi
  „Odebrane dziś” przy wykorzystanej nagrodzie. Nadwyżka
  przechodzi dalej. DEVICE-QA-1: Miasto i GRAJ podają zakres
  („+10–17% za rundę · nagroda najpóźniej za N rund”, na LVL 1–2
  „+16–27% za rundę z premią startową”), wynik rundy rozpisuje przyrost; od LVL 6 karta mówi „Miasto zbudowane w całości” i
  co daje każde dalsze 100%. Nagrody LVL2–6: Smuga „Impuls”, Wir „Kryształ”, Efekt
  „Pikselowy Wybuch”, Finisz „Fala”, zestaw „Pryzmat”; potem 100 monet + 10
  pryzmatów.
- **CITY-2 „Drugi brzeg” (Core City LVL 7–12):** drugi sektor miasta na tym samym polu zapisu
  (`hub.coreLevel` / `hub.coreCharge`, bez nowego pola, zapis v13). Centrum = LVL 1–6 (wygląd,
  progi i nagrody bez zmian), Drugi brzeg = LVL 7–12, otwarty od LVL 6 (ładowanie LVL 6 → 7 już
  go buduje); przyrost i reguły (przerwana runda, kampania nie ładuje) bez zmian. Nagroda za LVL
  7–12 to rozbudowa miasta plus **ta sama** premia co przed CITY-2 (+100 monet + 10 pryzmatów za
  każde 100% po LVL 6) — bez nowych kosmetyków, walut ani przewagi. Po LVL 12 miasto jest
  ukończone (karta: „Drugi brzeg ukończony”, LVL 12, bez LVL 13); każde dalsze 100% nadal płaci
  premię, licznik w zapisie rośnie dalej jak dotąd (nigdy nie jest obniżany — `verifyMigration()`
  traktuje spadek jako utratę), a ekran pokazuje najwyżej LVL 12. Zapisy z LVL 7+ (z dawnej pętli
  premii) pokazują Drugi brzeg na swoim poziomie — bez przeliczania historii. Etapy: LVL 6 plac
  budowy (most i Wieża Brzegu jako plan, pierwsze działki; w Canvas przerywane zarysy), 7 przyczółek i pierwsza ulica, 8 kwartał niskiej
  zabudowy, 9 usługi i plac, 10 fontanna na placu, 11 wysokie budynki i dominanta, 12 Wieża Brzegu i
  pełne oświetlenie. Miasto ma przełącznik „Centrum / Drugi brzeg” (widok tylko w sesji, nigdy w
  zapisie): bez ręcznego wyboru w sesji — sektor, który buduje ładowanie (Centrum poniżej LVL 6,
  Drugi brzeg od LVL 6, także po wczytaniu zapisu LVL 6; odsłona LVL 6 gra nad Drugim brzegiem, gdzie
  zapala się wieża Centrum); wybór gracza nie zmienia się sam; przed LVL 6 Drugi brzeg jest widoczny jako zablokowany („odblokuj na poziomie
  6”). Szyna: Centrum 1–6, Drugi brzeg 7–12; procent i linia „Następny etap · Drugi brzeg” zawsze
  mówią, co buduje bieżące ładowanie. Od LVL 12 nic nie zapowiada dalszej budowy: mapa nagród mówi
  „Core City jest ukończone … Każde dalsze 100% daje premię”, GRAJ „+10–17% do premii Core City”, a
  linia następnej rundy w wyniku „Premia Core City: +100 monet + 10 pryzmatów” (LVL 7–12: „Drugi
  brzeg LVL n „…”: +100 monet + 10 pryzmatów”).
- **Poziom gracza (XP):** każda runda/misja; nagroda w monetach,
  co 3. poziom pryzmaty — pokazywana na karcie XP wyniku (bez osobnej
  planszy pełnoekranowej; te zostają dla nowych funkcji i kosmetyków).
- **Warsztat (BALANCE-1, `qa/balance1.mjs`):** Wiry Cyjan 100, Gorący Róż
  300, Toksyczna Zieleń 700, Ultrafiolet 1500, Neonowe Złoto 2500, Biała
  Plazma 3800 monet (PX02 D+: sam wygląd, bez bonusu w rundzie), Smuga
  „Iskra” 1000 monet — razem 9900 (było 5370: każdy symulowany gracz,
  od słabego po eksperta, miał wszystko po 26–45 min i potem nie miał
  na co wydawać monet; teraz komplet po 54–95 min, kolejne zakupy
  przeciętnego gracza w 5., 7., 13., 27., 46. i 80. minucie). Cyjan zostaje za 100 — stać na niego od razu po
  otwarciu Warsztatu. Kupione wcześniej rzeczy i zebrane monety bez
  zmian. Pryzmaty: „Żar” 15 i
  „Zawirowanie” 30 pryzmatów; v22: Efekty „Neonowa Róża” 20 i
  „Szczelina” 35, Finisze „Szczyt” 25 i „Burza” 40 pryzmatów
  (wcześniej w tych kategoriach nie było nic do kupienia). Dodatków na
  rundę Areny (Tarcza 45, Magnes 25, Turbo start 70) nie ma od PX02 D+.
- **Karta nagrody → Warsztat (UX-FIX-A, `rewardToWarsztat()`):** nagroda z
  jednym wyglądem (Core City LVL 2–5, Wir „Aurora Finału”) ma przycisk
  **ZAŁÓŻ** — zakłada dokładnie ten przedmiot tą samą ścieżką co dotknięcie
  karty (`onCosmeticPick()` → `onEquipClick()`; inne kategorie bez zmian, nic
  nie jest przyznawane ani płatne drugi raz), otwiera jego zakładkę, oznacza
  kartę (NAGRODA), przewija ją do widoku i mówi „Założono: …”. Zestaw LVL 6 ma
  **POKAŻ W WARSZTACIE**: cztery części oznaczone, ich zakładki z zieloną
  kropką, nic nie jest zakładane. Nagroda bez wyglądu (np. nowy utwór) nie ma
  przycisku. Ponowne naciśnięcie nic nie robi; Warsztat otwarty z nawigacji nie
  ma oznaczeń.
- **Kosmetyki poza wirem (UX-FIX-C, tylko wygląd; ceny, nagrody, ID i posiadanie bez zmian):**
  **Smuga** to prawdziwy ślad za wirem w ruchu (`drawAuraTrail()`, `Hole.sampleTrail()`): punkt co 0,3 r drogi, najwyżej 14
  (ok. 4 r śladu), każdy znika po `0,9 + r/300` s — zatrzymany wir gubi ślad w ok. sekundę; skok (odrodzenie, teleport)
  zaczyna ślad od nowa, bez linii przez mapę; tylko pamięć, nic w zapisie. Rysowany nad studnią grawitacyjną, pod wirem,
  szerokość ≤ 0,8 r, krycie ≤ 0,5 (obiekty i rywale widoczni). Warianty kształtem: Iskra — iskry, Żar — wstęga, Zawirowanie —
  dwie skręcone nitki, Impuls — strzałki-impulsy, Pryzmat — trzy linie w kolorach palety, Zorza Startu — miękka zorza. Dawny
  pulsujący pierścień wokół wiru usunięty. **Efekt pochłaniania** ma kształt (`shape`): Pikselowy Wybuch — kwadratowe piksele,
  Neonowa Róża — płatki, Szczelina — szczelina, Pryzmat — trójkąty w czterech kolorach (odróżnia się od Klasycznego);
  mały kęs ma tyle cząstek co Klasyczny (6), startujących z brzegu wiru (przy środku znikały od razu), większy kęs dodaje krótki
  wybuch 4–6 kształtów. Hitbox, czas jedzenia, punkty i hit-stop bez zmian. **Finisz** dekoruje baner „WIELKI FINISZ!” (ten sam
  moment — 12 s do końca — ta sama długość 1,6 s, priorytet 3): Fala — fala pod napisem, Szczyt — szczyty po bokach,
  Burza — migające błyskawice, Pryzmat — pasy i trójkąty w kolorach palety (kolor `#ff00ea` spoza palety → `#FF54AD`).
  Bez zaciemnienia planszy. Ograniczenie ruchu: animacje dekoracji i podglądów stoją.
  **Malowane efekty (GG-FX-RASTER-01):** wszystkie smugi, efekty pochłaniania i ozdoby Finiszu są malowane z bitmap (te same
  pomysły). Pas Żaru, Zawirowania, Pryzmatu i Zorzy wygina się gładko wzdłuż śladu, najwyżej 0,8 r; jego światło jest
  dodawane (ok. połowa), więc obiekty pod nim widać; sam rusza się tylko Zawirowanie. Iskra i Impuls to stemple wzdłuż śladu.
  Klasyczny: jasna bitmapa w kolorze zjedzonego obiektu (także kęsy rywali). Pryzmat: jeden trójkąt z czterema kolorami.
  **Kolor jak wir (decyzja właścicielki 2026-12-03):** smuga, efekt pochłaniania, ozdoba i napis Finiszu biorą kolor założonego
  wiru (w Warsztacie: wiru na podglądzie, także nieposiadanego; ikony i miniatury też) — kolor ze `SKINS`; Biała Plazma: biel z
  lekkim błękitem `#E4F1FF`; Horyzont: `#37DCEB` (najbliższy w palecie do zmierzonej obręczy `#27D2E0`); Wir Pryzmat: cztery
  `PRISM_COLORS` na stałe rozdzielone między części efektu (napis Finiszu: pierwszy z nich). Bez zmian koloru: Smuga / Efekt /
  Finisz „Pryzmat”, Efekt Klasyczny (kolor obiektu), Finisz Klasyczny (fioletowy baner), efekty rywali. Dotyczy też zapasu Canvas.
  **Duży wir:** smuga jest widoczna co najmniej 1,3 r za obręczą przy każdym promieniu (duży wir jest wolny względem swojej wielkości, więc
  od r 60 punkty jego śladu żyją dłużej i zostają na podłodze; zatrzymany duży wir gubi ślad w 1,5 s; do r 60 bez zmian). Własny kęs: cząstki rysowane są nad
  wirem (wcześniej pod nim, więc ich nie było widać), rosną na ekranie z wirem, mają ciemny obrys i jaśniejszy środek, a kształt
  założonego Efektu pokazuje się przez 0,72 s przy obręczy (4–7 znaków po 12–26 px, najwyżej 3 kęsy naraz). To samo w podglądzie
  Warsztatu. Kęsy rywali, liczba, ruch i życie cząstek, punkty i hit-stop bez zmian.
  Gdy obrazy się jeszcze nie wczytały albo się nie wczytają, dany przedmiot jest rysowany jak dotąd. Bez przewagi w rundzie.
  **Warsztat:** karta podglądu pokazuje kategorię otwartej zakładki (nazwa, „SMUGA / EFEKT POCHŁANIANIA / FINISZ · BEZ BONUSU W
  RUNDZIE”, jedno zdanie, co robi i kiedy widać): Wir — jak dotąd; Smuga — wir jedzie ósemką z prawdziwym śladem (te same
  funkcje co w rundzie); Efekt — obiekt wpada do wiru co 1,6 s, co trzeci kęs duży, cząstki z kodu rundy (`Particle`); zmiana efektu (wybór, podgląd nieposiadanego, NIE TERAZ) od razu usuwa cząstki poprzedniego i pokazuje kęs nowego; Finisz —
  baner w pętli z dekoracją (`drawFinishDeco()`). Miniatury: Smugi jeżdżą z śladem, Efekty i Finisze mają malowane ikony (zapas: ikony kształtu; Finisz Klasyczny bez zmian).
  Oglądanie niczego nie zapisuje; zasady podglądu (`warsztatFocus`, NIE TERAZ) bez zmian.
- **Warsztat (v14):** dotknięcie posiadanego przedmiotu od razu go
  zakłada; przedmiot na sprzedaż pojawia się na podglądzie, a stałe miejsce
  w karcie podglądu pyta „KUP I ZAŁÓŻ · cena” (WORKSHOP-BUY: bez okna nad
  siatką; „NIE TERAZ”, inna zakładka lub wyjście z ekranu = powrót do
  założonego, nic nie wydane; inna karta od razu zastępuje podgląd); przedmiot
  z nagrody mówi, skąd go zdobyć; gdy brakuje waluty: „Brakuje N · Skąd je
  wziąć?” i „ZAGRAJ RUNDĘ” (`onCosmeticPick()`, `renderWarsztatAction()`).
  VISUAL-1: karta pokazuje stan — założony, posiadany, do kupienia teraz
  (złota cena), poza zasięgiem (przygaszony, kłódka), nagroda (kłódka);
  założenie i zakup wybuchają pierścieniami na podglądzie (zakup na złoto).
- **Bez limitu grania (v22):** energia z v15 (5 punktów, +1 co 20 min,
  koszt rundy/próby) usunięta w całości — chip, arkusz „BRAK ENERGII”,
  odnawianie, reklama „+1 energia”, IAP „Godzina bez limitu”; zapisy
  tracą pole przy migracji v12 → v13. Gra nie każe czekać.
- **Pryzmaty po v22** (rzadka waluta, oba tryby): źródła — Arena (co 3.
  runda +2, rekord Wyzwania dnia +3), Dzielnice (Skrzynia gwiazd +3),
  awanse poziomu, kalendarz, skrzynia, reklama, sklep. Wydatki — rzadkie
  Smugi, Efekty i Finisze (20–40 ◆), wzmocnienie misji przy braku monet
  (4 ◆), +20 s w misji (8 ◆). Same kosmetyki i skróty, nigdy czas gry.
- **Kod kopii zapasowej:** „Postęp wczytany” tylko wtedy, gdy wczytany
  postęp trafił do zapisu; gdy przeglądarka go nie zapisze (brak miejsca,
  gra otwarta w innej karcie), gra mówi „Kopia wczytana bez zapisu”.
- **Retencja:** 7-dniowy kalendarz logowania (FTUE-1: nowy gracz nie widzi
  go przy pierwszej wizycie w Mieście po pierwszej rozgrywce, tylko przy
  drugiej albo po ponownym uruchomieniu; nagrody i seria bez zmian; R4-03:
  po ODBIERZ przycisk znika, w jego miejscu potwierdzenie „Odebrano +60 monet”
  (nie przycisk), wyjście to DALEJ, a „Nie, dziękuję” tylko obok oferty
  „×2 ZA REKLAMĘ”; tytuł „Dzień 1 z 7” / „Day 1 of 7”),
  darmowa skrzynia co 4 h,
  Misja dnia (jedna z czterech, raz dziennie, sprawdzana po ukończonej
  rundzie Areny; BALANCE-1: „Zjedz 3 rywali” 80, „Zdobądź 4000 punktów”
  70, „Zbuduj combo ×30” 60, „Urośnij do rozmiaru T5” 50 monet — wcześniej
  150 punktów, combo ×3 i T4 zaliczała prawie każda runda, a 5 rywali
  prawie żadna) + Wyzwanie dnia (ta sama mapa dla wszystkich, seria dni),
  wyzwania znajomych (link z ziarnem i wynikiem, karta do udostępnienia).
- **Monetyzacja (`Monetization`):** tylko reklamy z nagrodą (×2 monety,
  +20 s misji, skrzynia, ×2 logowanie, pryzmaty, wzmocnienie misji przy
  braku monet; PX02 D+ usunęło darmowe Turbo do Areny) i
  reklamy między rundami co 3. powtórka (nie w rundach nowicjusza, min.
  2,5 min odstępu). Sklep IAP pojawia się tylko z natywnym opakowaniem;
  w przeglądarce działa oznaczony dostawca demo. Sklep: Pakiet Startowy
  (9,99 zł: 1500 monet, 60 pryzmatów, **3× każde wzmocnienie**, Smuga),
  **Pakiet wzmocnień** (7,99 zł: 5× każde z pięciu, v18), pryzmaty 4,99 /
  19,99 / 44,99 zł, Bez reklam 14,99 zł.
  Zasady: każdy pakiet mówi dokładnie, co zawiera (bez losowych nagród
  za pieniądze), nic nie kupuje się jednym dotknięciem.
- **Przegląd ekonomii v18 (wnioski):** monety szybko tracą wartość
  (bot-ekspert ma po 20 rundach ~9 700 niewydanych monet, cały Warsztat
  to ~5 400) — dlatego zużywalne wzmocnienia misji są głównym, stałym
  ujściem monet, a pryzmaty/sklep dostały drogę do wzmocnień (pakiety).
  Wzmocnienia płaci się monetami, nie pryzmatami, celowo: kampania ma
  pozostać do przejścia bez płacenia (sklep tylko przyspiesza).
- **Przegląd BALANCE-1 (symulacje, nie obserwacje ludzi —
  `docs/BALANCE1_REPORT.md`)**: czterech graczy-botów (słaby, przeciętny,
  ekspert, przerywający rundy) przez 10 h (1. dzień 60 min, potem 30 min
  dziennie). Po 10 h zostaje 42–90 tys. niewydanych monet (przed zmianą 51–102 tys.) i ~300
  pryzmatów; komplet kosmetyków za pryzmaty jest po ~3,5 h. Nowe ceny
  Warsztatu wydłużają drabinkę monet z 26–45 do 54–95 min gry, ale długofalowego
  ujścia monet i pryzmatów (nowe przedmioty, sezony) nie ma — decyzja
  właścicielki, poza zakresem etapu.
- **Prywatność:** zapis tylko lokalny; statystyki wyłącznie po zgodzie.
  Pasek zgody pojawia się po pierwszej rundzie (na ekranie powitalnym zasłaniał
  przycisk startu); do decyzji nic nie jest wysyłane.

## 5a. Dźwięk

Cały dźwięk jest syntezowany (WebAudio, `SoundEngine`) — zero plików audio.

**Muzyka (v16 „Brzmienie”)** — 15 utworów zapisanych jako dane w
`MUSIC_TRACKS` (tonacja, skala, tempo, perkusja, bas, sekcje akordów
z melodią, forma):

- **Miasto i menu**: 3 spokojne, lo-fi utwory (Neonowy Świt, Nocna Linia,
  Deszcz na Szybie), zmieniają się co pełne przejście (~50 s).
- **Każda dzielnica ma swój motyw** (12): Wir Neonów (Plac), Zielony Impuls
  (Park), Fala Syntez (Port), Glitch w Galerii, Wysokie Napięcie (Dachy),
  Rdzeń Miasta, Ostatni Kurs (Tunele Metra), Targ o Północy (Nocny Bazar),
  Ośmiobitowa Taśma (Fabryka Pikseli), Mgła nad Zatoką (Zatoka
  Hologramów), Pnącza (Wiszące Ogrody), Przesył Danych (Chmura Danych).
  Każdy ma inną progresję akordów, tempo i brzmienie. Misja gra motyw
  swojej dzielnicy (pod kartą startu cicho, perkusja wchodzi na START);
  boss dzielnicy uderza dropem w chwili START.
- **Arena**: każda runda to inny utwór (tasowanie, bez powtórki dwóch
  ostatnich), a po pełnym przejściu (~45–60 s) gra przechodzi do
  następnego — runda 2:00 to 2–3 utwory. Wyzwanie dnia i wyzwanie od
  znajomego: jeden utwór na ziarno, ten sam dla wszystkich.
- **Wewnątrz utworu**: sekcje A (groove) · B (refren z melodią) ·
  C (mostek, inne akordy) · D (drop), przejścia perkusji na końcu sekcji,
  talerz na wejściu, co drugie przejście inny arpeggiator i bas.
  Warstwy rosną z napięciem: 0 tło/wynik · 1 runda · 2 końcówka (szybciej,
  szesnastki hi-hatu, jaśniej; **jeden takt narastania i skok do dropu**,
  potem utwór zostaje i krąży refren → drop, bez zmiany do końca rundy;
  WIELKI FINISZ zrzuca drop od razu, bez drugiego narastania) ·
  3 SZAŁ (melodia w oktawach, jeszcze szybciej). Drop to refren z melodią
  zdublowaną oktawę niżej. Pady „oddychają” ze stopą,
  melodie i pady mają echo i pogłos.
- **Pauza** — muzyka schodzi „pod wodę” (filtr dolnoprzepustowy); arkusz
  pauzy pokazuje „TERAZ GRA” i przycisk **NASTĘPNY**. W rundzie nowy utwór
  przedstawia się małą plakietką „TERAZ GRA” w lewym dolnym rogu (GG-UI-01;
  wcześniej pod paskiem czasu, w miejscu licznika combo).
- **Szafa grająca** (Profil): lista utworów (tempo opisane słowami);
  dotknięcie odtwarza pełną aranżację od refrenu i ustawia ulubiony na
  stałe (Miasto, rundy, misje), „Mieszanka” wraca do zmian. Motywy Rozdziału I
  i utwory menu są od początku; motywy Rozdziału II odblokowuje dojście do
  ich dzielnicy (odprawa bossa mówi „nowa dzielnica i jej utwór”, po
  wygranej plansza „NOWY UTWÓR”, zablokowany wiersz podaje misję).
  Zapis: `save.settings.musicPick` (`'auto'` albo id utworu).

**Efekty**: zjadanie wspina się po skali **bieżącego utworu** (combo gra
razem z muzyką), fanfary, awans rozmiaru, gwiazdki itd. są transponowane
do tonacji utworu (durowe utwory mapują fanfary C-dur na swoją tonikę,
molowe — a-moll). Osobne sygnały: start rundy/misji, „za duże” (głuche
stuknięcie), objęcie i utrata prowadzenia, tarcza, portal, WIELKI FINISZ
(narastanie + uderzenie), karty ewolucji i wybór karty, większy rywal
w pobliżu (bicie serca, najwyżej co 4 s).

Na iPhonie gra prosi o sesję audio „playback”, więc gra także przy włączonym przełączniku
„cicho” (i przy okazji wycisza muzykę z innych aplikacji); każde tapnięcie
wznawia dźwięk, jeśli iOS go przerwał. Muzykę i efekty wyłącza się osobno
w Profilu. Tam też jest „Test dźwięku” (krótka melodia + stan silnika i tryb
iOS). Gdy nie ma `navigator.audioSession` (Chrome na iOS, starsze iOS),
gra odtwarza w tle ciche, zapętlone `<audio>`, które przełącza stronę w tryb
odtwarzania mediów — inaczej przełącznik „cicho” wycisza Web Audio.

## 5b. Ekrany i przepływ (v14 „Czytelność”)

Zasada: na każdym ekranie jedna oczywista akcja, widoczna bez przewijania
(sprawdza `qa/flow.mjs` na 402×874 i 375×667).

- **Start (pierwsze uruchomienie, v17):** logo, jeden przycisk GRAJ,
  „Pierwsza misja · ok. 1 min”, a pod logo **prawdziwa mini-runda**: wir
  sam jeździ po neonowym mieście, wciąga mniejsze obiekty (+punkty), rośnie
  T1 → T4 („ROŚNIESZ · T2”), mija za duże, aż do nich dorośnie, zjada
  mniejszego RYWALA (+250) i zaczyna od nowa co ~12 s. Licznik WYNIK i
  rozmiar jak w rundzie. Bez nawigacji.
- **Miasto (v17.1 — jeden bohater, jeden haczyk):** nagłówek (pierścień
  poziomu gracza z XP, nazwa, monety, pryzmaty, ustawienia) → **karta Core
  City** zajmująca wolną wysokość: LVL, w niebie hasło „Każda runda buduje
  Twoje miasto” i konkret „+16–27% za rundę · nagroda najpóźniej za 7 rund” (zakres od DEVICE-QA-1), nad dźwigiem
  złoty znacznik „NOWY BUDYNEK”, kontury kolejnych budynków (miasto, które
  nadejdzie), w stopce następna nagroda, procent i pasek; dotknięcie =
  wszystkie nagrody → GRAJ w treści ekranu, nigdy przyklejony („runda 2:00
  · +16–27% budowy miasta”) → kafle **Kampania** (następna misja, pełna nazwa
  w dwóch liniach → odprawa) i **Wyzwanie dnia** → skrzynia. Bez pustych
  pasów i bez przewijania (375×667). **VISUAL-1:** miasto na karcie
  pokazuje etap z zapisanego poziomu Core City — LVL 1 fundamenty
  (3 budynki, dźwig, przerywany kontur Wieży Rdzenia jako cel), LVL 2
  latarnie i ruch na ulicy, LVL 3 neonowe szyldy, LVL 4 kładki i
  kolejka, LVL 5 reflektory i drony, LVL 6 Wieża Rdzenia i zorza; z
  każdym poziomem pali się więcej okien, a ładowanie poziomu dalej
  stawia kolejne budynki. Poziom zdobyty w tej sesji odsłania etap raz
  (błysk, światło, „NOWY ETAP · …” pod nagłówkiem); mapa nagród ma
  miniaturę miasta przy każdym poziomie. **GG-CITY-RASTER-01:** Centrum
  jest malowaną panoramą z bitmap (niebo z mglistym miastem, nabrzeże z
  drzewkami i latarniami, 10 typów budynków składanych z dachu, pięter i
  parteru, Wieża Rdzenia); z kolejnych budynków widać tylko 2 następne
  (na miniaturze mapy nagród 1) jako ciemne, mgliste sylwetki (jak dalekie
  miasto), tak samo Wieża Rdzenia przed LVL 6; budowany budynek rośnie piętro po piętrze pod dźwigiem,
  latarnie zapalają się na LVL 2. **GG-CITY-RASTER-02:** elementy etapów
  też są malowane (Paczka B z ChatGPT): dźwig (głowica + powtarzany
  maszt, hak i czerwone światło w kodzie), szyldy w pięciu kolorach
  palety (LVL 3), tor kolejki na filarach, skład kolejki i szklane
  kładki między wieżami (LVL 4), drony (LVL 5); ruch, migotanie i
  światełka zostają w kodzie. Kładki biegną za budynkami, w prześwitach
  między wieżami (nigdy przed budynkiem ani szyldem); szyld ma co trzeci
  budynek pionowy i co trzeci poziomy, zawsze na własnej ścianie i nie na
  sąsiedzie (bez miejsca — bez szyldu); na bardzo niskiej
  panoramie (320×568) mieści się mniej elementów. Etapy, liczba budynków i wysokości bez
  zmian; bez bitmap (zanim się wczytają) rysuje się miasto Canvas. Po LVL 6 Centrum się nie
  zmienia; dalsze poziomy budują Drugi brzeg (CITY-2, `drawShoreScene()`:
  ta sama panorama z boku, te same budynki, dźwig i ulica, plus most,
  nabrzeże i pas rzeki z oszczędnymi odbiciami); po LVL 12 bez zmian
  (§7: bez prestiżu). **GG-CITY-RASTER-02 (runda 2):** Drugi brzeg też
  jest malowany, w stylu Centrum (paczka GLITCH_GULP_Drugi_Brzeg_FINAL z
  ChatGPT + budynki i dźwig z paczek Centrum): po lewej ostatnie bloki
  Centrum i Wieża Rdzenia za drzewkami nabrzeża, malowana woda z
  refleksami (ciemnieje ku dołowi, pod przełącznikiem), mur nabrzeża na
  obu brzegach, most wantowy z bramą przyczółka — przed LVL 7 ciemne,
  mgliste sylwetki (plan), od LVL 7 pełne, z lampami i światłami na
  pomoście; nowy brzeg: działki z 10 typów budynków (sąsiedzi różnych
  typów), rosnące piętro po piętrze pod dźwigiem, 2 następne jako mgliste
  sylwetki (na miniaturze 1), ulica z latarniami i smugami świateł od
  LVL 7; nowy brzeg rozjaśnia się z poziomem (jak okna w Canvas); plac z
  fontanną, ławkami i latarniami (LVL 9; mglisty plan podczas ładowania
  LVL 8 → 9), strumienie fontanny w kodzie (LVL 10); Wieża Brzegu za
  placem — mglisty cel do LVL 10, rośnie pod dźwigiem w LVL 11 → 12, na
  LVL 12 pełna, z pulsującą latarnią, zorzą, reflektorami i ciepłym
  światłem na nabrzeżu i wodzie; szyldy od LVL 9. Przed LVL 6
  (zablokowany) widać tylko plan. Etapy, działki, ich kolejność i
  wysokości bez zmian; bez bitmap rysuje się dotychczasowy Drugi brzeg
  Canvas. Na bardzo niskiej panoramie (320×568) cały sektor leży pod
  nagłówkiem (jak w Canvas) — tam jest przyciemniony, by nagłówek został
  czytelny. Żywa scena Areny z v17 zeszła z Miasta
  (dwa duże, ruchome panele to był nieporządek i zabierały miastu rolę
  haczyka); mini-runda została na ekranie powitalnym.
- **Dzielnice:** poziomy pasek dzielnic (VISUAL-1: każda dzielnica ma
  własną panoramę, rozświetlaną misjami; „TERAZ” = dzielnica następnej
  misji, „NASTĘPNA” = ta, którą otworzy jej boss; ekran otwiera się na
  „TERAZ”; świeżo otwarta raz „wskakuje”) → nazwa i postęp → karta
  „NASTĘPNA MISJA” z GRAJ → historia dzielnicy (NELA) → lista misji
  (kod, nazwa, pierwszy cel z ikoną, gwiazdka medalu). Dotknięcie misji =
  odprawa; zablokowana mówi, którą misję najpierw ukończyć.
- **Wynik misji:** wynik / czas / medal, NELA, nagroda, XP, karta następnej
  misji, „GRAJ Mxx”, POWTÓRZ / DZIELNICE, „Wróć do Miasta”.
- **Wynik Areny:** wynik, rozmiar i miejsce, haczyk (rekord / wyzwanie),
  linia „co da następna runda” (FTUE-3, §1a), jedna karta NAGRODY
  (monety, XP, Core City — przy awansie znacznik „LVL n” i „Nowy etap
  miasta: …”, pod paskiem części przyrostu), tabela (pod nią „Miejsce
  liczy się według punktów…”), pasek akcji: ZAGRAJ JESZCZE RAZ, pod nim
  ×2 MONET · REKLAMA i WYZWIJ ZNAJOMEGO tej samej szerokości, „Wróć do
  Miasta” — dopóki gracz nie zna Miasta (bez wizyty po rundzie, < 3 rund, bez misji)
  ten sam przycisk nazywa się „Menu główne” (CG-QA-01). Ukończona misja dnia to złota
  karta „MISJA DNIA UKOŃCZONA · nazwa · +N monet” (CG-QA-02; nagroda jak dotąd, raz dziennie).
- **Karty nagród i odblokowań (DEVICE-QA-1):** jeden komponent; przyciski
  na osi tekstu (na szerokim ekranie ikona z lewej, tekst i przyciski
  wspólnie wyśrodkowane), licznik „Nowość n z N”, przycisk z akcją tylko
  wtedy, gdy prowadzi dalej (WARSZTAT, DZIELNICA, WYZWANIA); karta bez
  akcji (skrzynia, wzmocnienia) ma jeden przycisk DALEJ / ŚWIETNIE.
- **Warsztat:** zakup w stałym miejscu karty podglądu, nic nie zasłania kart
  (WORKSHOP-BUY); na telefonie karta zostaje przypięta nad przewijaną listą
  i na ten czas się zwęża; na najciaśniejszych ramkach (niski ekran poziomy,
  szerokość do 340 px) karta nie ma ramki z opisem; podglądana
  Smuga / Efekt / Finisz podpisuje podgląd swoją nazwą, Finisz pokazuje
  baner „WIELKI FINISZ!” w swoim kolorze.
- Usunięte jako szum: napisy „VECTOR HOLE” nad tytułami zakładek,
  przyciski POWRÓT/DO MIASTA tam, gdzie jest dolna nawigacja.

## 5b2. Duże ekrany (v21 „Komputer”)
- Gra powstała od telefonu; na komputerze nie jest już małym telefonem na
  środku monitora.
- **W rundzie** obraz skaluje się do ekranu: komputer widzi mniej więcej
  tyle miasta co telefon (skala √(pole ekranu / 500 000), od 1 do 2,2), więc
  wir i obiekty są duże, a gracz na monitorze nie widzi dalej niż na
  telefonie. Telefony bez zmian.
- **Układ poziomy** (FTUE-2: każdy ekran w poziomie, szerszy niż 1,25×
  wysokość i od 560 px — wcześniej tylko od 960 px, więc telefon obrócony
  poziomo i małe ramki portali dostawały ucięty układ pionowy):
  nawigacja jako pasek po lewej, każdy ekran w dwóch kolumnach —
  Miasto: Core City | GRAJ, kafle i skrzynia; Dzielnice: wszystkie 12
  dzielnic naraz | następna misja i lista; Warsztat: duży podgląd |
  wiry w 2 kolumnach; Wyzwania: mapa dnia | ZAGRAJ, seria, misja dnia;
  wyniki: wynik i nagrody | ranking i przyciski. Pierwszy ekran to szeroka
  scena z żywym demem. Samouczek na komputerze mówi o myszy, nie o palcu.
- **Wariant kompaktowy** (FTUE-2, ekran w poziomie niższy niż 620 px:
  telefon obrócony, Poki 640×360 / 836×470 / 1031×580, CrazyGames
  800×450): węższy pasek nawigacji, niższe nagłówki; pierwszy ekran = demo
  po lewej, logo i GRAJ po prawej; Ewolucja — trzy karty obok siebie; w
  rundzie ranking pokazuje lidera i gracza, mniejsza mapka, NELA pod
  zegarem, podpowiedzi przy krawędziach, baner wyżej i mniejszy (nie
  zasłania wiru).
  Okno, które mimo to się nie mieści, przewija się w środku, a jego główny
  przycisk zostaje na ekranie.
- Menu, arkusze i HUD rosną z ekranem (do 1,6×), **nigdy nie maleją
  poniżej 1×** (FTUE-2: przy skali 0,75–0,94 etykiety 9 px miały 7–8 px);
  mapka w rogu rośnie razem z nimi. Telefony i tablety w pionie mają
  dotychczasowy układ. Zasięg widzenia i skala świata w rundzie bez zmian.
- **Długie okna** (FTUE-2, FTUE-2 FIX): DALEJ wyniku misji, akcje wyniku
  rundy (z „Wróć do Miasta”) i ZAGRAJ Wyzwania dnia zostają przy dolnej
  krawędzi, gdy treść się przewija; POWRÓT w Profilu to stopka pod
  przewijanymi ustawieniami; w odprawie i na karcie startu misji cele
  przewijają się nad GRAJ / START (przycisk nigdy nie leży na tekście, w
  poziomie opowieść i cele obok siebie); tekst okien informacyjnych
  przewija się nad przyciskami. Panel HUD lub mapka, pod którą jest wir,
  przygasa. Pasek zgody rezerwuje swoje miejsce (nie zasłania GRAJ ani
  kafli).
- Pasek dzielnic (niskie, wąskie okna — od GG-UI-02 tylko tam, gdzie nie
  mieści się siatka 4×3) przewija się kółkiem myszy, a ucięta krawędź się
  rozmywa.

## 5b3. HUD w rundzie (GG-UI-01 „Premium Game HUD”)

Interfejs aktywnej rozgrywki (Arena, Wyzwanie dnia, wyzwanie znajomego,
Kampania). Hybryda dwóch zatwierdzonych kierunków: **panele główne** w
materiale Premium Neon (granatowa płyta, krawędź cyjan → fiolet → róż, jedna
miękka poświata), **panele drugiego planu** w materiale Premium Minimal
(ciemne szkło i cienka linia, bez poświaty). Bez `backdrop-filter`. Tylko
obraz: wartości, kolejność rankingu, progi, cele i dane mapki są te same.

- **Strefy:** lewy górny róg — pauza (44×44) i kapsuła *czas · drabinka
  tieru · wynik*; prawy górny — ranking (Arena) albo cel misji (Kampania);
  pod zegarem — kolumna: dymek NELA (misje), licznik combo, cel wyzwania
  znajomego, licznik SZAŁ; **lewy dolny — mapka z plakietką dzielnicy**
  (GG-UX-03; prawy kciuk jej nie zasłania), prawy dolny — „TERAZ GRA”
  (ustępuje linii podpowiedzi), linia podpowiedzi obok mapki. Profil →
  Ustawienia → „Położenie minimapy” (LEWA | PRAWA, `settings.minimapSide`,
  domyślnie / przy złej wartości `left`) przenosi mapkę na prawo, a „TERAZ
  GRA” i podpowiedź na drugą stronę; widoczność (`settings.minimap`)
  osobno, bez zmian. Plakietka dzielnicy przylega do zewnętrznej krawędzi
  mapki. Strona nie zmienia się sama w trakcie gry.
- **Drabinka T1–T6:** sześć stopni; ukończone pełne, bieżący wypełnia się
  postępem trybu do następnego tieru, na T6 świeci cała. Plakietka i
  drabinka w kolorze tieru (T1 cyjan, T2 róż, T3 złoto, T4 fiolet, T5
  srebro, T6 zieleń). Awans = krótki błysk plakietki i stopnia. Ostatnie
  10 s: zegar różowy, pulsuje.
- **Ranking:** nagłówek „PUNKTY” (022) z plakietką miejsca `#3/6`; wiersz
  gracza w cyjanowej ramce, lider z koroną; w tle wiersza pasek = udział
  w wyniku lidera. Wyzwanie dnia ma własną linię „WYZWANIE DNIA” nad
  nagłówkiem (w jednym wierszu wypychała plakietkę miejsca poza telefon).
  Tylko nagłówek reaguje na dotyk (zwija listę); wiersze przepuszczają
  dotyk do planszy.
- **Cel misji:** kod misji z odprawy (`missionCode()`), wiersz = ikona z
  planszy, opis, licznik; cel liczony ma segmenty (do 8 kroków) albo pasek;
  **boss** (landmark dzielnicy) ma własny, wyróżniony wiersz; długi opis
  zawija się w panelu. Wiersze złodzieja / kruchego wiru / tarczy bez zmian.
- **NELA w misji:** dymek pod zegarem, obok celu — nigdy na środku planszy
  (zasłaniał wir). Stoi w miejscu; gdy wir pod niego wjedzie, przygasa jak
  każdy panel. Combo przesuwa się pod dymek. Dotknięcie zamyka. Teksty,
  czas i kolejność bez zmian.
- **Combo / wyzwanie znajomego / SZAŁ** (canvas, `drawHudStack()`): jedna
  kolumna, skalowana z interfejsem, nigdy jedno na drugim.
- **Baner na środku a kolumna pod zegarem:** jeśli napis mieści się
  czytelnie obok widżetów, zajmuje wolny pas (decyzja raz na baner — nie
  skacze); jeśli nie, zostaje na miejscu, a widżety na ten czas przygasają.
  Podtytuł, który nie mieści się w 10 px, łamie się na dwie linie.
- **Mapka:** ten sam prostokąt, skala, dane i reguły co wcześniej (każdy
  obiekt, rywale, gracz, kadr kamery, strefy glitcha, nazwa dzielnicy; w
  **ciemności** tylko plansza i wiry). Nowy jest rysunek: prawdziwa siatka
  ulic i kwartały w barwach dzielnic (dzielnica gracza jaśniejsza — ta sama
  informacja co plakietka), tło malowane raz i buforowane; drobne obiekty to
  ciche kropki, ważne (węzeł, pylon, brama, złoty rdzeń) — romby, boss —
  romb z otworem; rywal większy od gracza = czerwona kropka, mniejszy =
  jasny pierścień; gracz = największy znacznik (cyjan z białym środkiem).
- **Wąskie telefony:** poniżej 380 px z kapsuły znikają ikony zegara /
  gwiazdki (kolor nadal odróżnia czas od wyniku), poniżej 350 px ranking i
  cel są węższe. Test: `node qa/ui1.mjs`.

## 5b4. Ekrany menu (GG-UI-02 „Premium Game Experience”)

Miasto, Dzielnice, odprawa, Warsztat, wyniki i karty nagród w rodzinie HUD
(GG-UI-01): **panel główny** ekranu = granatowa płyta z krawędzią cyjan →
fiolet → róż, **panele pomocnicze** = ciemne szkło z cienką linią, **złota
krawędź** = nagroda albo zakup. Kolor coś znaczy: cyjan — Twoje / aktywne /
główna akcja, złoto — nagroda i cena, zieleń — ukończone / do odebrania, róż
— zagrożenie i boss. Bez `backdrop-filter`. Zatwierdzona hybryda makiet A i B
(`design/ui2/`). Tylko obraz: żadna reguła, cena, nagroda ani pole zapisu.

- **Miasto:** panorama Core City jest tłem ekranu (na telefonie od krawędzi
  do krawędzi; `drawCityScene()` bez zmian; od GG-CITY-RASTER-01 Centrum malowane z bitmap), herb **LVL**, kapsuła
  „Następna nagroda” z procentem i **szyną LVL 1–6** (poziomy osiągnięte
  pełne, bieżący z rzeczywistym ładunkiem; zbudowane miasto LVL 6 zachowuje
  pasek swojej powtarzalnej premii). CITY-2: nad kapsułą mały przełącznik
  „Centrum / Drugi brzeg”; w widoku Drugiego brzegu szyna 7–12 (krótki
  pasek przed 7 = ładowanie LVL 6), a pas rzeki leży pod przełącznikiem. **GRAJ** to największy przycisk, z
  wirem gracza w aktualnie założonym wyglądzie. Kafle Kampanii i Wyzwania
  dnia mają pas nagłówka w kolorze trybu; gotowa skrzynia — złotą krawędź.
  Na bardzo niskiej panoramie (320×568) dźwig stoi, ale plakietka „NOWY
  BUDYNEK” nie jest rysowana (nachodziła na tekst).
- **Dzielnice:** liczniki całej kampanii („ODBUDOWANE DZIELNICE x/12”,
  „MISJE x/240”); kafle z numerem **01–12** i jednym znacznikiem stanu
  (odbudowana ✓ / otwarta „9/10” / zamknięta), wybrana w białej ramie,
  następna w przerywanej. Telefon wysoki: **wszystkie 12 naraz, siatka
  4×3**. Telefon niski (do 700 px wysokości): jeden rząd całych kafli — po
  cztery, na 320 px po trzy — przyciągany do krawędzi kafla, żeby karta
  następnej misji została w widoku. Poziomo i desktop: dotychczasowa siatka
  gry (na desktopie z numerem i znacznikiem; w niskich ramkach numer stoi
  przed nazwą, a stan mówi linia statusu z plakietką TERAZ / NASTĘPNA).
  Nagłówek dzielnicy w jej kolorze. Lista misji to **trasa** (węzeł na
  misję: zielony = ukończona, złoty = do zagrania); misja z bossem ma znak
  **BOSS**.
- **Karta misji / odprawa:** cel bossa (krok z landmarkiem) na własnej,
  różowej płytce z większą ikoną i znakiem BOSS; odprawa ma nagłówek w
  kolorze dzielnicy. Na niskim telefonie **GRAJ jest przypięty nad
  nawigacją**, a cele, czas, nagroda i warunki gwiazdek przewijają się nad
  nim (na końcu karty przycisk stoi na swoim miejscu — nic nie zostaje
  zakryte).
- **Warsztat:** scena podglądu z nazwą, **plakietką stanu** (WYPOSAŻONE /
  DO KUPIENIA / ZA MAŁO MONET albo PRYZMATÓW / NAGRODA) i opisem wyglądu,
  który zostaje przy podglądzie w każdym układzie; kategorie jako jeden
  przełącznik; **karty kolekcjonerskie** (duży żywy wir, nazwa, jedna
  pigułka stanu lub ceny, w rogu znak źródła: zestaw startowy / monety /
  pryzmaty / nagroda). Liczba kolumn zależy od szerokości: 2 na 320 px, 3 od
  360 px, więcej na szerokich ekranach; w niskich ramkach poziomych karty są
  niskie (wir obok nazwy). **Rzadkości kosmetyków nie ma** — znak mówi
  tylko, skąd przedmiot pochodzi. Wysokość wiersza podglądu wyznacza sam
  podgląd, więc dotknięcie karty niczego nie przesuwa (WORKSHOP-BUY).
- **Wynik Areny:** kompozycja jak dotąd (wynik, kafle rozmiaru i miejsca,
  zapowiedź, nagrody, ranking, pasek akcji); nagrody jako **dwa kafle
  (monety, XP) i szeroka karta Core City**. Zasady pierwszego wyniku (bez
  ×2, „Menu główne”), reklam, kolejność i animacje bez zmian.
- **Wynik misji:** gwiazdki na złotej płycie; reszta w materiałach rodziny.
- **Karty nagród** (Core City, skrzynia, odblokowania): karta-trofeum w
  kolorze nagrody, tytuł zdarzenia na wstążce u góry, źródło w pigułce.
- **Nagroda dzienna, arkusze:** spokojny materiał; znacznik odebranego dnia
  to mały znak w rogu kafla (wcześniej leżał na kwocie).
- **Nawigacja:** zwykły pasek przy dolnej krawędzi (bez pływającego doku), z
  odstępem na wskaźnik gestów; zakładki min. 44 px.
- **Wejście ekranu:** kolumna wsuwa się, ale nigdy nie startuje od pełnej
  przezroczystości (na wolnych klatkach menu bywało niewidoczne do sekundy).
- Test: `node qa/ui2.mjs`. Raport: `docs/GG_UI_02_REPORT.md`.

## 5c. Języki, platformy i zapis (v19 „Premiera”)

- **Języki:** polski (źródłowy) i angielski. Gra wybiera język przeglądarki
  (polski dla `pl-*`, angielski dla pozostałych i gdy przeglądarka nie podaje języka); Profil → Ustawienia →
  Język przełącza i zapamiętuje. Paczka CrazyGames bierze język z CrazyGames SDK
  (`SDK.user.systemInfo.locale`: `pl`, `pl-PL` → polski; każdy inny, brak albo błąd SDK → angielski), a nie z
  przeglądarki; wybór w Profilu ma pierwszeństwo, wybór automatyczny niczego nie zapisuje (GitHub Pages bez zmian). Nazwy języków w języku
  interfejsu: „Polski | Angielski” po polsku, „Polish | English” po angielsku (CG-QA-03). Zmiana języka
  przeładowuje stronę; w paczce wybór jedzie razem z przeładowaniem w adresie strony (`#lang=en`,
  czytany i usuwany przy starcie), bo Data Module zapisuje z opóźnieniem (1–30 s), a zapis sprzed
  przeładowania mógł jeszcze nie dotrzeć (CG-QA-05). Tłumaczenie to warstwa na wyjściu
  (`I18N_EN`), więc nowy polski tekst wymaga wpisu w słowniku (pilnuje
  `qa/v19.mjs`). Nazwy dzielnic, utworów i misji mają angielskie odpowiedniki
  (Plac Neonów → Neon Square, Wir Neonów → Neon Vortex…). Daty (Wyzwanie
  dnia) nie idą przez słownik: `formatDayMonth()` pisze je w języku gry
  („29 PAŹDZIERNIKA” / „OCTOBER 29”, GAME-READY-1).
- **Ustawienia sterowania (pauza → STEROWANIE; CG-QA-06, R2-02/03):** „Czułość” zawsze. „Tryb
  sterowania” (PRZECIĄGANIE | JOYSTICK, GG-UX-03) tylko na urządzeniach z dotykiem (zdarzenia dotyku lub
  `maxTouchPoints`, także laptop dotykowy) — zmienia wyłącznie sterowanie dotykiem. „Sterowanie”
  (MYSZ | KLAWIATURA, ARENA-FIX-1) tylko w Arenie i tylko z myszą / gładzikiem (patrz §3). „Haptyka” tylko
  tam, gdzie wibracja może zadziałać: przeglądarka ma `navigator.vibrate`, główny wskaźnik to palec
  (`(pointer: coarse) and (hover: none)`) i strona nie jest w ramce innej domeny (Chrome blokuje tam
  `vibrate()`) — w praktyce GitHub Pages na Androidzie; nigdy w paczce CrazyGames (zawsze ramka
  portalu), na PC, laptopie dotykowym ani w Safari na iPhonie. Gdzie wiersza nie ma, gra nie wywołuje
  wibracji; zapisane ustawienia zostają. W paczce CrazyGames nie ma też wiersza „Wibracje” w
  Ustawieniach Profilu (R3-01, decyzja właścicielki; na GitHub Pages zostaje). Arkusz pauzy nie ma już „ZMIEŃ WYGLĄD” (R2-01, decyzja
  właścicielki) — wygląd zmienia się w Warsztacie między rundami.
- ~~Energia per platforma~~ — v22: energii nie ma nigdzie (§5).
- **Zapis:** na GitHub Pages lokalnie w przeglądarce (jak dotąd) + **kopia zapasowa**
  w Profilu: kod `VH1.…` do skopiowania i wczytania na innym urządzeniu (paczka CrazyGames
  nie pokazuje tego panelu — R3-03, decyzja właścicielki: zapisuje Data Module; kod i format
  zostają, a komunikat o uszkodzonym zapisie w paczce nie odsyła do kodu). Profil nie pokazuje
  technicznego ID gościa (R3-08): „Grasz jako: Gość” albo nazwa gracza, a liczby (dni w grze,
  sesje, rundy, misje) jako cztery kafelki; `guestId` w zapisie bez zmian. Gra prosi
  przeglądarkę o trwałe przechowywanie danych. (Wersja webowa uruchomiona na domenie
  CrazyGames — nie paczka — ma dawne lustro v19 w module danych portalu; przy różnicy
  wygrywa zapis z większym postępem.)
- **Paczka CrazyGames (CRAZYGAMES-BASIC-1, CG-DATA-1):** ta sama gra z tych samych plików;
  `tools/export-crazygames-basic.mjs` stawia znak dystrybucji w stronie paczki. W paczce
  nie ma reklam (także demonstracyjnej), ofert za reklamę, WYZWIJ ZNAJOMEGO ani pytania
  o statystyki. Mysz blokuje się po kliknięciu planszy (§3). Nagrody i balans bez zmian.
  **Zapis paczki (CG-DATA-1) idzie wyłącznie przez Data Module CrazyGames SDK v3**
  (oficjalny skrypt SDK w `<head>` paczki; z SDK używane są tylko zapis i zdarzenia rozgrywki): gość —
  w przeglądarce, przez SDK; zalogowany gracz — na koncie CrazyGames, z synchronizacją
  urządzeń. Logowanie nie jest wymagane i gra nie ma własnego ekranu logowania. Przy
  zalogowaniu CrazyGames przeładowuje grę z danymi konta (konto bez danych przejmuje
  postęp gościa); od chwili zalogowania strona nic więcej nie zapisuje ani nie odczytuje
  (także „napraw zapis”, reset profilu i kod kopii zapasowej), żeby postęp gościa nie
  trafił na konto, które już ma swój. SDK 3.8.0 umie też przełączyć dane na konto bez
  przeładowania (CG-DATA-2), dlatego komunikat „Zalogowano na konto CrazyGames” ma tylko
  ODŚWIEŻ i nie da się go zamknąć; w trakcie rundy pojawia się po jej końcu (ta runda nie
  jest zapisana). Wylogowanie odświeża stronę jako gość.
  Paczka nie czyta ani nie pisze własnego klucza `vectorHoleSave_v1` w `localStorage`
  (stare zapisy z niewydanych paczek testowych zostają nietknięte i nieużywane —
  decyzja właścicielki). Gra czeka na `SDK.init()` (maks. 20 s; zwykle ułamek sekundy) —
  w tym czasie strona paczki pokazuje statyczny ekran ładowania po angielsku: GLITCH GULP,
  wirujący wir, po 3 s „Connecting to CrazyGames saving…”, bez paska postępu (CG-DATA-2);
  gdy SDK
  nie działa (zablokowany skrypt, błąd, brak odpowiedzi, poza CrazyGames, wyłączony
  Data Module), zapis jest „niedostępny”: gra działa z pamięci, nic nie zapisuje ani nie
  usuwa i mówi „Nie udało się połączyć z zapisem CrazyGames…”. **Zdarzenia rozgrywki
  (CG-QA-07):** paczka wysyła do tego samego SDK `gameplayStart` / `gameplayStop` (wymóg
  CrazyGames dla zintegrowanego SDK także na Basic Launch; od pierwszego `gameplayStart` portal
  mierzy rozmiar i czas ładowania): start rundy Areny i Wyzwania, START na karcie misji (nie samo
  jej pokazanie — R3-04: świat stoi, „zegar ruszy po dotknięciu”), wznowienie po pauzie i
  przedłużenie misji (revive) — start; pauza (także po utracie fokusu, bo gra naprawdę staje i
  czeka na WZNÓW), oferta przedłużenia po końcu czasu, koniec rundy lub misji, wyjście — stop;
  wznowienie do karty startowej albo do oferty nie wysyła startu; nigdy dwa razy z rzędu. `loadingStart/Stop` nie są wysyłane (opcjonalne,
  gra nie doładowuje niczego po starcie), `happytime` i reklamy też nie. **Reset profilu
  (CG-QA-04, decyzja właścicielki):** paczka nie pokazuje przycisku RESETUJ PROFIL (w Preview
  nie działał); tekst prywatności mówi, jak usunąć dane (dane strony w przeglądarce / kontakt
  z CrazyGames). Na Full Launch dochodzą reklamy z osobną decyzją; GitHub Pages działa jak dotąd.
- **Ochrona zapisu (PX01):** gra nigdy po cichu nie nadpisuje zapisu, którego
  nie umie w pełni odczytać — ani przy wczytaniu, ani żadnym późniejszym
  autozapisem. Zapis z nowszej wersji gry („Zapis z nowszej wersji gry” →
  ODŚWIEŻ), uszkodzony („Zapis jest uszkodzony” → ZACZNIJ OD NOWA albo kod
  kopii) albo z częścią danych w złym formacie („Część zapisu jest
  uszkodzona” → NAPRAW ZAPIS) gra pokazuje z pamięci i nic nie zapisuje,
  dopóki gracz sam nie wybierze wyjścia; wtedy oryginał trafia pod klucz
  `vectorHoleSave_v1.rescue`. Migracja starszego zapisu zapisuje się dopiero
  po sprawdzeniu wyniku i po kopii oryginału pod `vectorHoleSave_v1.bak`.
  Gdy gra jest otwarta w dwóch kartach, karta ze starszym stanem przestaje
  zapisywać i prosi o odświeżenie („Gra jest otwarta w innej karcie”).
  Kopia w chmurze portalu, której ta wersja nie odczyta, zostaje nietknięta,
  a do chmury trafia tylko zapis, który udało się zapisać lokalnie. Gdy
  przeglądarka nie pozwala odczytać danych, gra mówi „Zapis nie działa” i nic
  nie zapisuje. Reset w Profilu zablokowanego zapisu wymaga udanej kopii
  `.rescue` — inaczej nic nie jest usuwane (GitHub Pages: reset usuwa tylko
  `vectorHoleSave_v1`, kopie `.bak`/`.rescue` zostają, gra nigdy sama ich nie czyta).
  **Paczka CrazyGames (CG-DATA-2 R1, decyzja właścicielki; od CG-QA-04 bez przycisku w paczce —
  kod zostaje):** świadomy reset usuwa
  z Data Module `vectorHoleSave_v1`, `vectorHoleSave_v1.bak` i `vectorHoleSave_v1.rescue`
  (każdy klucz osobno, bez `clear()`; najpierw kopie, na końcu zapis, każdy sprawdzony
  odczytem). Gdy zapis jest zablokowany (inna karta, zalogowanie, brak połączenia
  z zapisem CrazyGames, zapis nieczytelny albo z nowszej wersji), reset nic nie usuwa
  i mówi „Profil nie został zresetowany”; gdy SDK odmówi usunięcia któregoś klucza —
  „Nie udało się zresetować profilu” (bez przeładowania, zapis, jeśli został, działa dalej).

## 6. QA (boty)

`node qa/run-all.mjs` — przypadki brzegowe, funkcje v11, grafika v12,
**design v13** (`qa/design.mjs`: pierwsze sekundy, wyścig, sterowanie,
ścieżka nowicjusza, mapa dnia, podpowiedź za dużego obiektu,
teksty, układ na telefonach 402×874 / 402×740 / 375×667 i aplikacja
z ekranu głównego iPhone'a 13 Pro), **przepływ v14** (`qa/flow.mjs`: ekran
startu, Miasto bez przewijania i bez przyklejonych elementów, GRAJ następnej
misji w Dzielnicach bez przewijania, odprawa, podgląd następnej misji
w wyniku, dymki NELA, Warsztat: dotknij = załóż, zakup wymaga
potwierdzenia), kariera 20 rund Areny, 30 pierwszych misji,
**systemy v15** (`qa/v15.mjs`: 240 misji kompletnych i skalibrowanych,
start na dotknięcie, wzmocnienia, gwiazdki, skrzynie gwiazd,
przyczyny porażki, pożyczka NELA, migracja zapisu v11→v12, odprawa na
375×667) i **trudność v15** (`qa/difficulty.mjs`: każda z 240 misji
grana przez bota-eksperta i bota „casual” w prawdziwym limicie; krzywa
musi rosnąć, EKSTREMALNE ≤ 55% dla „casual”, każda misja wykonalna),
**dźwięk v16** (`qa/audio.mjs`: każdy z 15 utworów się kompiluje, każdy
takt melodii ma 16 kroków, każda dzielnica ma motyw; render offline przez
prawdziwy mikser — bez przesterów i ciszy, utwory rundy w paśmie 8 dB,
menu cichsze, warstwy rosną z napięciem, limit głosów; drop w końcówce,
rotacja Areny, Daily = jeden utwór na ziarno, boss od dropu, pauza „pod
wodą”, NASTĘPNY, plakietka TERAZ GRA, Szafa grająca z zablokowanymi
utworami, stres 60 zmian scen, runda bota z włączonym dźwiękiem),
**dwa tryby v22** (`qa/v22.mjs`: zero śladów energii w kodzie i DOM,
15 rund Areny / 6 Wyzwań dnia / 15 prób misji pod rząd przy 0 monet,
pierwsze uruchomienie = runda Areny z całym bestiariuszem, postęp kampanii
nie zmienia rundy Areny i odwrotnie, ta sama kolejność odblokowań przy obu
kolejnościach gry, każdy tryb sam opłaca swoje zakupy (boty), podpowiedzi
pierwszej rundy tylko przy wahaniu i po angielsku, migracja v12 → v13
i ponowne wczytanie, pryzmaty: wzmocnienie za 4 ◆, kosmetyki),
**druga runda FTUE-1** (`qa/ftue1.mjs`: wynik pierwszej Areny bez karty i
reklamy, powtórka prosto do 2. rundy, Warsztat/Wyzwania po animacji wyniku,
kafelek kampanii po 3. rundzie, kalendarz przy 2. wizycie w Mieście i po
ponownym uruchomieniu, zapisy po 1, 2, 3+ rundach, z ogłoszoną i
nieogłoszoną kampanią, po angielsku; na 390×844, 375×667, 844×390, 1280×720),
**opuszczona runda** (`qa/leave-run.mjs`: wejście i natychmiastowe wyjście
nie zmienia zapisu — także 5× pod rząd i po ponownym uruchomieniu;
runda przerwana po zjedzeniu jednego obiektu i po większym wyniku płaci
tylko częściowe monety i XP według formuł, bez Core City, premii, misji dnia
i zaliczenia rundy (R1); ukończona runda płaci pełne nagrody; istniejący
zapis, izolacja od kampanii, bramki po ukończonych rundach, Wyzwanie
dnia),
**pierwsze 5 minut FTUE-3** (`qa/ftue3.mjs`: świeży profil od ekranu
powitalnego do 3. wyniku prawdziwymi przyciskami z botem „casual” na
stałych ziarnach — dotknięcia, pauzy pełnoekranowe, pierwszy kęs, kęsy
w 10 s, najdłuższa przerwa bez kęsa, miejsca, model osi czasu; pierwsza
runda z dwiema kartami przy 25–30 s i 60–65 s (R4-02), „NOWOŚĆ · EWOLUCJA”
w 1.; Wyzwanie dnia, wyzwanie
znajomego i weterani bez zmian; krawędź miasta: rywal i fragment w rogu
i przy ścianie, nic bez dociśnięcia, boty bez zmian, zasady rozmiaru,
koszt; linia następnej rundy: obie bramki, Warsztat z kampanii, Core
City blisko / daleko / po LVL 6, tylko odczyt zapisu, obietnica się
spełnia, po angielsku; istniejący gracz, ponowne uruchomienie; wynik
z linią w 17 ramkach telefonów, Poki, CrazyGames, tabletu i komputera;
`--measure=N --root=DIR` porównuje pierwszą sesję z inną wersją).
Późniejsze zestawy w `run-all` — platformy FTUE-2 (`qa/responsive.mjs`,
`qa/devices.mjs`), VISUAL-1 (`qa/visual1.mjs`), 240 misji CONTENT-1
(`qa/content.mjs`), symulacje BALANCE-1 (`qa/balance1.mjs --quick`),
wydajność MOBILE-PERF-1 (`qa/perf1.mjs`), instrukcje (`qa/instructions.mjs`)
— pełna lista z opisem: `qa/README.md`.
Wspólny bot kampanii (`CAMPAIGN_BOT` w `qa/lib.mjs`) omija strefy
glitcha, w ciemności widzi tylko krąg światła i idzie za strzałką,
odkleja się, gdy utknie (bram impulsu i portali nie używa celowo —
czasy są liczone bez nich). Czasy misji
kalibruje `node qa/calibrate.mjs 10 4` (wynik wklejany do
`MISSION_BOT_TIME`) — po każdej zmianie misji, krzywej wzrostu lub
zwrotów akcji. Bot „casual” (`ARENA_BOT`,
styl `casual`) widzi tylko ekran, reaguje co ~0,4 s i celuje w najbliższy
kąsek — to nim mierzymy decyzje projektowe.

Układ: aplikacja ma wysokość `100dvh` — na iPhonie w Safari `100vh` nie
uwzględnia paska narzędzi i chowało pod nim dolną nawigację oraz przycisk
resetu profilu. W aplikacji z ekranu głównego pasek statusu jest czarny
(`black`), bo przy przezroczystym WebKit na iPhone'ach z notchem zaniżał
wysokość widoku (czarny pas, ucięta minimapa). Chromium w testach nie odtwarza paska Safari, więc test
sprawdza też, że reguła `100dvh` jest w arkuszu.

Progi wydajności w `qa/` mierzą renderowanie programowe (SwiftShader);
czas klatki zależy od maszyny — porównuj z bazą na tej samej maszynie.

## 6a. Panel testowy (v23, tylko dla twórców)
Nie jest częścią gry dla gracza: bez kodu dewelopera nie ma go w DOM.
Otwieranie: Profil → 7 szybkich stuknięć w „Grasz jako” (R3-08; dawniej „ID gościa”; albo `?dev`
w adresie) → kod → boczny przycisk DEV. Każda akcja działa tylko
w **trybie testowym** — osobny zapis; prawdziwy postęp nie jest ruszany
i wraca po „ZAKOŃCZ TESTY”. Panel nie zmienia balansu ani zasad: używa
funkcji gry, a jedyne haki w rdzeniu są nieaktywne poza trybem testowym.
Szczegóły i zakres: `docs/CHANGELOG.md` (v23), testy `qa/dev-panel.mjs`.

## 7. Świadomie niezbudowane / decyzje dla właściciela

- Brak backendu: rankingi i konta są lokalne; zapis w chmurze tylko w paczce CrazyGames,
  przez Data Module portalu (CG-DATA-1), bez własnego serwera.
- Brak PWA/service workera i `og:image` (decyzja właścicielki; zasada trzech
  plików uchylona 18.10.2026 — przeszkodą nie są już pliki, tylko własny
  mechanizm aktualizacji service workera).
- Pacer to ukryte dopasowanie trudności (standard w grach casual); ekspert
  grający jak bot „greedy” nadal wygrywa wysoko — to celowe.
- Kamera zatrzymuje się na krawędzi świata, więc przy brzegu dziura może
  wjechać pod panel wyników lub minimapę — od FTUE-2 FIX ten panel /
  mapka przygasa, dopóki wir jest pod nim.
- „Narożny azyl”: środek dziury jest trzymany o promień od krawędzi, więc
  mały rywal w rogu bywał poza zasięgiem dużej dziury. Od FTUE-3 wir
  gracza dociśnięty do brzegu wciąga to, co leży w rogu i przy ścianie
  (§2); boty nadal nie — świadomie, żeby nie utrudniać gry (mały gracz
  w rogu jest przed nimi bezpieczny).
- Linki wyzwań wysłane z v12 otwierają w v13 inną mapę (ścieżki energii i
  uczty zużywają dodatkowe losowania z ziarna). Wyzwania i Wyzwanie dnia
  używają stałego „par” pacera (bez historii gracza), więc są porównywalne.
- `CONFIG.legal` (wydawca, kontakt) do uzupełnienia przed komercyjną
  premierą.
- Pliki w `design/` to oryginalne makiety (paleta, układ ekranów, katalog
  obiektów, plansze finałowe). Paleta z `design/reference/asset_bible.svg`
  obowiązuje; układy ekranów od tamtej pory ewoluowały (v12/v13).
- **v22 — do obserwacji po premierze:** progi odblokowań (Warsztat po
  2 rundach / M02, Wyzwania po 3 rundach) i czasy podpowiedzi pierwszej
  rundy (`CONFIG.unlockGates`, `CONFIG.coach`) to propozycja — warto je
  dostroić po danych D1/D7 (`coach_hint`, `coach_learned`, `booster_prisms`).
  Rozdział II używa malarzy podłóg z Rozdziału I w nowych kolorach
  (`DISTRICT_FLOOR`), nie osobnej grafiki dzielnic. Bot „casual” jest
  przybliżeniem człowieka — prawdziwe testy z graczami mogą przesunąć
  krzywą (wystarczy zmienić `DIFFICULTY.timeFactor`).
- **FTUE-3 — hipotezy do pomiaru (nie wynik):** pierwsza runda bez kart
  (od R4-02 z dwiema kartami w 25–30 s i 60–65 s — porównać te same
  wskaźniki przed i po R4-02) i linia „NASTĘPNA RUNDA” mają podnieść odsetek graczy, którzy kończą
  1. rundę i zaczynają 2. i 3. (`run_start` z `playCount`, `run_end`
  `completed`, nowe zdarzenie `result_next` {hook, rounds, runs}; karty
  w 2. rundzie: `evolution_offer` / `evolution_pick` / `evolution_skip`).
  Porównać D1 i liczbę rund w pierwszej sesji przed i po wydaniu; bez
  danych od graczy nie twierdzimy, że retencja wzrosła.
