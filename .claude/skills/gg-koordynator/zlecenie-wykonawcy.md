# Szablon `ZLECENIE.md` (dla `gg-wykonawca` lub osobnego wątku)

Koordynator wypełnia wszystkie `<…>` i zapisuje wynik jako
`<główne repo>/.claude/koordynacja/<id>/ZLECENIE.md`. Wpisz konkrety z analizy
(ścieżki, linie, nazwy funkcji), żeby wykonawca ich nie szukał. Zlecenie ma być
kompletne bez historii rozmowy.

```markdown
# ZLECENIE <id> — runda <n>

Jesteś wykonawcą zadania w repo GLITCH GULP (`klaudiamoscinska-art/vector-hole`).
`CLAUDE.md` obowiązuje w całości. Raport po polsku, kod i commity po angielsku.

## Cel
<1–3 zdania>

## Zakres
W ZAKRESIE: <lista>
POZA ZAKRESEM (nie ruszaj): <lista>

## Gdzie pracujesz
WORKTREE: <ścieżka bezwzględna>  GAŁĄŹ: <nazwa> (już istnieje)  BAZA: <pełne SHA origin/main>
Najpierw preflight (CLAUDE.md). Gałąź lub SHA inne niż tu albo niezacommitowane zmiany
w plikach śledzonych → STOP, opisz w raporcie. Nieśledzone dowody QA zostawiasz w spokoju.

## Co już wiadomo (nie szukaj od nowa)
- <ścieżka:linia — co tam jest>
- WZORZEC: <np. jak zbudowano `pm-tex-768.js` / `tools/build-object-raster.mjs`>
- GRAFIKA: <ścieżka `grafika/paczka-<n>/`, spec.json, wynik kontroli — albo „nie dotyczy”>

## Skille
Wczytaj (Skill) tylko: <skill główny>[, <pomocniczy>]. Kontrakt wejścia pakietu
(`.claude/vertical-hole/…`) czytasz raz i tylko dlatego, że zmieniasz kod. Nie
wczytuj `vh-director` ani innych skilli.
**Bez osobnego P00 i bez promptów z `.claude/vertical-hole-prompts/`**, nawet jeśli skill
każe sprawdzić `GO_CORE`: bramki potwierdzają testy bazy i kandydata z sekcji „Testy”
(`docs/claude/SKILLS_PACK.md` „P00 inside a stage”). Wpisz je w raporcie jako tabelę
bramek, jeśli etap zmienia kod.

## Wymagania
- <konkretne kryteria akceptacji>
- Niezmienniki dotknięte zadaniem: <lista z CLAUDE.md>
- Nowy polski tekst → wpis `I18N_EN`, język neutralny płciowo.
- Grafika z paczki: źródła trzymaj tam, gdzie trzyma je wzorzec repo (sprawdź
  w `docs/claude/ARCHITECTURE.md` / narzędziu budującym); nic w repo nie może wskazywać
  na `.claude/koordynacja/` (folder poza gitem). W commicie i CHANGELOG zapisz
  pochodzenie: „wygenerowane w ChatGPT, prompt: <ścieżka w repo lub opis>”.

## Testy
BAZA i KANDYDAT, ta sama maszyna, logi do `qa/out/<id>/` (git-ignored).
Kopia bazowa: `<ścieżka vh-base z karty>`. Jeśli istnieje, ma HEAD = BAZA i nie ma zmian
w plikach śledzonych — użyj jej. Jeśli nie istnieje — `git worktree add --detach
<ścieżka> <BAZA>`. Inny HEAD lub zmiany → STOP (nie nadpisuj). Folder nie istnieje, ale git
zgłasza „missing but already registered worktree” → STOP i pytanie w raporcie (bez `-f`,
bez `prune`). Nigdy jej nie usuwaj. Testy porównujące z bazą przez flagę (np. `qa/ftue3.mjs --root=DIR`,
`qa/pmraster1.mjs --base=DIR`) uruchamiaj według `qa/README.md`; pozostałe — osobno
w kopii bazowej i w worktree kandydata. Zestawy:
- <node qa/…mjs> — <po co>
- <…>
Zrzuty ekranu (telefon 375×667 i desktop, oraz <inne>) do `qa/out/<id>/zrzuty/`.
Typ etapu: <tylko dokumentacja → `node qa/instructions.mjs` + `python .claude/vertical-hole-prompts/check_prompts.py` | kod → jak wyżej>.
Dobór testów (decyzja właścicielki 2026-12-01 — tylko to, co trzeba). Etap z kodem zawsze:
(1) zestawy obszaru zmiany; (2) zestawy bramek P00-CORE z `docs/claude/SKILLS_PACK.md`
„P00 inside a stage” (`v22`, `px02-isolation`, `flow`, `ftue1`, `ftue3`, `leave-run`,
`campaign-bots`, `save-safety`) — tabela bramek w raporcie; (3) zestawy, których `CLAUDE.md`
wymaga dla obszaru (Economy: `v18` / `balance1` / `calibrate` + `difficulty`; Deployment:
`release`, `release-recovery`, `check_pages_workflow.py`; tekst: `v19`). Każdy zestaw
uruchamiasz na bazie **raz — przy pierwszym użyciu** (zwykle runda 1); w kolejnych rundach
tylko kandydat, i tylko zestawy, których dotyczy poprawka. **Bez `node qa/run-all.mjs`**,
chyba że zlecenie mówi inaczej (decyduje koordynator, SKILL.md etap 7).

## Commity
Lokalne commity na tej gałęzi, logiczne, po sprawdzeniu listy plików (bez ślepego
`git add -A`). Bez tożsamości git: `git -c user.name=… -c user.email=… commit`.
Opis commita zaczyna się od `LOCAL (not approved for production) <ID-ETAPU>:`.

## ZAKAZY
Bez `git push`, PR, merge, `workflow_dispatch`, pushu na staging. Bez zmian `main`,
ustawień i uprawnień Claude, globalnej konfiguracji git. Bez destrukcyjnego gita
(`reset --hard`, `clean`, `stash`, force). Bez zmian poza zakresem. Nie uruchamiaj
innych podagentów (wyjątek: `Explore` do wyszukiwania).

## STOP (przerwij i opisz w raporcie w PYTANIA)
- potrzebna zmiana poza zakresem, w ekonomii, zapisie, workflow lub niezmienniku;
- nowa regresja względem bazy, której nie umiesz usunąć w zakresie;
- konflikt, nieoczekiwany stan gita, cudze zmiany.

## Raport
Zapisz do `<główne repo>/.claude/koordynacja/<id>/RAPORT.md` (nadpisz) i zwróć tę samą
treść jako odpowiedź końcową:

    # RAPORT <id> — runda <n>
    WERDYKT: GOTOWE | GOTOWE Z UWAGAMI | STOP
    GAŁĄŹ: <nazwa> @ <pełne SHA>   BAZA: <SHA>   PUSH: nie
    COMMITY: <sha — opis>
    ZMIENIONE PLIKI: <ścieżka — 1 zdanie>
    TESTY (baza → kandydat): <zestaw: wynik → wynik, log: ścieżka>  (PASS / FAIL / NOT RUN / NOT VERIFIED)
    ZRZUTY: <ścieżki>
    NIE ZWERYFIKOWANO: <co i dlaczego>
    RYZYKA: <lista>
    PYTANIA: <do właścicielki / koordynatora, albo „brak”>
    DO TESTU PRZEZ WŁAŚCICIELKĘ (propozycja): <kroki>
```
