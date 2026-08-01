import type { Api } from 'chessground/api';
import type { Color, Key } from 'chessground/types';
import type { DrawShape } from 'chessground/draw';
import { files, ranks } from 'chessground/types';
import { clearHighlights, highlightSquare, EMPTY_FEN, START_FEN } from './board';
import { initialState, type DrillKind, type GameSettings, type GameState } from './types';
import { playBeep } from './utils';

export interface GameEvents {
  onStateChange: (state: Readonly<GameState>) => void;
  onCorrect: (square: Key) => void;
  onWrong: (square: Key) => void;
  onGameOver: (state: Readonly<GameState>) => void;
}

const FLASH_MS = 400;

interface MissedItem {
  /** Rounds to wait before this missed item becomes due again. */
  interval: number;
  /** Countdown of rounds remaining until the item is due. */
  remaining: number;
  /** Successful reviews still needed to master this item. */
  repsLeft: number;
}

const ALL_SQUARES: Key[] = (() => {
  const out: Key[] = [];
  for (const f of files) for (const r of ranks) out.push(`${f}${r}` as Key);
  return out;
})();

/** Build the SR map key for a target of the given kind. */
function srKey(kind: DrillKind, key: Key): string {
  switch (kind) {
    case 'square':
      return 's:' + key;
    case 'row':
      return 'r:' + key[1];
    case 'col':
      return 'c:' + key[0];
  }
}

export class Game {
  private state: GameState;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private currentOrientation: Color;
  private boardApi: Api;
  /** Missed items keyed by SR id (`s:e4` / `r:4` / `c:e`). */
  private readonly missed = new Map<string, MissedItem>();
  /** Required correct reviews to master a missed item. Read from settings. */
  private repetitions = 1;

  constructor(
    boardApi: Api,
    private readonly events: GameEvents,
    settings: GameSettings,
  ) {
    this.boardApi = boardApi;
    this.state = initialState(settings);
    this.repetitions = clampReps(settings.srRepetitions);
    this.currentOrientation = settings.orientation === 'black' ? 'black' : 'white';
    this.boardApi.set({ orientation: this.currentOrientation });
  }

  /** Swap in a recreated board (needed when coords inside/outside changes). */
  replaceBoard(api: Api): void {
    this.boardApi = api;
    this.boardApi.set({
      fen: this.state.settings.mode === 'blindfold' ? EMPTY_FEN : START_FEN,
      orientation: this.currentOrientation,
    });
    this.applyLearnHint();
    this.applyAxisHighlight();
  }

  /** Live-apply settings changed from the sidebar during a game. */
  updateSettings(s: GameSettings): void {
    this.state.settings = { ...s };
    this.repetitions = clampReps(s.srRepetitions);
    this.boardApi.set({
      fen: s.mode === 'blindfold' ? EMPTY_FEN : START_FEN,
    });
    if (s.orientation !== 'auto' && s.orientation !== this.currentOrientation) {
      this.currentOrientation = s.orientation;
      this.boardApi.set({ orientation: this.currentOrientation });
    }
    if (s.learn) this.applyLearnHint();
    else this.boardApi.setShapes([]);
    this.applyAxisHighlight();
  }

  get snapshot(): Readonly<GameState> {
    return { ...this.state };
  }

  start(): void {
    this.state.isPlaying = true;
    this.nextTarget(); // sets target + applies learn/axis hints
    if (this.state.timeRemaining !== null) {
      this.timerId = setInterval(() => this.tick(), 1000);
    }
    this.emit();
  }

  /** Manual end (untimed mode, or quitting a timed game early). */
  end(): void {
    if (!this.state.isPlaying) return;
    this.stop();
    this.emit();
    this.events.onGameOver(this.snapshot);
  }

  stop(): void {
    this.state.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    // clear the axis cross so it doesn't linger on the board between games
    this.boardApi.set({ highlight: { custom: new Map() } });
  }

  destroy(): void {
    this.stop();
  }

  /** Flip the board manually. */
  flip(): void {
    if (!this.state.isPlaying) return;
    this.currentOrientation = this.currentOrientation === 'white' ? 'black' : 'white';
    this.boardApi.set({ orientation: this.currentOrientation });
  }

