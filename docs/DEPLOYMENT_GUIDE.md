# OpenBarrio Cloudflare Production Deployment & Hardening Guide 🚀🇪🇸

This guide documents the end-to-step operational procedure for provisioning, configuring, and hardening OpenBarrio's production infrastructure on Cloudflare Edge.

---

## 1. Cloudflare Infrastructure Architecture

OpenBarrio is designed for zero-cold-start execution and edge sovereignty across the global Cloudflare network:

```
[ Idealista / Fotocasa Portal ]   [ Web Dashboard (openbarrio-web.pages.dev) ]
                \                               /
                 \                             /
        [ Cloudflare Edge Workers API (openbarrio-api.workers.dev) ]
         ├── Security & Strict CORS Middleware
         ├── Rate Limiter (Sliding Window per IP)
         ├── Cloudflare Cache API (90-day TTL: 7,776,000s)
         ├── Cloudflare D1 (openbarrio-d1 SQLite: ~36,000 INE Census Tracts)
         └── Cloudflare R2 (openbarrio-r2 Bucket: PMTiles Vector Boundaries)
```

---

## 2. Step 1: Cloudflare Account & Credentials Setup

### 2.1. Obtain your Cloudflare Account ID
1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Select any domain or navigate to **Workers & Pages** in the left sidebar.
3. On the right-hand overview pane, locate **Account ID**.
4. Click to copy this 32-character hexadecimal string (e.g. `a1b2c3d4e5f60718293a4b5c6d7e8f90`).

### 2.2. Generate Least-Privilege Cloudflare API Token
1. Go to [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens).
2. Click **Create Token** -> Select **Create Custom Token**.
3. Name the token: `openbarrio-ci-deploy`.
4. Configure the following permissions under **Permissions**:
   * **Account** -> **Workers Scripts** -> **Edit**
   * **Account** -> **Workers KV Storage** -> **Edit**
   * **Account** -> **Workers R2 Storage** -> **Edit**
   * **Account** -> **D1** -> **Edit**
   * **Account** -> **Cloudflare Pages** -> **Edit**
   * **User** -> **User Details** -> **Read**
5. Under **Account Resources**, select **Include** -> **All accounts** (or your specific account).
6. Under **TTL**, set your preferred expiration or leave as default.
7. Click **Continue to summary** -> **Create Token**.
8. **Save the token immediately** (it will only be displayed once).

---

## 3. Step 2: Provision Cloudflare Edge Resources (D1 & R2)

OpenBarrio utilizes **Cloudflare D1** (distributed SQLite) for sub-5ms INE income queries and **Cloudflare R2** for serving IGN PMTiles vector boundaries.

### 3.1. Create the D1 Database
Run the following command from the repository root:

```bash
# Using pnpm in apps/api
pnpm --filter @openbarrio/api d1:create

# Or directly with wrangler
npx wrangler d1 create openbarrio-d1
```

Wrangler will output configuration details containing the generated `database_id`:
```toml
[[d1_databases]]
binding = "DB"
database_name = "openbarrio-d1"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 3.2. Update `wrangler.jsonc`
Open `apps/api/wrangler.jsonc` and replace the placeholder `database_id` with your actual database UUID:
```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "openbarrio-d1",
    "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "migrations_dir": "migrations"
  }
]
```

### 3.3. Apply Remote Database Migrations
Apply the initial census tract schema to your live D1 database:

```bash
pnpm --filter @openbarrio/api d1:migrate:remote

# Or directly with wrangler:
npx wrangler d1 execute openbarrio-d1 --file=apps/api/migrations/0001_initial_schema.sql --remote
```

### 3.4. Create the Cloudflare R2 Storage Bucket
Create the storage bucket for hosting the compiled census tract PMTiles files:

```bash
pnpm --filter @openbarrio/api r2:create

# Or directly with wrangler:
npx wrangler r2 bucket create openbarrio-r2
```

---

## 4. Step 3: Configure GitHub Repository Secrets

To allow GitHub Actions CI/CD to build, migrate, and deploy automatically on every push to `main`:

1. Open your repository on GitHub: `https://github.com/alexagc/openbarrio/settings/secrets/actions`.
2. Click **New repository secret**.
3. Add the following secrets:

