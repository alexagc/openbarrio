# OpenBarrio v1.6.0 Bundle Weight & Core Web Vitals Verification

Measured inside Docker (`pnpm --filter @openbarrio/web run build`, Vite `v8.3.8`):

| Asset / Chunk | Raw Size | Gzip Size | Load Timing | CWV Impact on Existing Views |
| :--- | ---: | ---: | :--- | :--- |
| `dist/index.html` | 2.55 kB | 1.01 kB | Initial document | Baseline |
| `dist/assets/index-*.css` | 211.28 kB | 33.51 kB | Initial render | Baseline |
| `dist/assets/index-*.js` | 2,991.40 kB | 778.82 kB | Initial entry | **0 KB** of `pdfjs-dist` or `@duckdb/duckdb-wasm` |
| `dist/assets/pdf-*.js` | 500.13 kB | 152.68 kB | On-demand (`NotaSimpleCard` upload) | **0 KB** on Landing / Map / Dossier |
| `dist/assets/pdf.worker.min-*.mjs` | 1,327.59 kB | — | On-demand (PDF Web Worker) | **0 KB** on Landing / Map / Dossier |
| `dist/assets/pdf.worker-*.js` | 1,243.54 kB | 392.38 kB | On-demand fallback worker | **0 KB** on Landing / Map / Dossier |
| `dist/assets/duckdb-browser-*.js` | 201.21 kB | 46.57 kB | On-demand (`/datos-abiertos` query click) | **0 KB** on Landing / Map / Dossier |
| `duckdb-eh.wasm` (externalized) | ~35.91 MB | On-demand HTTP | Loaded from `VITE_DUCKDB_BASE_URL` or jsDelivr CDN | **0 KB** in Pages deploy (stays below 25 MiB Pages asset cap) & **0 KB** initial CWV impact |

## Verification Summary
- **Lazy Isolation:** Verified by automated test (`apps/web/tests/open-data-explorer.test.tsx`) confirming `App.tsx`, `LandingView.tsx`, `GisWorkspaceView.tsx`, and `AuditDossier.tsx` contain zero static imports of `@duckdb/duckdb-wasm` or `pdfjs-dist`.
- **No COOP/COEP Regressions:** `duckdb-client.ts` explicitly selects single-threaded `eh`/`mvp` bundles (omitting `coi`), preserving `?embed=true` iframes and direct MapLibre/R2 requests without `Cross-Origin-Embedder-Policy`.
- **LCP / INP / CLS:** Existing routes (`/`, `/map`, `/informe/:refcat`, `/metodologia`, `/privacidad`, micro-tools) execute zero additional network fetches or WASM/PDF worker initialization on load.
