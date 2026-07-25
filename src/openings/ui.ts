import type { Color } from 'chessground/types';
import { appearanceClassNames } from '../board';
import { el } from '../ui';
import type { GameSettings } from '../types';
import { dueCount, isDue, studiedCount, type SrData } from './sr';
import { lineFamily, lineKey, type OpeningLine, type OpeningsStatus } from './types';

export interface OpeningsSidebarRefs {
  root: HTMLElement;
  srSummary: HTMLElement;
}

export interface OpeningsSidebarOptions {
  lines: OpeningLine[];
  sr: SrData;
  initialColor: Color;
  onStartLine: (line: OpeningLine, color: Color) => void;
}

/** Sidebar: family search/list, variant picker, play-as toggle, SR summary. */
export function renderOpeningsSidebar(opts: OpeningsSidebarOptions): OpeningsSidebarRefs {
  const sidebar = el('aside', 'sidebar');
  sidebar.appendChild(el('h1', 'title', 'Openings Trainer'));
  sidebar.appendChild(el('p', 'subtitle', 'Pick a line, repeat the moves'));

  let color: Color = opts.initialColor;

  // --- Play as ---
  const playAsRow = el('div', 'option-group');
  playAsRow.appendChild(el('span', 'option-label', 'Play as'));
  const playAsBtns = el('div', 'option-buttons');
  const whiteBtn = el('button', 'option-btn', 'White');
  const blackBtn = el('button', 'option-btn', 'Black');
  whiteBtn.type = blackBtn.type = 'button';
  const syncPlayAs = () => {
    whiteBtn.classList.toggle('selected', color === 'white');
    blackBtn.classList.toggle('selected', color === 'black');
  };
  whiteBtn.addEventListener('click', () => {
    color = 'white';
    syncPlayAs();
  });
  blackBtn.addEventListener('click', () => {
    color = 'black';
    syncPlayAs();
  });
  syncPlayAs();
  playAsBtns.appendChild(whiteBtn);
  playAsBtns.appendChild(blackBtn);
  playAsRow.appendChild(playAsBtns);

  const gameSection = el('div', 'settings-section');
  gameSection.appendChild(el('h3', 'section-title', 'Game'));
  gameSection.appendChild(playAsRow);
  sidebar.appendChild(gameSection);

  // --- Opening picker ---
  const pickerSection = el('div', 'settings-section');
  pickerSection.appendChild(el('h3', 'section-title', 'Opening'));

  const search = el('input', 'search-input') as HTMLInputElement;
  search.type = 'search';
  search.placeholder = 'Search openings…';
  pickerSection.appendChild(search);

  const familyList = el('div', 'family-list');
  const variantList = el('div', 'variant-list');
  pickerSection.appendChild(familyList);
  pickerSection.appendChild(variantList);
  sidebar.appendChild(pickerSection);

  // --- SR summary ---
  const srSummary = el('div', 'sr-summary', srText(opts.sr));
  sidebar.appendChild(srSummary);

  // --- data ---
  const families = new Map<string, OpeningLine[]>();
  for (const line of opts.lines) {
    const fam = lineFamily(line.name);
    const arr = families.get(fam) ?? [];
    arr.push(line);
    families.set(fam, arr);
  }
  const familyNames = [...families.keys()].sort();

  let selectedFamily: string | null = null;

  function renderFamilies(filter: string): void {
    familyList.replaceChildren();
    const q = filter.trim().toLowerCase();
    for (const fam of familyNames) {
      if (q && !fam.toLowerCase().includes(q)) continue;
      const btn = el('button', 'family-item', fam);
      btn.type = 'button';
      if (fam === selectedFamily) btn.classList.add('selected');
      btn.addEventListener('click', () => {
        selectedFamily = fam;
        renderFamilies(search.value);
        renderVariants(fam);
      });
      familyList.appendChild(btn);
    }
    if (familyList.children.length === 0) {
      familyList.appendChild(el('p', 'subtitle', 'No matches'));
    }
  }

  function renderVariants(fam: string): void {
    variantList.replaceChildren();
    variantList.appendChild(el('h3', 'section-title', `${fam} — variations`));
    for (const line of families.get(fam) ?? []) {
      const variant = line.name.includes(':') ? line.name.split(':').slice(1).join(':').trim() : 'Main line';
      const btn = el('button', 'variant-item');
      btn.type = 'button';
      btn.appendChild(el('span', 'variant-name', variant));
      const meta = el('span', 'variant-meta', `${line.eco} · ${line.uci.trim().split(/\s+/).length} moves`);
      btn.appendChild(meta);
      if (isDue(opts.sr, lineKey(line))) {
        btn.appendChild(el('span', 'due-dot', '●'));
        btn.title = 'Due for review';
      }
      btn.addEventListener('click', () => {
        variantList.querySelectorAll('.variant-item').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        opts.onStartLine(line, color);
      });
      variantList.appendChild(btn);
    }
  }

  search.addEventListener('input', () => renderFamilies(search.value));
  renderFamilies('');

  return { root: sidebar, srSummary };
}

