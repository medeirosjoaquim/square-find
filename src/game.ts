import type { Api } from 'chessground/api';
import type { Color, Key } from 'chessground/types';
import { clearHighlights, highlightSquare, EMPTY_FEN, START_FEN } from './board';
import { initialState, type GameSettings, type GameState } from './types';
import { playBeep, randomSquare } from './utils';

export interface GameEvents {
  onStateChange: (state: Readonly<GameState>) => void;
  onCorrect: (square: Key) => void;
  onWrong: (square: Key) => void;
  onGameOver: (state: Readonly<GameState>) => void;
}

const FLASH_MS = 400;
/** Spaced repetition: a missed square is re-asked after this many rounds. */
const SR_INITIAL_INTERVAL = 2;
/** Once a square's interval grows past this, it is considered mastered. */
const SR_MASTERED_INTERVAL = 16;

interface MissedSquare {
  interval: number;
  roundsSince: number;
}

export class Game {
  private state: GameState;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private currentOrientation: Color;
  private boardApi: Api;
  private readonly missed = new Map<Key, MissedSquare>();

  constructor(
    boardApi: Api,
    private readonly events: GameEvents,
    settings: GameSettings,
  ) {
    this.boardApi = boardApi;
    this.state = initialState(settings);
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
  }

  /** Live-apply settings changed from the sidebar during a game. */
  updateSettings(s: GameSettings): void {
    this.state.settings = { ...s };
    this.boardApi.set({
      fen: s.mode === 'blindfold' ? EMPTY_FEN : START_FEN,
    });
    if (s.orientation !== 'auto' && s.orientation !== this.currentOrientation) {
      this.currentOrientation = s.orientation;
      this.boardApi.set({ orientation: this.currentOrientation });
    }
    if (s.learn) this.applyLearnHint();
    else this.boardApi.setShapes([]);
  }

  get snapshot(): Readonly<GameState> {
    return { ...this.state };
  }

  start(): void {
    this.state.isPlaying = true;
    this.nextTarget();
    this.applyLearnHint();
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

    if (key === this.state.targetSquare) {
      this.state.correctAttempts++;
      this.state.score++;
      this.state.streak++;
      this.state.bestStreak = Math.max(this.state.bestStreak, this.state.streak);
      this.recordReviewSuccess(key);
      playBeep('success');
      highlightSquare(this.boardApi, key, 'green');
      this.events.onCorrect(key);
      this.flashThenClear();
      this.nextTarget();
    } else {
      this.state.streak = 0;
      this.recordMiss(key);
      playBeep('error');
      highlightSquare(this.boardApi, key, 'red');
      this.events.onWrong(key);
      this.flashThenClear();
    }
    this.emit();
  };

  private recordMiss(key: Key): void {
    if (!this.state.settings.spacedRepetition) return;
    this.missed.set(key, { interval: SR_INITIAL_INTERVAL, roundsSince: 0 });
  }

  private recordReviewSuccess(key: Key): void {
    const entry = this.missed.get(key);
    if (!entry) return;
    entry.interval *= 2;
    entry.roundsSince = 0;
    if (entry.interval > SR_MASTERED_INTERVAL) this.missed.delete(key);
  }

  private nextTarget(): void {
    this.state.targetSquare = this.pickTarget();
    if (this.state.settings.orientation === 'auto') {
      this.currentOrientation = Math.random() < 0.5 ? 'white' : 'black';
      this.boardApi.set({ orientation: this.currentOrientation });
    }
  }

  /** Spaced repetition: prefer a due missed square, otherwise random. */
  private pickTarget(): Key {
    if (this.state.settings.spacedRepetition && this.missed.size > 0) {
      for (const entry of this.missed.values()) entry.roundsSince++;
      const due: Key[] = [];
      for (const [key, entry] of this.missed) {
        if (entry.roundsSince >= entry.interval) due.push(key);
      }
      if (due.length > 0) return due[Math.floor(Math.random() * due.length)];
    }
    return randomSquare(this.state.targetSquare);
  }

  private flashThenClear(): void {
    setTimeout(() => {
      clearHighlights(this.boardApi);
      this.applyLearnHint();
    }, FLASH_MS);
  }

  /** Learn mode: persistently highlight the target square. */
  private applyLearnHint(): void {
    if (this.state.settings.learn && this.state.isPlaying && this.state.targetSquare) {
      this.boardApi.setShapes([{ orig: this.state.targetSquare, brush: 'blue' }]);
    }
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