| Secret Name | Description | Example Value |
| :--- | :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | API Token created in Step 2.2 | `v_4xYz1234567890abcdef...` |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID copied in Step 2.1 | `a1b2c3d4e5f60718293a4b5c6d7e8f90` |

---

## 5. Step 4: Automated CI/CD Pipeline (Release-Driven Deployment)

To ensure production stability, deployment to Cloudflare Edge is triggered strictly upon **publishing a release** or **pushing a version tag** (as well as via manual `workflow_dispatch`):

* **Triggers:**
  * **GitHub Release:** Publishing a release in GitHub (`release: [published]`).
  * **Git Version Tag:** Pushing a semantic version tag (e.g. `v0.2.0`, `v1.0.0`).
  * **Manual Trigger:** Running the `workflow_dispatch` event in the GitHub Actions UI.

* **Pipeline Execution Steps (`.github/workflows/deploy.yml`):**
  1. **Build Monorepo:** Runs `pnpm run build` across `@openbarrio/core`, `@openbarrio/api`, and `@openbarrio/web`.
  2. **Apply D1 Migrations:** Runs `d1 execute openbarrio-d1 --file=migrations/0001_initial_schema.sql --remote --yes` to ensure schema updates are applied.
  3. **Deploy API to Cloudflare Workers:** Deploys `apps/api` to `openbarrio-api.workers.dev`.
  4. **Deploy Web Dashboard to Cloudflare Pages:** Deploys `apps/web/dist` to `openbarrio-web.pages.dev`.

* **How to trigger a deployment:**
  ```bash
  # Option 1: Create and push a git tag
  git tag -a v0.2.0 -m "Release v0.2.0: Cloudflare production deployment"
  git push origin v0.2.0

  # Option 2: Publish a GitHub Release via UI or CLI
  gh release create v0.2.0 --title "v0.2.0: Cloudflare Live Deployment" --generate-notes
  ```

---

## 6. Step 5: Verification & Smoke Testing

### 6.1. Health & Liveness Probe
```bash
curl -i https://openbarrio-api.workers.dev/health
```
**Expected Response:**
```http
HTTP/2 200
content-type: application/json; charset=UTF-8
x-content-type-options: nosniff
x-frame-options: DENY

{"status":"ok","service":"openbarrio-api","timestamp":"2026-10-18T14:00:00.000Z"}
```

### 6.2. Interactive OpenAPI & Swagger Documentation
Navigate in your browser to:
* **Swagger UI:** `https://openbarrio-api.workers.dev/docs`
* **OpenAPI 3.0 JSON Spec:** `https://openbarrio-api.workers.dev/docs/json`

### 6.3. Edge Caching Verification (Cloudflare Cache API)
Send an audit query to verify the `X-OpenBarrio-Cache` and `Cache-Control` headers:

```bash
# 1st request (Cache Miss)
curl -I "https://openbarrio-api.workers.dev/api/v1/audit/refcat/9872023VH5797S0001WX"
# -> X-OpenBarrio-Cache: MISS
# -> Cache-Control: public, max-age=7776000, s-maxage=7776000, stale-while-revalidate=86400

# 2nd request (Edge Cache Hit)
curl -I "https://openbarrio-api.workers.dev/api/v1/audit/refcat/9872023VH5797S0001WX"
# -> X-OpenBarrio-Cache: HIT
```

### 6.4. Rate Limiting Verification
Verify rate limiting protection (60 requests/minute per client IP):
```bash
curl -I "https://openbarrio-api.workers.dev/api/v1/audit/refcat/9872023VH5797S0001WX"
# -> RateLimit-Limit: 60
# -> RateLimit-Remaining: 59
# -> RateLimit-Reset: 1729267260
```
Upon exceeding 60 requests within a minute, the server responds with:
* **HTTP 429 Too Many Requests**
* **Retry-After: `<seconds>`**
* **RFC 7807 Payload:**
```json
{
  "type": "https://openbarrio.org/errors/rate-limit-exceeded",
  "title": "Rate Limit Exceeded",
  "status": 429,
  "detail": "Rate limit exceeded. Please wait 45 seconds before retrying.",
  "instance": "/api/v1/audit/refcat/9872023VH5797S0001WX"
}
```

