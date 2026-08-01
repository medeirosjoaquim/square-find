import type { Api } from 'chessground/api';
import type { Color } from 'chessground/types';
import {
  appearanceClassNames,
  createBoard,
  createOpeningsBoard,
  createPreviewBoard,
  EMPTY_FEN,
  START_FEN,
} from './board';
import { Game } from './game';
import { loadOpenings } from './openings/db';
import { loadSr, recordResult } from './openings/sr';
import { OpeningsTrainer } from './openings/trainer';
import { lineKey, type OpeningLine, type OpeningsStatus } from './openings/types';
import {
  renderOpeningsScreen,
  renderOpeningsSidebar,
  renderOpeningsStatus,
  srText,
  type OpeningsScreenRefs,
} from './openings/ui';
import { DEFAULT_SETTINGS, type GameSettings, type GameState } from './types';
import {
  el,
  flashFeedback,
  renderEndScreen,
  renderGameScreen,
  renderStartScreen,
  type GameScreenRefs,
} from './ui';
import { calculateAccuracy, findLabelText, formatTime, targetLabel } from './utils';

type View = 'coords' | 'openings';

export function initApp(root: HTMLElement): void {
  let view: View = 'coords';

  // coord trainer state
  let game: Game | null = null;
  let gameRefs: GameScreenRefs | null = null;
  let previewApi: Api | null = null;
  let lastSettings: GameSettings = { ...DEFAULT_SETTINGS };

  // openings trainer state
  let openings: OpeningLine[] | null = null;
  let openingsLoading: Promise<OpeningLine[]> | null = null;
  let trainer: OpeningsTrainer | null = null;
  let openingsApi: Api | null = null;
  let openingsColor: Color = 'white';
  let openingsDrill = 0; // 0 = off, otherwise consecutive correct reps per move
  let srData = loadSr();

  /* ---------------- Zen mode ---------------- */

  function setZen(on: boolean): void {
    document.body.classList.toggle('zen-mode', on);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setZen(false);
  });

  function navTabs(): HTMLElement {
    const nav = el('nav', 'app-nav');
    const tabs: { id: View; label: string }[] = [
      { id: 'coords', label: 'Coordinates' },
      { id: 'openings', label: 'Openings' },
    ];
    for (const t of tabs) {
      const btn = el('button', 'nav-tab', t.label);
      btn.type = 'button';
      btn.classList.toggle('active', view === t.id);
      btn.addEventListener('click', () => switchView(t.id));
      nav.appendChild(btn);
    }
    return nav;
  }

  function show(...nodes: HTMLElement[]): void {
    root.replaceChildren(navTabs(), ...nodes);
  }

  function switchView(v: View): void {
    if (v === view) return;
    view = v;
    game?.destroy();
    game = null;
    trainer?.stop();
    if (v === 'coords') showStart();
    else void showOpenings();
  }

  /* ---------------- Coordinates trainer ---------------- */

  function showStart(): void {
    game?.destroy();
    game = null;
    gameRefs = null;
    previewApi?.destroy();

    const layout = el('div', 'layout');
    const sidebar = renderStartScreen({
      defaults: lastSettings,
      onChange: updatePreview,
      onStart: startGame,
    });

    const main = el('div', 'main-area');
    const boardHost = el('div', 'board-host');
    const previewWrap = el('div', previewClassNames(lastSettings));
    const previewBoard = el('div', 'board');
    previewWrap.appendChild(previewBoard);
    boardHost.appendChild(previewWrap);
    main.appendChild(boardHost);
    main.appendChild(el('p', 'preview-caption', 'Live preview — pick any settings and start'));

    layout.appendChild(sidebar);
    layout.appendChild(main);
    show(layout);

    previewApi = createPreviewBoard(previewBoard, lastSettings.coordPosition === 'inside');
    let previewCoordPos = lastSettings.coordPosition;
    updatePreview(lastSettings);

    function updatePreview(s: GameSettings): void {
      previewWrap.className = previewClassNames(s);
      // chessground only rebuilds the coords DOM at creation (or on orientation
      // change), so toggling inside/outside requires recreating the board
      if (s.coordPosition !== previewCoordPos) {
        previewCoordPos = s.coordPosition;
        previewApi?.destroy();
        previewApi = createPreviewBoard(previewBoard, s.coordPosition === 'inside');
      }
      previewApi?.set({
        fen: s.mode === 'blindfold' ? EMPTY_FEN : START_FEN,
        orientation: s.orientation === 'black' ? 'black' : 'white',
        coordinatesOnSquares: s.coordPosition === 'inside',
      });
    }
  }

  function previewClassNames(s: GameSettings): string {
    return `board-wrap preview-board size-${s.boardSize} ${appearanceClassNames(s)}`;
  }

  function startGame(settings: GameSettings): void {
    lastSettings = { ...settings };
    previewApi?.destroy();
    previewApi = null;
    game?.destroy();

    gameRefs = renderGameScreen(settings);
    const refs = gameRefs;

    let boardApi: Api;
    let gameCoordPos = settings.coordPosition;

    const sidebar = renderStartScreen({
      defaults: settings,
      startLabel: 'Restart',
      onChange: applyLiveSettings,
      onStart: (s) => startGame(s),
    });
    const main = el('div', 'main-area game-area');
    main.appendChild(refs.root);
    const layout = el('div', 'layout in-game coords-game');
    layout.appendChild(sidebar);
    layout.appendChild(main);
    show(layout);

    // create the board only AFTER the container is attached to the document,
    // otherwise chessground measures 0x0 bounds and draws shapes at NaN coords
    boardApi = createBoard(refs.boardContainer, (key) => game?.handleSelect(key), settings);

    refs.flipBtn.addEventListener('click', () => game?.flip());
    refs.endBtn.addEventListener('click', () => game?.end());
    refs.zenBtn.addEventListener('click', () => setZen(true));

    game = new Game(
      boardApi,
      {
        onStateChange: (state) => updateStats(refs, state),
        onCorrect: () => flashFeedback(refs.feedback, 'correct'),
        onWrong: () => flashFeedback(refs.feedback, 'wrong'),
        onGameOver: (state) => showEnd(state),
      },
      settings,
    );
    game.start();

    function applyLiveSettings(s: GameSettings): void {
      lastSettings = { ...s };
      refs.root.classList.toggle('target-center', s.targetPosition === 'center');
      refs.boardWrap.className = `board-wrap size-${s.boardSize} ${appearanceClassNames(s)}`;
      // chessground only rebuilds the coords DOM at creation, so toggling
      // inside/outside requires recreating the board
      if (s.coordPosition !== gameCoordPos) {
        gameCoordPos = s.coordPosition;
        boardApi.destroy();
        boardApi = createBoard(refs.boardContainer, (key) => game?.handleSelect(key), s);
        game?.replaceBoard(boardApi);
      }
      game?.updateSettings(s);
    }
  }

  function updateStats(refs: GameScreenRefs, state: Readonly<GameState>): void {
    const label = state.targetSquare ? targetLabel(state.targetSquare, state.drillKind) : '—';
    refs.findLabel.textContent = findLabelText(state.drillKind);
    refs.target.textContent = label;
    refs.targetOverlay.textContent = state.targetSquare ? label : '';
    refs.score.textContent = String(state.score);
    refs.streak.textContent = String(state.streak);
    refs.timer.textContent =
      state.timeRemaining === null ? '∞' : formatTime(state.timeRemaining);
    refs.timer.classList.toggle(
      'urgent',
      state.timeRemaining !== null && state.timeRemaining <= 10,
    );
    refs.accuracy.textContent = `${calculateAccuracy(state.correctAttempts, state.totalAttempts)}%`;
  }

  function showEnd(state: Readonly<GameState>): void {
    show(
      renderEndScreen({
        score: state.score,
        accuracy: calculateAccuracy(state.correctAttempts, state.totalAttempts),
        bestStreak: state.bestStreak,
        timed: state.settings.timer !== 'off',
        onPlayAgain: showStart,
      }),
    );
  }

  /* ---------------- Openings trainer ---------------- */

  function getOpenings(): Promise<OpeningLine[]> {
    if (openings) return Promise.resolve(openings);
    openingsLoading ??= loadOpenings().then((lines) => {
      openings = lines;
      return lines;
    });
    return openingsLoading;
  }

  async function showOpenings(): Promise<void> {
    trainer?.stop();
    openingsApi?.destroy();
    previewApi?.destroy();
    previewApi = null;

    const layout = el('div', 'layout in-game openings-game');
    const main = el('div', 'main-area game-area');
    main.appendChild(el('p', 'subtitle', 'Loading openings…'));
    layout.appendChild(main);
    show(layout);

    let lines: OpeningLine[];
    try {
      lines = await getOpenings();
    } catch (err) {
      main.replaceChildren(el('p', 'subtitle', `Failed to load openings: ${String(err)}`));
      return;
    }
    if (view !== 'openings') return; // user switched away while loading

    const refs = renderOpeningsScreen(lastSettings);
    const sidebarRefs = renderOpeningsSidebar({
      lines,
      sr: srData,
      initialColor: openingsColor,
      onStartLine: (line, color) => {
        openingsColor = color;
        trainer?.startLine(line, color, openingsDrill);
      },
      initialDrill: openingsDrill,
      onDrillChange: (reps) => {
        openingsDrill = reps;
        // restart the active line so the new drill setting applies immediately
        if (trainer?.currentLine) {
          trainer.startLine(trainer.currentLine, openingsColor, openingsDrill);
        }
      },
    });

    main.replaceChildren(refs.root);
    layout.replaceChildren(sidebarRefs.root, main);

    trainer = new OpeningsTrainer((status) => onTrainerStatus(refs, sidebarRefs.srSummary, status));
    openingsApi = createOpeningsBoard(refs.boardContainer, (orig, dest) =>
      trainer?.handleUserMove(orig, dest),
    );
    trainer.attach(openingsApi);
    refs.zenBtn.addEventListener('click', () => setZen(true));
    // exposed for e2e tests / debugging
    (window as unknown as { __trainer: OpeningsTrainer }).__trainer = trainer;
    renderOpeningsStatus(refs, { type: 'idle' }, null);
  }

  function onTrainerStatus(
    refs: OpeningsScreenRefs,
    srSummary: HTMLElement,
    status: OpeningsStatus,
  ): void {
    if (status.type === 'correct') flashFeedback(refs.feedback, 'correct');
    if (status.type === 'wrong') flashFeedback(refs.feedback, 'wrong');
    if (status.type === 'done' && trainer?.currentLine) {
      recordResult(srData, lineKey(trainer.currentLine), status.errors === 0);
      srSummary.textContent = srText(srData);
    }
    renderOpeningsStatus(refs, status, trainer?.currentLine?.name ?? null);
  }

  showStart();
}
