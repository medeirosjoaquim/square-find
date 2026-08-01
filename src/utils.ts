import { files, ranks, type Key } from 'chessground/types';
import type { DrillKind } from './types';

/** Returns a random board square 'a1'..'h8', optionally different from `exclude`. */
export function randomSquare(exclude?: Key | null): Key {
  let square: Key;
  do {
    const file = files[Math.floor(Math.random() * files.length)];
    const rank = ranks[Math.floor(Math.random() * ranks.length)];
    square = `${file}${rank}` as Key;
  } while (square === exclude);
  return square;
}

/** Human label for the current target, depending on the drill kind. */
export function targetLabel(key: Key, kind: DrillKind): string {
  switch (kind) {
    case 'square':
      return key;
    case 'row':
      return key[1]; // rank, e.g. "4"
    case 'col':
      return key[0]; // file, e.g. "e"
  }
}

/** HUD prefix shown before the target value, depending on the drill kind. */
export function findLabelText(kind: DrillKind): string {
  switch (kind) {
    case 'square':
      return 'Find';
    case 'row':
      return 'Find rank';
    case 'col':
      return 'Find file';
  }
}

/** Formats seconds as mm:ss. */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mm = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Accuracy percentage rounded to 1 decimal. Returns 0 when no attempts. */
export function calculateAccuracy(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 1000) / 10;
}

let audioCtx: AudioContext | null = null;

/** Tiny optional beep via Web Audio API — no external assets. */
export function playBeep(kind: 'success' | 'error'): void {
  try {
    audioCtx ??= new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = kind === 'success' ? 880 : 160;
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.15);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  } catch {
    // audio unavailable — silent
  }
}
