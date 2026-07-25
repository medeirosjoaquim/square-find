# Openings data

- `train-00000-of-00001.parquet` (226MB) — source dataset (ECO openings, includes an `img` blob column). Kept outside `public/` so it is not copied into `dist/` on build.
- `../public/openings/openings.parquet` (136KB) — slim runtime copy loaded by DuckDB-WASM in the browser.

Regenerate the runtime file after replacing the source dataset:

```bash
duckdb -c "COPY (SELECT eco, name, pgn, uci FROM 'data/train-00000-of-00001.parquet') TO 'public/openings/openings.parquet' (FORMAT PARQUET, COMPRESSION ZSTD);"
```
