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
export type AxisHighlight = 'off' | 'rows' | 'cols' | 'both';
/** What the user must identify: an exact square, a whole rank, a whole file, or a random mix. */
export type Drill = 'square' | 'rows' | 'cols' | 'lines';
/** The kind of the current round's target (resolved per round from `Drill`). */
export type DrillKind = 'square' | 'row' | 'col';

export interface GameSettings {
  mode: Mode;
  orientation: OrientationSetting;
  boardSize: BoardSize;
  timer: TimerSetting;
  drill: Drill;
  spacedRepetition: boolean;
  /** When SR is on, how many correct reviews of a missed square are required to master it. */
  srRepetitions: number;
  learn: boolean; // learn mode: target square is highlighted
  /** Highlight the rank/file/both of the current target square as a coordinate guide. */
  axisHighlight: AxisHighlight;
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
  drill: 'square',
  spacedRepetition: false,
  srRepetitions: 2,
  learn: false,
  axisHighlight: 'off',
  theme: 'brown',
  coordColor: 'auto',
  coordSize: 'medium',
  coordPosition: 'outside',
  targetPosition: 'header',
};

export interface GameState {
  targetSquare: Key | null; // e.g. "e4"; for row/col drills, a representative square on the line
  /** How the current target should be interpreted/displayed (square vs row vs col). */
  drillKind: DrillKind;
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
    drillKind: 'square',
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
