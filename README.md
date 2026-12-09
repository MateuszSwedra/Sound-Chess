# Sound Chess — SHOW

Widowiskowa partia szachów (białe vs czarne) na żywo: duża plansza, dźwięki z **Sonic Pi**, lot figur, nutki, szachowy spotlight.

Bez nicków, bez historii ruchów, bez PGN — czysty performance przed publicznością.

## Start (przed wejściem na scenę)

1. Sonic Pi → włącz Incoming OSC (port `4560`).
   W **pustym** buforze wklej tylko:

   ```ruby
   run_file "C:/Users/mateu/Sound Chess/sonic-pi/sound_chess.rb"
   ```

   i kliknij **Run**.  
   (Albo otwórz [`sonic-pi/RUN_ME.rb`](sonic-pi/RUN_ME.rb) — to te same 2 linie.)  
   Jeśli wcześniej wklejałeś cały skrypt wielokrotnie: **Stop**, Ctrl+A, Delete, dopiero potem `run_file`.
2. W projekcie:

```bash
npm install
npm run dev
```

3. Otwórz [http://127.0.0.1:5173](http://127.0.0.1:5173)
4. Naciśnij **F** (pełny ekran) → **Enter** / **Start**

Po zmianie skryptu Sonic Pi: **Stop + Run**.

Jeśli dźwięk nadal „spóźnia się”: w Sonic Pi Preferences zejdź z latency/buffer audio. Nie używamy `set_sched_ahead_time! 0` — w Twojej wersji Sonic Pi to powoduje crash (`val for nil`).

## Skróty na żywo

| Klawisz | Działanie |
|---------|-----------|
| `Enter` | Start show (kurtyna) |
| `F` | Pełny ekran |
| `R` | Nowa partia |

## Co widzi publiczność

- practically sama szachownica
- duży napis **BIAŁE / CZARNE / SZACH / MAT**
- SAN ruchu wlatujący nad planszą
- lot figury + nutki
- spotlight na króla w szachu
- finał po macie / remisie

## Dźwięk

Mostek: przeglądarka → WebSocket → OSC → Sonic Pi `:4560`

Ambient cały czas; przy biciach / szachu / macie rośnie intensywność (`/chess/intensity`).