### 6.5. Strict CORS Policy Verification
* **Authorized Origin (Chrome Extension / Web Dashboard):**
  ```bash
  curl -I -H "Origin: https://openbarrio-web.pages.dev" \
    "https://openbarrio-api.workers.dev/api/v1/audit/coords?lat=40.42028&lon=-3.70379"
  # -> Access-Control-Allow-Origin: https://openbarrio-web.pages.dev
  ```
* **Untrusted Origin:**
  ```bash
  curl -I -H "Origin: https://unauthorized-crawler.com" \
    "https://openbarrio-api.workers.dev/api/v1/audit/coords?lat=40.42028&lon=-3.70379"
  # -> Access-Control-Allow-Origin header is omitted (request blocked by browser)
  ```

---

## 7. Step 6: Custom Domain Mapping (Production)

Once ready to point official domains (`openbarrio.org` and `api.openbarrio.org`):

1. **Web Dashboard:**
   * In Cloudflare Dashboard -> **Pages** -> Select `openbarrio-web` -> **Custom domains**.
   * Add `openbarrio.org` and `www.openbarrio.org`.
2. **API Edge Gateway:**
   * In Cloudflare Dashboard -> **Workers & Pages** -> Select `openbarrio-api` -> **Settings** -> **Domains & Routes**.
   * Click **Add** -> **Custom Domain** -> enter `api.openbarrio.org`.
   * Cloudflare automatically issues and manages the SSL/TLS certificates with zero downtime.

---

## 8. FinOps Zero-Cost Architecture & Quota Hardening (v1.3.2)

OpenBarrio is engineered to run indefinitely within Cloudflare's **100% Free Tier (0,00 €/month)**:

### 8.1. Decoupled PMTiles Vector Streaming (`VITE_TILES_URL`)
MapLibre GL fetches vector tiles via RFC 7233 byte-range queries (HTTP 206 Partial Content). To prevent map navigations from consuming the Cloudflare Worker quota (100,000 requests/day):

1. **Local / Docker Development:**
   Leaves `VITE_TILES_URL` unset. The web app automatically falls back to `${VITE_API_URL}/api/v1/tiles`, served directly by the Hono local server.
2. **Production Zero-Worker Streaming (Cloudflare R2 Direct):**
   * In Cloudflare Dashboard -> **R2** -> select `openbarrio-r2` -> **Settings** -> **Custom Domains**.
   * Connect a custom subdomain (e.g. `tiles.openbarrio.org`) or enable the `r2.dev` public bucket URL.
   * Add the environment variable in Cloudflare Pages (`openbarrio-web`):
     ```ini
     VITE_TILES_URL=https://tiles.openbarrio.org
     ```
   * **FinOps Result:** All map tile chunks stream directly from Cloudflare R2 with **0 € egress fees** and **0 Worker request consumption**.

### 8.2. Zero-Write D1 Caching Policy
`CadastralCache` implements a zero-write-on-read policy:
* **Reads:** Cached records are read with an indexed `SELECT` consuming only 1 row read. Stale entries (`expires_at <= now`) are discarded passively without hot-path write amplification.
* **Writes:** D1 writes are strictly reserved for new cadastral ingestions, safeguarding the 100,000 writes/day free quota.
* **Batch Maintenance:** Expired cache rows can be pruned periodically using `cache.pruneExpired(limit)` without incurring hot-path user latency.

---

## 9. Trust, Ministerial Resilience & Remote Selectors (v1.4.0)

### 9.1. D1 Migration `0009_source_snapshots.sql`
Before deploying Worker v1.4.0, apply the source snapshot persistence table to remote Cloudflare D1:
```bash
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0009_source_snapshots.sql --remote
```
* **Zero-Write Read Guarantee:** `SourceSnapshotStore` compares SHA-256 hashes (`payload_hash`) before updating cached snapshots and throttles `verified_at` refreshes to at most once every 24 hours (`SNAPSHOT_VERIFY_THROTTLE_MS`), ensuring steady-state cache hits perform **0 D1 writes**.
* **CadastralCache No Delete-on-Read:** Expired entries are retained in SQLite for `stale` fallback up to `STALE_MAX_DAYS` (`365` days) and pruned only during scheduled Worker cron maintenance (`0 3 1 * *`).

