import { appearanceClassNames } from './board';
import type {
  AxisHighlight,
  BoardSize,
  BoardTheme,
  CoordColor,
  CoordPosition,
  CoordSize,
  Drill,
  GameSettings,
  Mode,
  OrientationSetting,
  TargetPosition,
  TimerSetting,
} from './types';

/** Tiny DOM helper. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Snap a repetitions value to one of the offered choices (2/3/5). */
function clampReps(value: number): number {
  const choices = [2, 3, 5];
  const v = Number.isFinite(value) ? Math.floor(value) : 2;
  return choices.includes(v) ? v : choices.reduce((best, c) => (Math.abs(c - v) < Math.abs(best - v) ? c : best), 2);
}

interface OptionRow<T extends string | number> {
  row: HTMLElement;
  get: () => T;
}

/** A label with a row of mutually-exclusive option buttons below it. */
function optionRow<T extends string | number>(
  label: string,
  options: { id: T; label: string }[],
  initial: T,
  onChange: () => void,
): OptionRow<T> {
  const row = el('div', 'option-group');
  row.appendChild(el('span', 'option-label', label));
  const btnRow = el('div', 'option-buttons');
  const buttons = new Map<T, HTMLButtonElement>();
  for (const opt of options) {
    const btn = el('button', 'option-btn', opt.label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      onChange();
    });
    buttons.set(opt.id, btn);
    btnRow.appendChild(btn);
  }
  buttons.get(initial)?.classList.add('selected');
  row.appendChild(btnRow);
  return {
    row,
    get: () => options.find((o) => buttons.get(o.id)!.classList.contains('selected'))!.id,
  };
}

function section(title: string, rows: HTMLElement[]): HTMLElement {
  const sec = el('div', 'settings-section');
  sec.appendChild(el('h3', 'section-title', title));
  for (const r of rows) sec.appendChild(r);
  return sec;
}

export interface StartScreenOptions {
  defaults: GameSettings;
  startLabel?: string;
  onChange: (settings: GameSettings) => void;
  onStart: (settings: GameSettings) => void;
}

