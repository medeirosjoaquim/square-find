import * as duckdb from '@duckdb/duckdb-wasm';
import duckdbWasmEh from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import type { OpeningLine } from './types';

let dbPromise: Promise<duckdb.AsyncDuckDB> | null = null;

async function initDb(): Promise<duckdb.AsyncDuckDB> {
  // Ship only the eh bundle locally — every modern browser (Chrome 95+,
  // Firefox, Safari 15+) supports wasm exceptions. Ancient browsers fall
  // back to the mvp bundle from jsDelivr instead of us bundling ~41MB extra.
  const cdn = duckdb.getJsDelivrBundles();
  const bundle = await duckdb.selectBundle({
    mvp: cdn.mvp,
    eh: { mainModule: duckdbWasmEh, mainWorker: ehWorker },
  });
  const worker = new Worker(bundle.mainWorker!);
  const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);

  const res = await fetch('/openings/openings.parquet');
  if (!res.ok) throw new Error(`failed to fetch openings.parquet: ${res.status}`);
  await db.registerFileBuffer('openings.parquet', new Uint8Array(await res.arrayBuffer()));
  return db;
}

export function getDb(): Promise<duckdb.AsyncDuckDB> {
  dbPromise ??= initDb();
  return dbPromise;
}

/** Loads all opening lines from the parquet file via DuckDB-WASM. */
export async function loadOpenings(): Promise<OpeningLine[]> {
  const db = await getDb();
  const conn = await db.connect();
  try {
    const result = await conn.query(
      `SELECT eco, name, pgn, uci FROM parquet_scan('openings.parquet') ORDER BY name`,
    );
    return result.toArray().map((row) => row.toJSON() as OpeningLine);
  } finally {
    await conn.close();
  }
}