### 9.2. Resilience Parameters & Per-Isolate Circuit Breakers
Configured centrally in `apps/api/src/resilience/config.ts`:
* **Default timeout:** `8,000 ms` (`AbortSignal` enforced per upstream fetch).
* **Retries:** Up to `2` retries (`300 ms`, `900 ms` exponential backoff + jitter) exclusively on transient HTTP 5xx, timeouts, or network errors (never on 4xx).
* **Circuit Breaker:** Opens after `5` consecutive failures inside a `60,000 ms` failure window and probes `half_open` after `60,000 ms`.
* **Operational Caveat (Cloudflare Workers):** Circuit breaker state is stored in volatile Worker isolate memory without KV writes; `GET /api/v1/status/sources` reports isolate breaker state alongside persistent last-verified timestamps read cleanly from D1.

### 9.3. Listing URL Channel & Remote Extension Selectors
* **`POST /api/v1/listing/resolve`:** Zero outbound fetch by design (allowlist + in-memory parsing only). Protected by dedicated in-memory per-isolate rate limits (`10` req/min/IP, `100` req/day/IP). Edge cache middleware bypasses `/api/v1/status`, `/api/v1/extension/`, and non-GET routes.
* **`GET /api/v1/extension/selectors`:** Serves validated `BUNDLED_PORTAL_SELECTORS` JSON (`<= 32 KB`, `Cache-Control: public, max-age=3600`) for Chrome Extension MV3 clients to update DOM selectors cleanly without extension store resubmission or additional permissions.

---

## 10. On-Site Decision Platform, Offline PWA, Transit & Broadband (v1.5.0)

### 10.1. Remote Cloudflare D1 Migrations (`0010`–`0012`)
Before deploying Worker `v1.5.0`, apply the three new schema migrations to remote Cloudflare D1 in order:
```bash
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0010_telemetry_aggregates.sql --remote
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0011_transit_stops.sql --remote
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0012_broadband_coverage.sql --remote
```
* **`0010_telemetry_aggregates.sql`:** Daily aggregated privacy telemetry table (`POST /api/v1/telemetry`), storing strictly anonymous event counts (`event`, `date`, `lens`, `profile`) with isolate memory batching and monthly cron pruning (`0 3 1 * *`) enforcing 13-month retention.
* **`0011_transit_stops.sql`:** Stores NAP-licensed GTFS transit stops (`transit_stops`) and consortium feed completeness (`transit_feed_coverage`).
* **`0012_broadband_coverage.sql`:** Stores SETELECO/CNMC broadband metrics (`broadband_coverage`) keyed by `territory_code` and `municipality_code` with explicit `granularity` (`parcel | population_entity | municipality`) and `source_date`.

### 10.2. CI-Only `NAP_API_KEY` Secret & D1 FinOps Sync Flags
* **`NAP_API_KEY`:** Configure as a **GitHub Actions repository secret** only when ingesting automated feeds from MITMS NAP (`https://nap.transportes.gob.es/`). Never inject `NAP_API_KEY` into Cloudflare Worker runtime secrets.
* **Dedicated-Day Chunk Sync:** `.github/workflows/data-pipeline.yml` runs `etl-transit-broadband` cleanly, and gates remote D1 writes behind explicit dispatch inputs `sync_transit=true` and `sync_broadband=true` (`false` by default) so heavy CEE/facilities sync days remain safely under the 100,000 rows/day free D1 write quota.

### 10.3. Offline PWA Service Worker & Privacy Telemetry Headers
* **`apps/web/public/sw.js` (`APP_VERSION = '2.0.0'`, `ob-shell-v2.0.0`):** Caches static shell assets only (no third-party tiles or ministerial XML) and triggers an accessible manual update toast via `SKIP_WAITING` without surprise reloads. Serve `/sw.js` and `/manifest.webmanifest` with `Cache-Control: no-cache, must-revalidate` so browsers always detect new Worker versions promptly.
* **Privacy & Consent (`/privacidad`):** Telemetry requires explicit user opt-in and sends zero cookies, IP storage, or cadastral references.

---

## 11. Sustainability, Open Data Parquet & Public Transparency (v1.6.0)

