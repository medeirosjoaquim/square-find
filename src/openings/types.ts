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

interface MoveProgress {
  ply: number;
  total: number;
  errors: number;
  repDone: number;
  repTotal: number;
}

export type OpeningsStatus =
  | { type: 'idle' }
  | ({ type: 'user-turn'; san: string } & MoveProgress)
  | ({ type: 'opponent-turn' } & MoveProgress)
  | ({ type: 'correct'; san: string } & MoveProgress)
  | ({ type: 'wrong'; san: string } & MoveProgress)
  | ({ type: 'done' } & MoveProgress);

export interface StartLineRequest {
  line: OpeningLine;
  color: Color;
}
