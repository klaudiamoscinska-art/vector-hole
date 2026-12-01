# Szablon `STAN.md`

Koordynator kopiuje poniższy blok do `<główne repo>/.claude/koordynacja/<id>/STAN.md`
i aktualizuje go po każdym etapie. Pole puste = „brak”, nigdy nie usuwaj pola.

```markdown
# STAN ZADANIA <id>

ETAP: <0 START | 1 KARTA | 2 GRAFIKA-PODGLĄD | 2 GRAFIKA-ZIP | 3 WYKONANIE | 4 WERYFIKACJA | 5 RECENZJA | 6 ODBIÓR | 7 PUBLIKACJA | WSTRZYMANE | ZAMKNIĘTE>
AKTUALIZACJA: <RRRR-MM-DD GG:MM>
NASTĘPNY KROK: <jedno zdanie; kto ma ruch: koordynator / wykonawca / właścicielka>

## Repo
GAŁĄŹ: <nazwa> | WORKTREE: <ścieżka bezwzględna>
BAZA (origin/main przy starcie): <pełne SHA>
OSTATNI SHA KANDYDATA: <pełne SHA> | OSTATNI ZRECENZOWANY SHA: <pełne SHA / brak>
PUSH: <nie / origin/<gałąź> = SHA> | PR: <link / brak>

## Karta zadania
CEL:
W ZAKRESIE:
POZA ZAKRESEM:
MIEJSCA W KODZIE: <ścieżka:linia — po co>
WZORZEC DO POWTÓRZENIA:
NIEZMIENNIKI / RYZYKA:
ŚCIEŻKA: <KOD | GRAFIKA+KOD>   TYP ETAPU: <tylko dokumentacja | kod>
TESTY: <zestawy na bazie i kandydacie>
WYKONAWCA: skille <…>, model <…>, effort <…>, tryb <PODAGENT | WĄTEK>
KRYTERIA AKCEPTACJI:
TEST WŁAŚCICIELKI (wstępnie):

## Decyzje właścicielki
- <data> <decyzja dosłownie lub wiernie>

## Grafika
SPEC: <ścieżka spec.json> | PODGLĄD ZAAKCEPTOWANY: <data / nie>
PACZKA: <n, ścieżka ZIP, SHA-256, folder paczka-<n>> | KONTROLA: <PASS / FAIL — co>

## Rundy
| # | Co | Wynik | Plik |
|---|---|---|---|
| 1 | wykonanie | | RAPORT.md |

LICZNIK RUND POPRAWEK: <0–2>
```

# Szablon `DZIENNIK.md` (wspólny dla wszystkich zadań)

`<główne repo>/.claude/koordynacja/DZIENNIK.md`. Tylko dopisuj na końcu, nie przepisuj
starszych linii. Jedna linia na zadanie, najwyżej ~300 znaków:

```markdown
# DZIENNIK KOORDYNATORA
- <RRRR-MM-DD> <id> | <ZAMKNIĘTE | ODRZUCONE | WSTRZYMANE> | obszar: <np. wir, menu-miasto> | wynik: <1 zdanie> | PR: <link/brak> | decyzje: <np. styl X zaakceptowany> | styl/prompt: <ścieżka grafika/prompt-final.md lub brak>
```
