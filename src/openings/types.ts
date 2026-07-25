import type { Color } from 'chessground/types';

export interface OpeningLine {
  eco: string;
  name: string;
  pgn: string;
  uci: string;
}

/** Base opening name without the ": Variation" suffix. */
export function lineFamily(name: string): string {
  return name.split(':')[0].trim();
}

export function lineKey(line: OpeningLine): string {
  return `${line.eco}:${line.name}`;
}

export type OpeningsStatus =
  | { type: 'idle' }
  | { type: 'user-turn'; san: string; ply: number; total: number; errors: number }
  | { type: 'opponent-turn'; ply: number; total: number; errors: number }
  | { type: 'correct'; san: string; ply: number; total: number; errors: number }
  | { type: 'wrong'; san: string; ply: number; total: number; errors: number }
  | { type: 'done'; ply: number; total: number; errors: number };

export interface StartLineRequest {
  line: OpeningLine;
  color: Color;
}