export function srText(sr: SrData): string {
  return `${dueCount(sr)} lines due · ${studiedCount(sr)} studied`;
}

export interface OpeningsScreenRefs {
  root: HTMLElement;
  statusLine: HTMLElement;
  hint: HTMLElement;
  progress: HTMLElement;
  boardWrap: HTMLElement;
  boardContainer: HTMLElement;
  feedback: HTMLElement;
}

export function renderOpeningsScreen(settings: GameSettings): OpeningsScreenRefs {
  const root = el('div', 'screen openings-screen');

  const header = el('div', 'openings-header');
  const statusLine = el('div', 'openings-status', 'Select an opening to begin');
  const hint = el('div', 'openings-hint', '');
  const progress = el('div', 'openings-progress', '');
  header.appendChild(statusLine);
  header.appendChild(hint);
  header.appendChild(progress);
  root.appendChild(header);

  const boardWrap = el(
    'div',
    `board-wrap size-${settings.boardSize} ${appearanceClassNames(settings)}`,
  );
  const boardContainer = el('div', 'board');
  boardWrap.appendChild(boardContainer);
  root.appendChild(boardWrap);

  const feedback = el('div', 'feedback-overlay');
  root.appendChild(feedback);

  return { root, statusLine, hint, progress, boardWrap, boardContainer, feedback };
}

export function renderOpeningsStatus(refs: OpeningsScreenRefs, s: OpeningsStatus, lineName: string | null): void {
  const moves = 'ply' in s ? `Move ${Math.min(s.ply + 1, s.total)}/${s.total}` : '';
  const errors = 'errors' in s && s.errors > 0 ? ` · ${s.errors} error${s.errors > 1 ? 's' : ''}` : '';
  switch (s.type) {
    case 'idle':
      refs.statusLine.textContent = 'Select an opening to begin';
      refs.hint.textContent = '';
      refs.progress.textContent = '';
      break;
    case 'user-turn':
      refs.statusLine.textContent = lineName ?? '';
      refs.hint.textContent = `Your move: ${s.san}`;
      refs.progress.textContent = `${moves}${errors}`;
      break;
    case 'opponent-turn':
      refs.statusLine.textContent = lineName ?? '';
      refs.hint.textContent = 'Watch…';
      refs.progress.textContent = `${moves}${errors}`;
      break;
    case 'correct':
      refs.hint.textContent = `✓ ${s.san}`;
      break;
    case 'wrong':
      refs.hint.textContent = `✗ it was ${s.san} — watch the replay`;
      refs.progress.textContent = `${moves}${errors}`;
      break;
    case 'done':
      refs.statusLine.textContent = lineName ?? '';
      refs.hint.textContent =
        s.errors === 0 ? '🎉 Line complete — perfect!' : `Line complete with ${s.errors} error${s.errors > 1 ? 's' : ''}`;
      refs.progress.textContent = 'Pick another variation, or replay to review';
      break;
  }
}