  handleSelect = (key: Key): void => {
    if (!this.state.isPlaying || !this.state.targetSquare) return;
    if (key === 'a0') return; // chessground's corner "no-square" key

    this.state.totalAttempts++;

    if (this.matchesTarget(key)) {
      this.state.correctAttempts++;
      this.state.score++;
      this.state.streak++;
      this.state.bestStreak = Math.max(this.state.bestStreak, this.state.streak);
      this.recordReviewSuccess();
      playBeep('success');
      highlightSquare(this.boardApi, key, 'green');
      this.events.onCorrect(key);
      this.flashThenClear();
      this.nextTarget();
    } else {
      this.state.streak = 0;
      // SR tracks the target the user failed to identify (square, rank, or
      // file), not the wrong square they clicked — otherwise the missed queue
      // fills with items the user already located, and SR has no training effect.
      this.recordMiss();
      playBeep('error');
      highlightSquare(this.boardApi, key, 'red');
      this.events.onWrong(key);
      this.flashThenClear();
      // Advance past a missed target so it can be re-asked later per schedule;
      // otherwise the user simply retries until correct and never actually
      // has to recall it from memory.
      this.nextTarget();
    }
    this.emit();
  };

  /** True if `key` satisfies the current target (exact square, or any square on the target rank/file). */
  private matchesTarget(key: Key): boolean {
    const t = this.state.targetSquare;
    if (!t) return false;
    switch (this.state.drillKind) {
      case 'square':
        return key === t;
      case 'row':
        return key[1] === t[1];
      case 'col':
        return key[0] === t[0];
    }
  }

  private currentSrKey(): string {
    const t = this.state.targetSquare;
    return t ? srKey(this.state.drillKind, t) : '';
  }

  private recordMiss(): void {
    if (!this.state.settings.spacedRepetition) return;
    const id = this.currentSrKey();
    if (!id) return;
    // interval = rounds to skip before re-asking; +1 because pickTarget
    // decrements `remaining` at the start of the very next round.
    const interval = 1;
    this.missed.set(id, {
      interval,
      remaining: interval + 1,
      repsLeft: this.repetitions,
    });
  }

  private recordReviewSuccess(): void {
    const id = this.currentSrKey();
    const entry = this.missed.get(id);
    if (!entry) return;
    entry.repsLeft--;
    if (entry.repsLeft <= 0) {
      this.missed.delete(id); // mastered
      return;
    }
    // Not yet mastered — grow the gap before the next re-ask.
    entry.interval += 1;
    entry.remaining = entry.interval + 1;
  }

  private nextTarget(): void {
    const picked = this.pickTarget();
    this.state.targetSquare = picked.key;
    this.state.drillKind = picked.kind;
    if (this.state.settings.orientation === 'auto') {
      this.currentOrientation = Math.random() < 0.5 ? 'white' : 'black';
      this.boardApi.set({ orientation: this.currentOrientation });
    }
    this.applyAxisHighlight();
    this.applyLearnHint();
  }

  /** Spaced repetition: prefer a due missed item, otherwise a fresh random target. */
  private pickTarget(): { key: Key; kind: DrillKind } {
    if (this.state.settings.spacedRepetition && this.missed.size > 0) {
      for (const entry of this.missed.values()) entry.remaining--;
      const due: string[] = [];
      for (const [id, entry] of this.missed) {
        if (entry.remaining <= 0) due.push(id);
      }
      if (due.length > 0) {
        return this.resolveSrKey(due[Math.floor(Math.random() * due.length)]);
      }
    }
    return this.freshTarget();
  }

  /** Reconstruct a representative target {key, kind} from an SR id. */
  private resolveSrKey(id: string): { key: Key; kind: DrillKind } {
    if (id.startsWith('s:')) return { key: id.slice(2) as Key, kind: 'square' };
    if (id.startsWith('r:')) {
      const rank = id.slice(2);
      const file = files[Math.floor(Math.random() * files.length)];
      return { key: `${file}${rank}` as Key, kind: 'row' };
    }
    const file = id.slice(2);
    const rank = ranks[Math.floor(Math.random() * ranks.length)];
    return { key: `${file}${rank}` as Key, kind: 'col' };
  }

