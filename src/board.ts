import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Config } from 'chessground/config';
import type { Key } from 'chessground/types';
import type { GameSettings } from './types';

export const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const baseConfig: Config = {
  orientation: 'white',
  coordinates: true,
  movable: {
    free: false,
    color: undefined,
  },
  highlight: {
    lastMove: false,
    check: false,
  },
  animation: {
    enabled: false,
  },
};

/** Initializes the interactive game board. No movement, selection only. */
export function createBoard(
  container: HTMLElement,
  onSelect: (key: Key) => void,
  settings: GameSettings,
): Api {
  return Chessground(container, {
    ...baseConfig,
    fen: settings.mode === 'blindfold' ? EMPTY_FEN : START_FEN,
    coordinatesOnSquares: settings.coordPosition === 'inside',
    selectable: {
      enabled: true,
    },
    // allow programmatic events (e2e tests, automation)
    trustAllEvents: true,
    events: {
      select: onSelect,
    },
  });
}

/** Non-interactive board used as a live settings preview on the start screen. */
export function createPreviewBoard(container: HTMLElement, coordinatesOnSquares = false): Api {
  return Chessground(container, {
    ...baseConfig,
    viewOnly: true,
    fen: START_FEN,
    coordinatesOnSquares,
    selectable: {
      enabled: false,
    },
  });
}

/** Board for the openings trainer: pieces moveable by the user, move events. */
export function createOpeningsBoard(
  container: HTMLElement,
  onMove: (orig: Key, dest: Key) => void,
): Api {
  return Chessground(container, {
    ...baseConfig,
    fen: START_FEN,
    animation: {
      enabled: true,
    },
    movable: {
      free: true,
      color: undefined, // enabled by the trainer when it's the user's turn
      showDests: false,
      events: {
        // fires ONLY for genuine user moves — unlike events.move, which also
        // fires (possibly deferred) for programmatic api.move calls
        after: (orig, dest) => onMove(orig, dest),
      },
    },
    selectable: {
      enabled: true, // allows click-click moves, not just drags
    },
    // allow programmatic events (e2e tests, automation)
    trustAllEvents: true,
  });
}

/** Draws temporary colored feedback on a square. */
export function highlightSquare(api: Api, square: Key, color: 'green' | 'red'): void {
  api.setShapes([{ orig: square, brush: color }]);
}

/** Removes all drawn shapes. */
export function clearHighlights(api: Api): void {
  api.setShapes([]);
}

/** CSS classes that apply the visual settings (theme, coord color/size). */
export function appearanceClassNames(s: GameSettings): string {
  return [
    `theme-${s.theme}`,
    `coords-pos-${s.coordPosition}`,
    `coords-size-${s.coordSize}`,
    s.coordColor !== 'auto' ? `coords-color-${s.coordColor}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
