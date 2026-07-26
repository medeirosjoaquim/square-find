import type { Api } from 'chessground/api';
import type { Color, Key } from 'chessground/types';
import { START_FEN } from '../board';
import type { OpeningLine, OpeningsStatus } from './types';

const AUTOPLAY_DELAY_MS = 650;
const CORRECT_DELAY_MS = 150;
const WRONG_REPLAY_DELAY_MS = 350;

/** Extracts SAN moves from a PGN move list ("1. e4 e5 2. Nf3" → ["e4","e5","Nf3"]). */
export function parseSan(pgn: string): string[] {
  return pgn
    .trim()
    .split(/\s+/)
    .filter((t) => !/^\d+\.(\.\.)?$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
}

/**
 * Drives one opening line: autoplays the opponent's moves, prompts the user
 * for theirs, validates, and rewinds on mistakes.
 */
export class OpeningsTrainer {
  private api: Api | null = null;
  private line: OpeningLine | null = null;
  private san: string[] = [];
  private uci: string[] = [];
  private ply = 0;
  private userColor: Color = 'white';
  private errors = 0;
  /** Drill mode: how many consecutive correct reps are required per move. */
  private repetitions = 1;
  /** Correct reps completed for the current move. */
  private repDone = 0;
  private acceptingInput = false;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(private readonly onStatus: (s: OpeningsStatus) => void) {}

  attach(api: Api): void {
    this.api = api;
  }

  get currentLine(): OpeningLine | null {
    return this.line;
  }

  startLine(line: OpeningLine, color: Color, repetitions = 1): void {
    if (!this.api) return;
    this.stopTimers();
    this.line = line;
    this.uci = line.uci.trim().split(/\s+/);
    this.san = parseSan(line.pgn);
    this.userColor = color;
    this.repetitions = Math.max(1, repetitions);
    this.repDone = 0;
    this.ply = 0;
    this.errors = 0;
    this.acceptingInput = false;
    this.api.set({
      fen: START_FEN,
      orientation: color,
      turnColor: 'white',
      movable: { free: true, color: undefined, showDests: false },
      highlight: { lastMove: true, check: false },
    });
    this.advance();
  }

  stop(): void {
    this.stopTimers();
    this.acceptingInput = false;
  }

  /** Called by the board's events.move for every move (user + autoplay). */
  handleUserMove(orig: Key, dest: Key): void {
    if (!this.acceptingInput || !this.api || !this.line) return;
    this.acceptingInput = false;
    const expected = this.uci[this.ply];
    if (`${orig}${dest}` === expected.slice(0, 4)) {
      this.repDone++;
      this.onStatus({ type: 'correct', san: this.sanFor(this.ply), ...this.progress() });
      if (this.repDone >= this.repetitions) {
        // drill complete -> advance to the opponent's move
        this.repDone = 0;
        this.api.setShapes([]);
        this.ply++;
        this.timers.push(setTimeout(() => this.advance(), CORRECT_DELAY_MS));
      } else {
        // drill mode: rewind and repeat the same move
        this.timers.push(setTimeout(() => this.revertToPly(), CORRECT_DELAY_MS));
      }
    } else {
      this.errors++;
      this.repDone = 0; // consecutive reps reset on a mistake
      this.onStatus({ type: 'wrong', san: this.sanFor(this.ply), ...this.progress() });
      this.timers.push(setTimeout(() => this.revertToPly(), WRONG_REPLAY_DELAY_MS));
    }
  }

  /** ply points at the next move; autoplay opponent moves, prompt for user moves. */
  private advance(): void {
    if (!this.api || !this.line) return;
    if (this.ply >= this.uci.length) {
      this.onStatus({ type: 'done', ...this.progress() });
      return;
    }
    const isUserMove = this.ply % 2 === 0 === (this.userColor === 'white');
    if (isUserMove) {
      this.promptUser();
    } else {
      this.acceptingInput = false;
      // api.move does not flip turnColor, so keep it in sync manually
      this.api.set({ turnColor: this.userColor === 'white' ? 'black' : 'white' });
      this.api.set({ movable: { color: undefined } });
      this.onStatus({ type: 'opponent-turn', ...this.progress() });
      const move = this.uci[this.ply];
      this.timers.push(
        setTimeout(() => {
          if (!this.api || !this.line) return;
          this.api.move(move.slice(0, 2) as Key, move.slice(2, 4) as Key);
          this.ply++;
          this.advance();
        }, AUTOPLAY_DELAY_MS),
      );
    }
  }

  private promptUser(): void {
    if (!this.api || !this.line) return;
    const move = this.uci[this.ply];
    this.api.set({ turnColor: this.userColor, movable: { color: this.userColor } });
    this.api.setShapes([
      { orig: move.slice(0, 2) as Key, dest: move.slice(2, 4) as Key, brush: 'paleBlue' },
    ]);
    this.acceptingInput = true;
    this.onStatus({ type: 'user-turn', san: this.sanFor(this.ply), ...this.progress() });
  }

  /** Reset and replay the correct moves up to the current ply after a mistake. */
  private revertToPly(): void {
    if (!this.api || !this.line) return;
    this.api.set({ animation: { enabled: false }, fen: START_FEN, turnColor: 'white' });
    for (let i = 0; i < this.ply; i++) {
      this.api.move(this.uci[i].slice(0, 2) as Key, this.uci[i].slice(2, 4) as Key);
    }
    this.api.set({ animation: { enabled: true } });
    this.promptUser();
  }

  private sanFor(ply: number): string {
    return this.san[ply] ?? this.uci[ply];
  }

  private progress(): { ply: number; total: number; errors: number; repDone: number; repTotal: number } {
    return {
      ply: this.ply,
      total: this.uci.length,
      errors: this.errors,
      repDone: this.repDone,
      repTotal: this.repetitions,
    };
  }

  private stopTimers(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
