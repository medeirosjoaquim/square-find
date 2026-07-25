/** Per-line spaced repetition stats, persisted in localStorage. */

export interface LineStats {
  interval: number; // days
  due: number; // epoch ms
  ok: number;
  fail: number;
}

export type SrData = Record<string, LineStats>;

const STORAGE_KEY = 'coord-trainer:openings-sr';
const DAY_MS = 86_400_000;
const MAX_INTERVAL = 64;

export function loadSr(): SrData {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as SrData;
  } catch {
    return {};
  }
}

export function saveSr(data: SrData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable — non-fatal
  }
}

/** Records a completed line. Success doubles the interval, failure resets it. */
export function recordResult(data: SrData, key: string, success: boolean): void {
  const prev = data[key];
  const interval = success ? Math.min(Math.max(1, (prev?.interval ?? 0) * 2), MAX_INTERVAL) : 0;
  data[key] = {
    interval,
    due: Date.now() + interval * DAY_MS,
    ok: (prev?.ok ?? 0) + (success ? 1 : 0),
    fail: (prev?.fail ?? 0) + (success ? 0 : 1),
  };
  saveSr(data);
}

/** A studied line is due when its review date has passed. */
export function isDue(data: SrData, key: string): boolean {
  const s = data[key];
  return !!s && s.due <= Date.now();
}

export function dueCount(data: SrData): number {
  return Object.keys(data).filter((k) => isDue(data, k)).length;
}

export function studiedCount(data: SrData): number {
  return Object.keys(data).length;
}

export function nextReviewText(data: SrData, key: string): string {
  const s = data[key];
  if (!s) return 'not studied yet';
  if (s.interval === 0 || s.due <= Date.now()) return 'due now';
  const days = Math.ceil((s.due - Date.now()) / DAY_MS);
  return `next review in ${days}d`;
}
