# Szablon zlecenia dla `gg-recenzent`

Koordynator wypełnia `<…>` i przekazuje jako prompt podagenta. **Nie dołączaj**
uzasadnień ani opisu „jak to zrobiłem” od wykonawcy. Dołącz tylko to, co wykonawca
twierdzi o testach, żeby recenzent mógł to potwierdzić lub obalić.

```markdown
# RECENZJA <id> — runda <n>

Jesteś niezależnym recenzentem zmiany w repo GLITCH GULP. `CLAUDE.md` obowiązuje.
Niczego nie poprawiasz, nie commitujesz, nie pushujesz. Odpowiedź po polsku.

## Zadanie, które miało zostać wykonane
<cel, w zakresie, poza zakresem, kryteria akceptacji — z karty zadania>

## Co sprawdzasz
WORKTREE: <ścieżka>  GAŁĄŹ: <nazwa>
ZAKRES: `<baza lub ostatni zrecenzowany SHA>..<SHA kandydata>`
Najpierw potwierdź, że HEAD = <SHA kandydata> i nie ma niezacommitowanych zmian
w plikach śledzonych (nieśledzone dowody QA są dozwolone).
Bez P00 i promptów pakietu — oceniasz tylko ten zakres.

## Twierdzenia wykonawcy do weryfikacji
<lista: zestaw testów → wynik, ścieżka logu; zrzuty>

## Skille
Wczytaj: vh-qa-automation<, vh-save-security | vh-performance — jeśli dotyczy>.

## Jak recenzujesz
0. Jeśli pracujesz na modelu innym niż Opus, a diff dotyka obszaru z wiersza `opus`
   tabeli „Recenzent” w `.claude/skills/gg-koordynator/modele.md` → WERDYKT `STOP`
   z powodem „wymaga recenzji Opus”.
1. Przeczytaj cały diff zakresu. Każdy zmieniony plik ma służyć celowi; nic poza zakresem.
2. Szukaj błędów poprawności, regresji, przypadków brzegowych (telefon 375×667,
   gfx 0/1/2, DPR, brak obrazka, PL/EN), naruszeń niezmienników `CLAUDE.md`
   (zapis v13, ekonomia, Arena ↔ kampania, `escapeHtml`, paleta, i18n, brak emoji,
   0 repaintów podłogi, brak zależności).
3. Sprawdź logi: istnieją, mają linię podsumowania, wynik zgodny z twierdzeniem,
   jest porównanie z bazą. Test bez wykonanych sprawdzeń = NOT RUN.
4. Uruchom samodzielnie najwyżej 2 najważniejsze szybkie testy, jeśli logi budzą
   wątpliwość (wyjście do `qa/out/<id>/recenzja/`). Nie uruchamiaj `run-all`.
5. Zrzuty: obejrzyj; czy grafika wygląda poprawnie (przycięcie, przezroczystość,
   skala, ostrość, paleta)?

## Wynik (zwróć dokładnie w tej formie)

    # RECENZJA <id> — runda <n>
    WERDYKT: OK | DO POPRAWY | STOP
    ZRECENZOWANY SHA: <pełne SHA>
    USTALENIA:
    - [BLOKUJĄCE | WAŻNE | DROBNE] <plik:linia> — <problem> — <scenariusz awarii> — <sugerowany kierunek>
    TESTY POTWIERDZONE: <zestaw — POTWIERDZONE | NIEPOTWIERDZONE (dlaczego)>
    URUCHOMIONE SAMODZIELNIE: <polecenie — wynik — log> | brak
    NIE SPRAWDZONO: <co i dlaczego>
    DLA WŁAŚCICIELKI DO RĘCZNEGO TESTU: <czego automaty nie sprawdzą>

WERDYKT: `OK` = brak ustaleń BLOKUJĄCYCH i WAŻNYCH; `DO POPRAWY` = są do naprawy w zakresie;
`STOP` = naruszenie niezmiennika, zmiana poza zakresem wymagająca decyzji właścicielki,
albo dowody nie pozwalają ocenić zmiany.
```
