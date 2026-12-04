# Dobór skilli, modelu, effortu i trybu

Wczytywane przez koordynatora na etapie 1 (karta zadania). Wybierz **najtańszy wariant,
który wykona krok dobrze**. W razie wątpliwości między dwoma poziomami bierz wyższy
tylko dla kroków z ryzykiem dla zapisu, ekonomii, publikacji lub wydajności.

## Model i effort wykonawcy

| Rodzaj pracy | Model | Effort |
|---|---|---|
| Inwentaryzacja plików, podsumowanie logów, sumy kontrolne, mechaniczne edycje dokumentacji | `haiku` | `low` |
| Uruchomienie testów i odczyt wyników, aktualizacja CHANGELOG/dokumentacji, drobna poprawka CSS lub tekstu (+`I18N_EN`) | `sonnet` | `low` |
| Wdrożenie grafiki według istniejącego wzorca (nowe bitmapy w module `data:`, podmiana tekstury), mała zmiana UI w menu | `sonnet` | `medium` |
| Nowa mała funkcja UI/menu, rozbudowa testów `qa/`, nowy wzorzec wczytywania grafiki | `sonnet` | `high` |
| Grafika lub efekt w pętli renderu według istniejącego wzorca (bitmapy, cache sprite'ów, kolejność warstw), bez zmian rozgrywki, kolizji ani progów `qa/perf1.mjs` | `sonnet` | `high` |
| Rundy poprawek po recenzji z samymi ustaleniami DROBNE | `sonnet` | `medium` |
| Rozgrywka, balans, ekonomia, zapis/migracja, nowy mechanizm renderu lub zmiana progów wydajności, workflow/skrypt wydania, bezpieczeństwo, trudny błąd, refaktor między modułami | `opus` | `high` |
| Zadanie z wiersza `sonnet` po jednej nieudanej rundzie (recenzja: BLOKUJĄCE lub WAŻNE poza zakresem drobnej poprawki) | `opus` | `high` |
| To samo, ale po dwóch nieudanych rundach albo przy bardzo szerokim zakresie | `opus` | `xhigh` — tylko po zgodzie właścicielki |

`max` — wyłącznie na wyraźne polecenie właścicielki.

## Recenzent

| Zmiana | Model | Effort |
|---|---|---|
| Rozgrywka, balans, ekonomia, zapis/migracja, wydajność (pętla renderu), workflow/skrypt wydania, bezpieczeństwo (`escapeHtml`, `innerHTML`), testy bramek z `CLAUDE.md` (`qa/save-safety.mjs`, `qa/px02-isolation.mjs`, `qa/release.mjs`, `qa/release-recovery.mjs`, `qa/instructions.mjs`) | `opus` | `high` |
| Pozostały kod: menu/UI, teksty (+`I18N_EN`), pozostałe testy `qa/` (UI/menu, ekrany) — bez logiki rozgrywki, zapisu i pętli renderu | `sonnet` | `high` |
| Zasady i bramki: `CLAUDE.md`, `docs/claude/DEPLOYMENT.md`, `docs/E3_ROLLBACK_PLAN.md`, `.claude/agents/`, ten skill | `opus` | `high` |
| Tylko grafika według istniejącego wzorca (bez nowej logiki) | `sonnet` | `high` |
| Pozostała dokumentacja (GDD, CHANGELOG, raporty) | `sonnet` | `medium` |

Wiersz recenzenta wybiera koordynator **na etapie 5, po rzeczywistym diffie**
`git diff <baza>..<SHA>` (nie z karty zadania). Zmiana mieszana albo wątpliwa →
najwyższy pasujący wiersz (`opus`/`high`). Reguła z początku pliku („wyższy poziom tylko
przy ryzyku…”) nie dotyczy recenzenta. Recenzja uruchomiona poza koordynatorem =
`opus`/`high` (domyślne z pliku agenta).

## Koordynator (sesja główna)
Właścicielka uruchamia go na `opus` (decyzje i ocena wyników). Koordynator czyta
streszczenia, nie całe pliki, więc koszt sesji jest mały. Analizę wielu plików zleca
podagentowi `Explore` z `model: "haiku"`.

## Tryb

| Sytuacja | Tryb |
|---|---|
| Domyślnie: zadanie mieści się w jednej sesji, nie wymaga rozmowy z wykonawcą | **PODAGENT** |
| Zapis/migracja, duży refaktor, wydanie, praca na wiele godzin, właścicielka chce rozmawiać z wykonawcą na bieżąco | **WĄTEK** (osobna sesja; model i effort ustawia właścicielka komendami `/model`, `/effort`) |
| Bardzo mała zmiana (1 plik, kilka linii, bez testów gry) | PODAGENT `sonnet`/`low` — koordynator nadal nie edytuje sam |

Napisz właścicielce, który tryb wybrałeś i dlaczego (jedno zdanie); może go zmienić.

## Skille wykonawcy (1–3, główny pierwszy)

Jedyne źródło tabeli: `docs/claude/SKILLS_PACK.md` „Choosing skills” (czytaj tylko tę
sekcję, Grep po nagłówku). Wybierz wiersz najbliższy zadaniu; przy zadaniu z dwóch
obszarów weź główny skill obszaru, w którym zmienia się kod.

Nie przydzielaj: `vh-director` (dubluje koordynatora), więcej niż 3 skilli, skilli
„na wszelki wypadek”. Recenzent zawsze: `vh-qa-automation` (+ `vh-save-security`,
gdy zmiana dotyka zapisu; `vh-performance`, gdy dotyka pętli renderu).