  /** Resolve the Drill setting to the kind for a fresh round. */
  private freshKind(): DrillKind {
    switch (this.state.settings.drill) {
      case 'rows':
        return 'row';
      case 'cols':
        return 'col';
      case 'lines':
        return Math.random() < 0.5 ? 'row' : 'col';
      case 'square':
      default:
        return 'square';
    }
  }

  /**
   * Random fresh target that avoids the current item and anything still in the
   * missed queue. Falls back to the full pool if the exclusion list is
   * exhausted (e.g. nearly everything is missed).
   */
  private freshTarget(): { key: Key; kind: DrillKind } {
    const kind = this.freshKind();
    const excluded = new Set<string>(this.missed.keys());
    const cur = this.currentSrKey();
    if (cur) excluded.add(cur);

    if (kind === 'square') {
      const pool = ALL_SQUARES.filter((sq) => !excluded.has('s:' + sq));
      const arr = pool.length ? pool : ALL_SQUARES;
      return { key: arr[Math.floor(Math.random() * arr.length)], kind };
    }
    if (kind === 'row') {
      const pool = ranks.filter((r) => !excluded.has('r:' + r));
      const arr = pool.length ? pool : [...ranks];
      const rank = arr[Math.floor(Math.random() * arr.length)];
      const file = files[Math.floor(Math.random() * files.length)];
      return { key: `${file}${rank}` as Key, kind };
    }
    // col
    const pool = files.filter((f) => !excluded.has('c:' + f));
    const arr = pool.length ? pool : [...files];
    const file = arr[Math.floor(Math.random() * arr.length)];
    const rank = ranks[Math.floor(Math.random() * ranks.length)];
    return { key: `${file}${rank}` as Key, kind };
  }

  private flashThenClear(): void {
    setTimeout(() => {
      clearHighlights(this.boardApi);
      this.applyLearnHint();
    }, FLASH_MS);
  }

  /**
   * Learn mode: persistently highlight the target. For a square drill that's a
   * single blue ring; for row/col drills the whole target line is ringed so
   * the learner can see which rank/file is in play.
   */
  private applyLearnHint(): void {
    if (!this.state.settings.learn || !this.state.isPlaying || !this.state.targetSquare) {
      return;
    }
    const t = this.state.targetSquare;
    const shapes: DrawShape[] = [];
    switch (this.state.drillKind) {
      case 'square':
        shapes.push({ orig: t, brush: 'blue' });
        break;
      case 'row':
        for (const f of files) shapes.push({ orig: `${f}${t[1]}` as Key, brush: 'blue' });
        break;
      case 'col':
        for (const r of ranks) shapes.push({ orig: `${t[0]}${r}` as Key, brush: 'blue' });
        break;
    }
    this.boardApi.setShapes(shapes);
  }

  /**
   * Axis highlight: tint every square in the target's rank and/or file via
   * chessground's `highlight.custom` square-class map. Independent of the
   * drawable shapes used for feedback/learn, so they compose cleanly.
   */
  private applyAxisHighlight(): void {
    const mode = this.state.settings.axisHighlight;
    const target = this.state.targetSquare;
    if (!this.state.isPlaying || mode === 'off' || !target) {
      this.boardApi.set({ highlight: { custom: new Map() } });
      return;
    }
    const file = target[0];
    const rank = target[1];
    const map = new Map<Key, string>();
    if (mode === 'rows' || mode === 'both') {
      for (const f of files) map.set(`${f}${rank}` as Key, 'axis-hl');
    }
    if (mode === 'cols' || mode === 'both') {
      for (const r of ranks) map.set(`${file}${r}` as Key, 'axis-hl');
    }
    this.boardApi.set({ highlight: { custom: map } });
  }

  private tick(): void {
    if (!this.state.isPlaying || this.state.timeRemaining === null) return;
    this.state.timeRemaining--;
    if (this.state.timeRemaining <= 0) {
      this.state.timeRemaining = 0;
      this.stop();
      this.emit();
      this.events.onGameOver(this.snapshot);
      return;
    }
    this.emit();
  }

  private emit(): void {
    this.events.onStateChange(this.snapshot);
  }
}

/** Coerce the SR repetitions setting into a sane positive integer. */
function clampReps(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(9, Math.max(1, Math.floor(value)));
}
