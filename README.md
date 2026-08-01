# ♟️ Square Find — Chess Coordinate & Openings Trainer

A fast, distraction-free trainer for two fundamental chess skills:

1. **Coordinates** — see a square name (e.g. `e4`) and find it on the board as fast as you can.
2. **Openings** — learn and rehearse **3,700+ ECO opening lines** with move-by-move validation and spaced-repetition review.

Built with TypeScript + Vite, rendered with [chessground](https://github.com/lichess-org/chessground), with opening data queried in-browser by [DuckDB-WASM](https://github.com/duckdb/duckdb-wasm). No backend, no framework, no runtime dependencies beyond the board engine and the SQL runtime — everything runs client-side.

---

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Using the Coordinates trainer](#using-the-coordinates-trainer)
- [Using the Openings trainer](#using-the-openings-trainer)
- [Settings reference](#settings-reference)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Project structure](#project-structure)
- [Architecture notes](#architecture-notes)
- [Openings data](#openings-data)
- [Browser support](#browser-support)
- [Scripts](#scripts)
- [License](#license)

---

## Features

### Coordinates trainer

- **Find-the-square drills** with instant correctness feedback (green/red highlight + audio cue).
- **Four drill modes** — `Square` (find the exact coordinate), `Rows` (find any square on the named rank), `Cols` (find any square on the named file), or `Rows & cols` (random mix of ranks and files each round).
- **Two board modes** — full pieces, or *blindfold* (empty board) for a pure coordinate challenge.
- **Learn mode** — keeps the target square highlighted while you build familiarity.
- **In-session spaced repetition** — squares you miss are tracked and re-asked at growing intervals until you've reviewed them correctly a configurable number of times (2×/3×/5×).
- **Axis highlight** — optionally tint the target square's rank, file, or both as a coordinate guide.
- **Timed rounds** — Off / 30s / 60s / 120s, with live accuracy, streak, and score tracking.
- **Flexible board orientation** — fixed White/Black, or *auto-flip* (random each round).
- **5 board themes**, coordinates inside or outside the board, 5 coordinate colors, 3 coordinate sizes.
- **Zen mode** — a fullscreen, chrome-free board for deep practice.
- **Target placement** — show the target square in the HUD or as a huge overlay on the board center.

### Openings trainer

- **3,704 ECO opening lines** loaded from a compact Parquet file and queried in-browser by DuckDB-WASM.
- **Play as White or Black** — the opponent's moves are autoplays; you make your own.
- **Move drill** — require 2×/3×/5× consecutive correct reps of each move before advancing, to burn lines into memory.
- **Mistake handling** — on a wrong move the position replays correctly up to the current ply so you learn the right sequence.
- **Cross-session spaced repetition** — completed lines are tracked in `localStorage` with growing review intervals; due lines are flagged in the picker.
- **Searchable family/variation picker** — filter by opening family, then drill into a specific variation.

### Layout & UX

- **Responsive by design** — the board is always the largest square that fits its available space (CSS container queries), so there's no wasted void and no unexpected scrolling on desktop.
- **Mobile-first play** — on phones the coordinates game fills the screen with controls in the thumb zone; settings and the openings picker stack and scroll naturally.
- **Lightweight audio** — correct/incorrect beeps via the Web Audio API (no asset files).
- **Zero backend** — state persists in `localStorage`; deploy the built `dist/` folder to any static host.

---

## Screenshots

> Add screenshots here, e.g.:
>
> ![Coordinates trainer](docs/coords.png)
> ![Openings trainer](docs/openings.png)
> ![Mobile layout](docs/mobile.png)

---

## Tech stack

| Concern            | Choice                                              |
| ------------------ | --------------------------------------------------- |
| Language           | TypeScript (strict)                                 |
| Build tool / dev   | Vite                                                |
| Board rendering    | [`chessground`](https://github.com/lichess-org/chessground) |
| In-browser SQL     | [`@duckdb/duckdb-wasm`](https://github.com/duckdb/duckdb-wasm) |
| UI                 | Vanilla DOM (tiny `el()` helper) — no framework     |
| Package manager    | pnpm                                                |
| Persistence        | `localStorage` (openings review schedule)           |

---

## Quick start

> Requires **Node 18+** and **pnpm**.

```bash
# 1. install dependencies
pnpm install

# 2. start the dev server (http://localhost:5173)
pnpm dev

# 3. type-check + build a production bundle into dist/
pnpm build

# 4. preview the production build locally
pnpm preview
```

That's it — there is no server to run and no environment to configure. The openings data ships in `public/openings/` and is fetched at runtime.

---

## Using the Coordinates trainer

1. Open the app — you land on the **Coordinates** tab.
2. Tune the settings in the left sidebar (a live preview reflects your choices instantly).
3. Press **Start**.
4. A square name (or rank/file, in Rows/Cols drills) appears in the HUD (e.g. `Find: c5`, `Find rank: 4`, `Find file: e`). Click a matching square on the board — any square on the target rank/file counts in those drills.
   - ✅ Correct → green flash, score and streak increase, a new target appears.
   - ❌ Wrong → red flash on the square you picked, streak resets.
5. Press **End game** (or let the timer run out) to see your results, then **Play Again**.

Tip: enable **Spaced repetition** to focus on squares you keep missing, and try **Empty (blindfold)** mode once you know the board — it removes the visual anchor of the pieces.

---

## Using the Openings trainer

1. Switch to the **Openings** tab.
2. Choose **Play as** White or Black, and optionally a **Move drill** level (2×/3×/5×).
3. Search or browse the **Opening** list, pick a family, then a variation.
4. The opponent's moves play automatically; when it's your turn the target move is hinted and you make it.
   - ✅ Correct → the line advances. In drill mode you repeat the move until you've hit the required reps.
   - ❌ Wrong → the correct sequence is replayed up to the current move, then you try again.
5. Finishing a line records a spaced-repetition result. Lines due for review show a green ● in the picker.

The summary at the bottom of the sidebar shows how many lines are due and how many you've studied.

---

## Settings reference

All settings live on the start screen and most can be changed **live** during a game from the sidebar.

### Coordinates — Game

| Setting              | Options                                       | Notes                                                    |
| -------------------- | --------------------------------------------- | -------------------------------------------------------- |
| Board                | `Pieces` · `Empty (blindfold)`                | Blindfold removes pieces for a pure coordinate drill.    |
| Drill                | `Square` · `Rows` · `Cols` · `Rows & cols`    | What to identify: a coordinate, a rank, a file, or a mix.|
| Learn mode           | `Off` · `On (highlight target)`               | Keeps the target square (or line) highlighted.           |
| Spaced repetition    | `Off` · `On`                                  | Re-asks missed squares at growing intervals (in-session).|
| Repetitions          | `2×` · `3×` · `5×` (only when SR is on)       | Correct reviews required to master each missed square.   |
| Timer                | `Off` · `30s` · `60s` · `120s`                | Game ends when the timer hits zero.                      |
| Target               | `Header` · `Center of board`                  | Where the target square name is displayed.               |
| Highlight axes       | `Off` · `Rows` · `Cols` · `Both`              | Tint the target's rank/file/both as a coordinate guide.  |

### Coordinates — Board

| Setting        | Options                                              |
| -------------- | ---------------------------------------------------- |
| Orientation    | `White` · `Black` · `Auto-flip` (random each round)  |
| Board size     | `S` · `M` · `L` (absolute caps; otherwise fills space) |
| Board colors   | `Brown` · `Blue` · `Green` · `Gray` · `Purple`       |

### Coordinates — Coordinates

| Setting        | Options                                                              |
| -------------- | -------------------------------------------------------------------- |
| Coordinates    | `Outside` (in the frame) · `Inside (on squares)`                     |
| Coord color    | `Auto` · `White` · `Black` · `Green` · `Orange`                      |
| Coord size     | `S` · `M` · `L`                                                      |

### Openings — Game

| Setting      | Options                            | Notes                                                       |
| ------------ | ---------------------------------- | ----------------------------------------------------------- |
| Play as      | `White` · `Black`                  | Which side you move for.                                    |
| Move drill   | `Off` · `2×` · `3×` · `5×`         | Consecutive correct reps required per move before advancing.|

---

## Keyboard shortcuts

| Key     | Action                                  |
| ------- | --------------------------------------- |
| `Esc`   | Exit Zen (fullscreen) mode              |

Zen mode can be entered from the **⛶ Zen** button under the board.

---

## Project structure

```
square-find/
├── index.html                 # App shell (mounts #app)
├── public/
│   └── openings/
│       └── openings.parquet   # Slim runtime copy of the openings dataset
├── data/
│   ├── README.md              # How to regenerate the runtime parquet
│   └── train-00000-of-00001.parquet  # Full source dataset (gitignored)
└── src/
    ├── main.ts                # Entry point — imports CSS + boots the app
    ├── app.ts                 # Top-level view router (Coordinates / Openings)
    ├── ui.ts                  # Coordinates screens: start, game, end, helpers
    ├── game.ts                # Coordinates game loop, scoring, SR, timer
    ├── board.ts               # chessground factory functions + theme classes
    ├── types.ts               # Settings + game-state types, defaults
    ├── utils.ts               # random square, time/accuracy formatting, beep
    ├── style.css              # All styling (themes, layout, responsive rules)
    └── openings/
        ├── types.ts           # OpeningLine + OpeningsStatus discriminated union
        ├── db.ts              # DuckDB-WASM init + loadOpenings()
        ├── sr.ts              # Cross-session spaced repetition (localStorage)
        ├── trainer.ts         # Openings line driver: autoplay, validate, drill
        └── ui.ts              # Openings screen + sidebar (picker, SR summary)
```

---

## Architecture notes

### Vanilla DOM, no framework

UI is built with a tiny `el(tag, class, text)` helper (`src/ui.ts`). Screens are functions that return an element and a bag of refs (the mutable DOM nodes the controller updates). The `app.ts` router swaps views by replacing `#app`'s children and tears down the active game/trainer on tab switch.

### Board sizing via CSS container queries

The board always becomes the largest square that fits its container without JS measuring. Each board sits in a `.board-host` declared with `container-type: size`, and the board's width is `min(100cqw, 100cqh, <size cap>)`. This is what lets the board fill the available space on desktop and shrink correctly on mobile.

### Two independent spaced-repetition systems

- **Coordinates (`src/game.ts`)** — an *in-session* scheduler. When enabled, a missed target (square, rank, or file depending on the drill) is re-asked after a short delay; each correct review grows the gap, and after the configured number of successful reviews (2×/3×/5×) the item is mastered and returns to the random pool. Not persisted.
- **Openings (`src/openings/sr.ts`)** — a *cross-session* scheduler persisted to `localStorage`. Completing a line schedules its next review (`interval` days out); due lines are surfaced in the picker.

### Openings data in the browser

Openings live in a ~136 KB Parquet file (`public/openings/openings.parquet`) with columns `eco, name, pgn, uci`. On first use of the Openings tab, DuckDB-WASM is instantiated (EH bundle shipped locally; MVP bundle fetched from jsDelivr only for legacy browsers), the parquet is fetched and registered as a buffer, and `SELECT eco, name, pgn, uci … ORDER BY name` returns the lines. Results are cached for the session.

The trainer parses `pgn` for SAN display and splits `uci` (space-separated `e2e4 e7e5 …`) into moves. User moves are validated against the expected UCI; opponent moves are autoplays.

### Audio

Correct/incorrect feedback uses short oscillator beeps via the Web Audio API (`src/utils.ts → playBeep`), created lazily on first user gesture. No audio files are shipped.

---

## Openings data

The full source dataset (`data/train-00000-of-00001.parquet`, ~226 MB, including an image blob column) is **gitignored** and intentionally kept out of `public/` so it is never copied into the build. The app only ever loads the slim runtime copy.

To regenerate the runtime file after replacing the source dataset (requires the `duckdb` CLI):

```bash
duckdb -c "COPY (SELECT eco, name, pgn, uci FROM 'data/train-00000-of-00001.parquet') TO 'public/openings/openings.parquet' (FORMAT PARQUET, COMPRESSION ZSTD);"
```

See [`data/README.md`](data/README.md) for details.

---

## Browser support

Works in any modern browser (Chrome/Edge 95+, Firefox, Safari 15+) — primarily gated by:

- **WebAssembly exceptions** (the DuckDB EH bundle),
- **CSS container query units** (`cqw`/`cqh`) for board sizing,
- the `dynamic viewport unit` `dvh` for mobile layouts.

Legacy browsers that lack wasm-exception support fall back to fetching the larger MVP bundle from the jsDelivr CDN at runtime.

---

## Scripts

| Script          | Description                                            |
| --------------- | ------------------------------------------------------ |
| `pnpm dev`      | Start the Vite dev server (default port `5173`).       |
| `pnpm build`    | Type-check (`tsc`) then build the production bundle.   |
| `pnpm preview`  | Serve the built `dist/` locally for a final check.     |

---

## License

Specify your license here (e.g. MIT). This project currently has no license file.