export function renderStartScreen(opts: StartScreenOptions): HTMLElement {
  const d = opts.defaults;
  const sidebar = el('aside', 'sidebar');
  sidebar.appendChild(el('h1', 'title', 'Chess Coordinate Trainer'));
  sidebar.appendChild(el('p', 'subtitle', 'How fast can you find a1–h8?'));

  const changed = () => opts.onChange(collect());

  const board = optionRow<Mode>(
    'Board',
    [
      { id: 'find', label: 'Pieces' },
      { id: 'blindfold', label: 'Empty (blindfold)' },
    ],
    d.mode,
    changed,
  );
  const drill = optionRow<Drill>(
    'Drill',
    [
      { id: 'square', label: 'Square' },
      { id: 'rows', label: 'Rows' },
      { id: 'cols', label: 'Cols' },
      { id: 'lines', label: 'Rows & cols' },
    ],
    d.drill,
    changed,
  );
  const learn = optionRow<'on' | 'off'>(
    'Learn mode',
    [
      { id: 'off', label: 'Off' },
      { id: 'on', label: 'On (highlight target)' },
    ],
    d.learn ? 'on' : 'off',
    changed,
  );
  const sr = optionRow<'on' | 'off'>(
    'Spaced repetition',
    [
      { id: 'off', label: 'Off' },
      { id: 'on', label: 'On' },
    ],
    d.spacedRepetition ? 'on' : 'off',
    changed,
  );
  // Repetitions selector: only relevant (and visible) when SR is on.
  const srReps = optionRow<number>(
    'Repetitions',
    [
      { id: 2, label: '2×' },
      { id: 3, label: '3×' },
      { id: 5, label: '5×' },
    ],
    clampReps(d.srRepetitions),
    changed,
  );
  const syncSrDeps = () => {
    srReps.row.style.display = sr.get() === 'on' ? '' : 'none';
  };
  // The optionRow click handler already calls `changed`; also sync visibility.
  sr.row.addEventListener('click', () => syncSrDeps());
  syncSrDeps();
  const timer = optionRow<TimerSetting>(
    'Timer',
    [
      { id: 'off', label: 'Off' },
      { id: '30', label: '30s' },
      { id: '60', label: '60s' },
      { id: '120', label: '120s' },
    ],
    d.timer,
    changed,
  );
  const targetPos = optionRow<TargetPosition>(
    'Target',
    [
      { id: 'header', label: 'Header' },
      { id: 'center', label: 'Center of board' },
    ],
    d.targetPosition,
    changed,
  );
  const axis = optionRow<AxisHighlight>(
    'Highlight axes',
    [
      { id: 'off', label: 'Off' },
      { id: 'rows', label: 'Rows' },
      { id: 'cols', label: 'Cols' },
      { id: 'both', label: 'Both' },
    ],
    d.axisHighlight,
    changed,
  );
  const orientation = optionRow<OrientationSetting>(
    'Orientation',
    [
      { id: 'white', label: 'White' },
      { id: 'black', label: 'Black' },
      { id: 'auto', label: 'Auto-flip' },
    ],
    d.orientation,
    changed,
  );
  const size = optionRow<BoardSize>(
    'Board size',
    [
      { id: 'small', label: 'S' },
      { id: 'medium', label: 'M' },
      { id: 'large', label: 'L' },
    ],
    d.boardSize,
    changed,
  );
  const theme = optionRow<BoardTheme>(
    'Board colors',
    [
      { id: 'brown', label: 'Brown' },
      { id: 'blue', label: 'Blue' },
      { id: 'green', label: 'Green' },
      { id: 'gray', label: 'Gray' },
      { id: 'purple', label: 'Purple' },
    ],
    d.theme,
    changed,
  );
  const coordPos = optionRow<CoordPosition>(
    'Coordinates',
    [
      { id: 'outside', label: 'Outside' },
      { id: 'inside', label: 'Inside (on squares)' },
    ],
    d.coordPosition,
    changed,
  );
  const coordColor = optionRow<CoordColor>(
    'Coord color',
    [
      { id: 'auto', label: 'Auto' },
      { id: 'white', label: 'White' },
      { id: 'black', label: 'Black' },
      { id: 'green', label: 'Green' },
      { id: 'orange', label: 'Orange' },
    ],
    d.coordColor,
    changed,
  );
  const coordSize = optionRow<CoordSize>(
    'Coord size',
    [
      { id: 'small', label: 'S' },
      { id: 'medium', label: 'M' },
      { id: 'large', label: 'L' },
    ],
    d.coordSize,
    changed,
  );

  function collect(): GameSettings {
    return {
      mode: board.get(),
      drill: drill.get(),
      learn: learn.get() === 'on',
      spacedRepetition: sr.get() === 'on',
      srRepetitions: srReps.get(),
      axisHighlight: axis.get(),
      timer: timer.get(),
      targetPosition: targetPos.get(),
      orientation: orientation.get(),
      boardSize: size.get(),
      theme: theme.get(),
      coordPosition: coordPos.get(),
      coordColor: coordColor.get(),
      coordSize: coordSize.get(),
    };
  }

  sidebar.appendChild(
    section('Game', [board.row, drill.row, learn.row, sr.row, srReps.row, timer.row, targetPos.row, axis.row]),
  );
  sidebar.appendChild(section('Board', [orientation.row, size.row, theme.row]));
  sidebar.appendChild(section('Coordinates', [coordPos.row, coordColor.row, coordSize.row]));

  const startBtn = el('button', 'primary-btn', opts.startLabel ?? 'Start');
  startBtn.type = 'button';
  startBtn.addEventListener('click', () => opts.onStart(collect()));
  sidebar.appendChild(startBtn);

  return sidebar;
}

export interface GameScreenRefs {
  root: HTMLElement;
  target: HTMLElement;
  targetOverlay: HTMLElement;
  findLabel: HTMLElement;
  score: HTMLElement;
  streak: HTMLElement;
  timer: HTMLElement;
  accuracy: HTMLElement;
  boardWrap: HTMLElement;
  boardContainer: HTMLElement;
  feedback: HTMLElement;
  flipBtn: HTMLButtonElement;
  endBtn: HTMLButtonElement;
  zenBtn: HTMLButtonElement;
}