### 11.1. Cloudflare R2 CORS & Browser-to-R2 Parquet HTTP Range (`VITE_DATA_URL`)
To let DuckDB-WASM in `/datos-abiertos` read municipal ZSTD Parquet partitions directly from Cloudflare R2 without consuming Worker requests:
1. Export Parquet datasets and manifest via `python3 packages/etl/src/export_open_data_parquet.py` (or trigger `.github/workflows/data-pipeline.yml` with `export_parquet=true` and `sync_parquet_r2=true`).
2. Configure CORS on the `openbarrio-r2` bucket (or its custom domain) allowing `GET`/`HEAD` from `https://openbarrio.org` with `Range` in `AllowedHeaders` and `Content-Range`, `Content-Length`, `Accept-Ranges`, `ETag` in `ExposeHeaders`.
3. Set `VITE_DATA_URL=https://tiles.openbarrio.org/parquet` (or reuse `VITE_TILES_URL`, from which `duckdb-client.ts` derives `${VITE_TILES_URL}/parquet`).
4. Optionally set `VITE_DUCKDB_BASE_URL` to self-host `duckdb-eh.wasm` + worker on R2 (kept externalized from `apps/web/dist` so Cloudflare Pages stays well below its 25 MiB per-file asset cap).

### 11.2. Public Transparency Cost Configuration (`VITE_TRANSPARENCY_CONFIG_JSON`)
By default, `/transparencia` renders explicit configurable placeholders (`amountEur: null`, `isPlaceholder: true`) without fabricated figures. To publish verified live infrastructure costs and funding links, pass a JSON payload matching `TransparencyConfigSchema` via `VITE_TRANSPARENCY_CONFIG_JSON` at Pages build time.

---

## 12. Deep Territory Layers, Migration 0013 & Optional CAMS Secret (v1.7.0)

### 12.1. D1 Schema Migration `0013`
Before deploying Worker `v1.7.0`, apply migration `0013` to remote Cloudflare D1:
```bash
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0013_v170_deep_territory.sql --remote
```
This provisions `urban_planning_zones`, `municipal_security_stats`, `provincial_rural_security_stats`, `air_quality_stations`, `air_quality_cams_grid`, and `layer_coverage_metadata`.

### 12.2. Autonomous Pipeline Trigger (`deep_territory_v170`) & Optional `ADS_API_KEY`
* Because GitHub Actions caps `workflow_dispatch` at `25` inputs, `.github/workflows/data-pipeline.yml` exposes a consolidated `deep_territory_v170` choice input (`run_only` | `run_and_sync` | `skip`) controlling the `etl-deep-territory` job (`process_urban_planning.py`, `process_mir_security.py`, `process_air_quality.py`, plus `urban_planning.pmtiles` and `air_quality_stations.geojson` uploads to R2).
* **`ADS_API_KEY` (Optional CI-Only Secret):** Configure as a GitHub Actions secret only if enabling optional Copernicus Atmosphere Data Store (CAMS `0.1°` grid) ingestion for municipalities beyond the `15 km` MITECO station radius. Without `ADS_API_KEY`, the pipeline degrades cleanly to MITECO station-only point resolution (`41.2%` municipal coverage) and never exposes API keys to the Worker runtime.

---

## 13. Open Platform Layers, Migration 0014 & Workers AI Copilot Kill Switch (v2.0.0)

### 13.1. D1 Schema Migration `0014`
Before deploying Worker `v2.0.0`, apply migration `0014` to remote Cloudflare D1:
```bash
npx wrangler d1 execute openbarrio-d1 --file=./apps/api/migrations/0014_v200_open_platform.sql --remote
```
This provisions `municipal_observatory_aggregates`, `runtime_feature_flags` (seeded with `copilot_enabled = 0`), and `copilot_explanation_cache`.

### 13.2. Workers AI Copilot (`COPILOT_ENABLED` & `COPILOT_MODEL`)
* **Disabled by default:** Unless `COPILOT_ENABLED="true"` AND D1 `runtime_feature_flags.copilot_enabled = 1`, `POST /api/v1/copilot/explain` returns `503` RFC 7807 (`copilot-disabled`) without calling Workers AI.
* **Model & Property Cache:** Defaults to `@cf/meta/llama-3.1-8b-instruct-fast` (`COPILOT_MODEL` overrideable) with `temperature: 0`. Verified responses are cached by `(refcat, lang, sha256(question), methodologyVersion)` in D1 `copilot_explanation_cache` (7-day TTL, pruned monthly in `scheduled()`).
