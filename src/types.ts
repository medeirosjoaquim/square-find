import type { Key } from 'chessground/types';

export type Mode = 'find' | 'blindfold'; // find = standard pieces; blindfold = empty board
export type OrientationSetting = 'white' | 'black' | 'auto'; // auto = random flip each round
export type BoardSize = 'small' | 'medium' | 'large';
export type TimerSetting = 'off' | '30' | '60' | '120';
export type BoardTheme = 'brown' | 'blue' | 'green' | 'gray' | 'purple';
export type CoordColor = 'auto' | 'white' | 'black' | 'green' | 'orange';
export type CoordSize = 'small' | 'medium' | 'large';
export type CoordPosition = 'outside' | 'inside';
export type TargetPosition = 'header' | 'center';

export interface GameSettings {
  mode: Mode;
  orientation: OrientationSetting;
  boardSize: BoardSize;
  timer: TimerSetting;
  spacedRepetition: boolean;
  learn: boolean; // learn mode: target square is highlighted
  theme: BoardTheme;
  coordColor: CoordColor;
  coordSize: CoordSize;
  coordPosition: CoordPosition;
  /** where the target square text is shown: above the board or centered on it */
  targetPosition: TargetPosition;
}

export const DEFAULT_SETTINGS: GameSettings = {
  mode: 'find',
  orientation: 'white',
  boardSize: 'medium',
  timer: '60',
  spacedRepetition: false,
  learn: false,
  theme: 'brown',
  coordColor: 'auto',
  coordSize: 'medium',
  coordPosition: 'outside',
  targetPosition: 'header',
};

export interface GameState {
  targetSquare: Key | null; // e.g. "e4"
  score: number;
  streak: number;
  bestStreak: number;
  totalAttempts: number;
  correctAttempts: number;
  timeRemaining: number | null; // null = untimed
  isPlaying: boolean;
  settings: GameSettings;
}

export function initialState(settings: GameSettings): GameState {
  return {
    targetSquare: null,
    score: 0,
    streak: 0,
    bestStreak: 0,
    totalAttempts: 0,
    correctAttempts: 0,
    timeRemaining: settings.timer === 'off' ? null : Number(settings.timer),
    isPlaying: false,
    settings,
  };
}