export function renderGameScreen(settings: GameSettings): GameScreenRefs {
  const root = el(
    'div',
    `screen game-screen${settings.targetPosition === 'center' ? ' target-center' : ''}`,
  );

  // Single compact HUD bar: "Find: <square>" on the left, live stats on the right.
  const bar = el('div', 'game-bar');
  const find = el('div', 'game-find');
  const findLabel = el('span', 'find-label', 'Find');
  find.appendChild(findLabel);
  const target = el('span', 'target-square', '—');
  find.appendChild(target);
  bar.appendChild(find);

  const stats = el('div', 'stats-bar');
  const score = statItem(stats, 'Score');
  const streak = statItem(stats, 'Streak');
  const timer = statItem(stats, 'Time');
  const accuracy = statItem(stats, 'Accuracy');
  bar.appendChild(stats);
  root.appendChild(bar);

  const boardHost = el('div', 'board-host');
  const boardWrap = el(
    'div',
    `board-wrap size-${settings.boardSize} ${appearanceClassNames(settings)}`,
  );
  const boardContainer = el('div', 'board');
  boardWrap.appendChild(boardContainer);
  const targetOverlay = el('div', 'target-overlay', '—');
  boardWrap.appendChild(targetOverlay);
  boardHost.appendChild(boardWrap);
  root.appendChild(boardHost);

  const controls = el('div', 'game-controls');
  const flipBtn = el('button', 'secondary-btn', '⇄ Flip board');
  flipBtn.type = 'button';
  const endBtn = el('button', 'secondary-btn', 'End game');
  endBtn.type = 'button';
  const zenBtn = el('button', 'secondary-btn', '⛶ Zen');
  zenBtn.type = 'button';
  zenBtn.title = 'Fullscreen board (Esc to exit)';
  controls.appendChild(flipBtn);
  controls.appendChild(endBtn);
  controls.appendChild(zenBtn);
  root.appendChild(controls);

  const feedback = el('div', 'feedback-overlay');
  root.appendChild(feedback);

  return {
    root,
    target,
    targetOverlay,
    findLabel,
    score,
    streak,
    timer,
    accuracy,
    boardWrap,
    boardContainer,
    feedback,
    flipBtn,
    endBtn,
    zenBtn,
  };
}

function statItem(parent: HTMLElement, label: string): HTMLElement {
  const item = el('div', 'stat');
  item.appendChild(el('span', 'stat-label', label));
  const value = el('span', 'stat-value', '0');
  item.appendChild(value);
  parent.appendChild(item);
  return value;
}

/** Brief fading feedback animation (correct = green, wrong = red). */
export function flashFeedback(overlay: HTMLElement, kind: 'correct' | 'wrong'): void {
  overlay.textContent = kind === 'correct' ? '✓' : '✗';
  overlay.classList.remove('show', 'correct', 'wrong');
  // force reflow so the animation restarts
  void overlay.offsetWidth;
  overlay.classList.add('show', kind);
}

export interface EndScreenOptions {
  score: number;
  accuracy: number;
  bestStreak: number;
  timed: boolean;
  onPlayAgain: () => void;
}

export function renderEndScreen(opts: EndScreenOptions): HTMLElement {
  const screen = el('div', 'screen end-screen');
  screen.appendChild(el('h1', 'title', opts.timed ? "Time's up!" : 'Results'));

  const stats = el('div', 'end-stats');
  endStat(stats, 'Squares found', String(opts.score));
  endStat(stats, 'Accuracy', `${opts.accuracy}%`);
  endStat(stats, 'Best streak', String(opts.bestStreak));
  screen.appendChild(stats);

  const againBtn = el('button', 'primary-btn', 'Play Again');
  againBtn.type = 'button';
  againBtn.addEventListener('click', opts.onPlayAgain);
  screen.appendChild(againBtn);

  return screen;
}

function endStat(parent: HTMLElement, label: string, value: string): void {
  const row = el('div', 'end-stat');
  row.appendChild(el('span', 'end-stat-label', label));
  row.appendChild(el('span', 'end-stat-value', value));
  parent.appendChild(row);
}
