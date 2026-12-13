# Changelog 📜

All notable changes to the **OpenBarrio** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-13 ("Plataforma abierta")

### Breaking Changes
- **Removed Legacy `AuditScoreBreakdown` Aliases (`@openbarrio/core`):** Removed `socioeconomicScore`, `buildingHealthScore`, `acousticComfortScore`, and `climateSafetyScore` from `AuditScoreBreakdownSchema` and `calculateBarrioScore()`. Clients must read `score.subscores.{socioeconomic,building,environmental,connectivity,urbanPlanning}` (see [docs/migration/v2.md](docs/migration/v2.md)).
- **Removed Positional `calculateBarrioScore()` Overload (`@openbarrio/core`):** Dropped the deprecated positional signature; callers must pass the typed `BarrioScoreInput` object.
- **RFC 7807 on `/api/v1/municipalities/*` (`apps/api`):** Standardized `400` and `404` responses to `application/problem+json` (`InvalidParametersError`, `MunicipalityNotFoundError`) and retired synthetic unknown-municipality fallback fabrication in `MockMunicipalityProvider`.

### Added
- **Municipal Observatory Pilot (`@openbarrio/core`, `apps/api`, `apps/web`, `scripts`):**
  - Added D1 migration `apps/api/migrations/0014_v200_open_platform.sql` (`municipal_observatory_aggregates`, `runtime_feature_flags`, `copilot_explanation_cache`) and local seed support in `scripts/init-local-db.mjs`.
  - Implemented `D1ObservatoryProvider` / `MockObservatoryProvider` and `GET /api/v1/observatory/municipalities`, `GET /api/v1/observatory/municipalities/:code`, and `GET /api/v1/observatory/export?format=csv|json|geojson` aggregating strictly from official D1 datasets (never `cadastral_cache`), enforcing k-anonymity (`n >= 5`, `suppressed_for_privacy`), honest `out_of_coverage`, and CSV formula-injection escaping.
  - Built 5-language `/observatorio` view (`ObservatoryView.tsx`) across `es`, `en`, `ca`, `gl`, `eu`.
- **Verified Agency Cards & Zero-Tracking Shadow DOM Widget (`@openbarrio/core`, `apps/api`, `apps/web`, `docs`):**
  - Implemented deterministic 5-criterion evaluator `evaluateAgencyVerificationSeal()` (`packages/core/src/types/verified-card.ts`) and documented public non-purchasable criteria in `docs/verified-agency-seal.md`.
  - Added `GET /api/v1/verified-cards/:refcat` (neutrality-preserving over `AuditService`, never altering `BarrioScore`) and `GET /api/v1/widget/verified-card.js` serving `<openbarrio-verified-card>` inside a closed Shadow DOM with `textContent`-only DOM rendering, `Referrer-Policy: no-referrer`, `credentials: 'omit'`, zero cookies, zero `localStorage`, and public read-only `GET` CORS strictly scoped to widget endpoints.
  - Added 5-language `/ficha/:refcat` view (`VerifiedAgencyCardView.tsx`) with embed snippet generator.
- **Explanation Copilot with Workers AI & Closed RAG (`@openbarrio/core`, `apps/api`, `apps/web`):**
  - Implemented `extractDossierFacts()`, `detectForbiddenCopilotIntent()`, and deterministic post-generation verifier `verifyCopilotResponse()` (`packages/core/src/copilot/rag-verifier.ts`) enforcing mandatory `[F#]` citations per sentence, numeric grounding against cited facts, localized `"No consta"` fallback, and 5-language rejection of buy/rent recommendations, price valuations, and prompt injection.
  - Added `POST /api/v1/copilot/explain` (`WorkersAiCopilotProvider` / `MockCopilotProvider`) with dual kill switch (`COPILOT_ENABLED=false` default + D1 `runtime_feature_flags` returning `503` RFC 7807), per-IP rate limiting (`5/min`, `20/day`), verified response cache by `(refcat, lang, questionHash, methodologyVersion)` for zero repeat AI compute, and an adversarial test suite.
  - Integrated 5-language `CopilotPanel.tsx` into `AuditDossier.tsx` with mandatory visible non-advice disclaimer and interactive `[F#]` source citations.
- **Migration Guide (`docs/migration/v2.md`):** Documented breaking changes, before/after examples, D1 migration `0014`, and Workers AI configuration.

### Changed
- **Monorepo Release Elevation (`v2.0.0`):** Elevated all workspace manifests, OpenAPI specification (`version: '2.0.0'`), PWA Service Worker `APP_VERSION` (`ob-shell-v2.0.0` + `/api/v1/copilot` cache bypass), i18n version labels, ETL `User-Agent` headers (`OpenBarrio-ETL/2.0.0`), Chrome Extension MV3 `manifest.json`, `BUNDLED_PORTAL_SELECTORS`, and store bundle `apps/extension/openbarrio-extension-v2.0.0.zip` (`81.22 KB`) to `2.0.0`. Full Docker verification passes with **804/804 tests** across **116 test files**.

### Security
- Enforced k-anonymity (`n >= 5`) and strict `cadastral_cache` exclusion in Municipal Observatory aggregates, closed Shadow DOM + `Referrer-Policy: no-referrer` + zero tracking on `<openbarrio-verified-card>`, and closed-RAG adversarial prompt/number/valuation verification with `COPILOT_ENABLED=false` kill switch on `POST /api/v1/copilot/explain`.

## [1.7.0] - 2026-11-30 ("Territorio profundo")

### Added
- **Official Source Verification & Research (`docs/research/v1.7.0-sources.md`)**:
  - Verified service endpoints, reuse licenses, formats, and real geographic coverage before implementation: Comunidad de Madrid (IDEM WFS `UsoDelSuelo:VPLA_V_CLASIFICACION_REF_25` / `ORDENANZA_REF_25` + Madrid Capital SIGMA ArcGIS `02_CLASIFICACION_SUELO`, `CC BY 4.0`), Euskadi (GeoEuskadi `UDALPLAN_2024_10000_ETRS89`, `CC BY 4.0`), Ministerio del Interior SEC (`09006.csv_bdsc`, `09005.csv_bdsc`, `09004.csv_bdsc`, `1509012.csv_bdsc`, Ley 37/2007), and MITECO Official Air Quality Network (`783` stations) + optional Copernicus CAMS `0.1°` regional grid.
  - Explicitly documented **discarded sources**: Open-Meteo Air Quality (`CC BY-NC 4.0` non-commercial restriction) and incompatible municipal local-police district spreadsheets (e.g., Madrid municipal administrative logs vs. Penal Code SEC offenses).
- **Autonomous DuckDB Spatial ETL & D1 Migration `0013` (`packages/etl`, `apps/api/migrations`, `.github/workflows/data-pipeline.yml`)**:
  - Added D1 migration `apps/api/migrations/0013_v170_deep_territory.sql` (`urban_planning_zones`, `municipal_security_stats`, `provincial_rural_security_stats`, `air_quality_stations`, `air_quality_cams_grid`, `layer_coverage_metadata`) plus R2 `urban_planning.pmtiles` and `air_quality_stations.geojson`.
  - Added `process_urban_planning.py`, `process_mir_security.py`, and `process_air_quality.py`, extended `export_open_data_parquet.py` with `air_quality_aqi` and `security_offenses_per_1000`, and wired `etl-deep-territory` + consolidated `deep_territory_v170` dispatch input into `.github/workflows/data-pipeline.yml`.
- **Typed 16-Layer Contracts & BarrioScore `v2.2.0` (`@openbarrio/core`, `apps/api`)**:
  - Added `MunicipalSecurityDataSchema`, `'security'` to `ALL_LAYER_KEYS` (`16` layers), measured national coverage constants (`URBAN_PLANNING_PILOT_COVERAGE_PCT = 3.02`, `SECURITY_MUNICIPAL_COVERAGE_PCT = 5.3`, `AIR_QUALITY_STATION_COVERAGE_PCT = 41.2`), and explicit optional fields on `UrbanPlanningDataSchema` (`pilotRegion`, `outOfOrdinanceStatus`, `municipalityOfficialNotice`) and `AirQualityDataSchema` (`resolution`, `stationDistanceMeters`, `informativeOnly`).
  - Elevated `METHODOLOGY_VERSION` to `'2.2.0'`: urban planning scores only inside verified pilot polygons (`outOfOrdinanceStatus` `-10` partial / `-20` full solely when declared in source), non-interpolated MITECO stations `<= 15 km` keep their `15%` environmental subweight while CAMS `10x10 km` is `informativeOnly` (`0` weight), and citizen security strictly carries `0` score weight.
  - Added `D1SecurityProvider` / `MockSecurityProvider`, updated `D1UrbanPlanningProvider` (retiring legacy Catastro heuristics outside pilot with honest `out_of_coverage`) and `D1AirQualityProvider` (`station_point <= 15 km` without interpolation or CAMS grid fallback).
- **Web Lenses, Non-Stigmatizing Cards, 5-Language i18n & Extension Pills (`apps/web`, `apps/extension`)**:
  - Added 2 map lenses (`Planeamiento`, `Salud`) in `ThematicLensSelector`, MapLibre PMTiles/station layers, out-of-pilot HUD notice (`planning-pilot-coverage-banner`), and zero map visualization for `security`.
  - Shipped `UrbanPlanningCard.tsx` (mandatory *Ayuntamiento* statutory disclaimer, conditional `outOfOrdinanceStatus`), `MunicipalSecurityCard.tsx` (strictly neutral `slate`/`sky` design with zero traffic-light classes, multi-year trend, CCAA/national comparisons, rural `provincial_rural_remainder` explanation, and granularity limitations), and `AirQualityHealthCard.tsx`, plus `/estado-fuentes`, `/metodologia`, and `CertifiedPdfReport.tsx` integration across `es`, `en`, `ca`, `gl`, `eu`.
  - Added compact `URB` and `ICA` pills to the Chrome Extension MV3 card while excluding decontextualized crime metrics.

### Changed
- **Monorepo Release Elevation**: Elevated all workspace manifests, OpenAPI metadata, UI version strings, PWA Service Worker `APP_VERSION` (`ob-shell-v1.7.0`), Chrome Extension MV3 `manifest.json`, `BUNDLED_PORTAL_SELECTORS`, and store bundle `apps/extension/openbarrio-extension-v1.7.0.zip` (`79.62 KB`) to `1.7.0`. Full Docker verification passes with **775/775 tests** across **109 test files** and **0 ESLint warnings**.

## [1.6.0] - 2026-11-29 ("Sostenibilidad y transparencia")

### Added
- **Client-Side Nota Simple PDF Analyzer (`@openbarrio/core`, `apps/web`)**:
  - Defined TypeBox contracts and deterministic pure parser/cross-check logic (`packages/core/src/types/nota-simple.ts`: `parseNotaSimpleText()`, `crossCheckNotaSimpleWithCatastro()`) returning explicit unextracted `null` fields without ever fabricating missing registry values.
  - Added lazy-loaded in-browser PDF text extractor (`apps/web/src/services/nota-simple-pdf.ts` using dynamic `import('pdfjs-dist/legacy/build/pdf.mjs')`), standalone `/analizar-nota-simple` view (`NotaSimpleAnalyzerView.tsx`), reusable `NotaSimpleCard.tsx`, and collapsible cross-check panel in `AuditDossier.tsx`.
  - Highlighted encumbrances (`mortgage`, `embargo`, `easement`, `usufruct`, `tax_affection`, `resolutory_condition`), surface discrepancies `>15%` against Catastro, scanned-PDF warnings, mandatory 5-language non-legal-advice disclaimers, and strict zero-network-transmission verification (`apps/web/tests/nota-simple.test.tsx`).
- **Lazy DuckDB-WASM & Browser-to-R2 Parquet Open Data Explorer (`@openbarrio/core`, `packages/etl`, `apps/api`, `apps/web`)**:
  - Added ZSTD Parquet exporter (`packages/etl/src/export_open_data_parquet.py`) generating `municipalities_summary.parquet`, per-province `province_<code >.parquet` partitions, and `parquet_manifest.json` with per-column `source`, `sourceDate`, `license`, and `sha256`, plus optional `export_parquet` / `sync_parquet_r2` dispatch triggers in `.github/workflows/data-pipeline.yml`.
  - Extended `apps/api/src/routes/tiles.routes.ts` with local dev `.parquet` RFC 7233 HTTP Range `206` support (`application/vnd.apache.parquet`) while preserving strict path-traversal rejection (`RFC 7807`).
  - Implemented strictly lazy single-threaded DuckDB-WASM client (`apps/web/src/services/duckdb-client.ts`, zero COOP/COEP headers required) reading directly browser-to-R2 via `VITE_DATA_URL` / `VITE_TILES_URL`, paired with 5-language `/datos-abiertos` (`OpenDataExplorerView.tsx`) supporting CSV, JSON, and direct Parquet downloads with explicit source and date provenance.
  - Measured and documented production Vite bundle weights in `docs/performance-v1.6.0.md` (`0 KB` of `pdfjs-dist` or `@duckdb/duckdb-wasm` in initial entry chunks; `duckdb-eh.wasm` externalized via `VITE_DUCKDB_BASE_URL` / jsDelivr below Cloudflare Pages' 25 MiB asset limit).
- **Dedicated `/transparencia` View, Funding & Governance (`@openbarrio/core`, `apps/web`, `.github`, `docs`)**:
  - Added `TransparencyConfigSchema` and placeholder-safe `parseTransparencyConfig()` (`packages/core/src/types/transparency.ts`) without fabricated infrastructure cost figures.
  - Shipped dedicated 5-language `/transparencia` (`PublicTransparencyView.tsx`, cleanly separated from `/fuentes-oficiales`) presenting the strict algorithmic neutrality pledge, configurable infrastructure costs, privacy/local-processing summary, methodology/open-data links, and funding channel placeholders.
  - Added `.github/FUNDING.yml` (commented GitHub Sponsors & Open Collective placeholders), `CONTRIBUTING.md`, `GOVERNANCE.md`, and generic grant documentation in `docs/funding/open-data-grant-template.md` and `docs/funding/requirements-checklist.md`.

### Changed
- **Monorepo Release Elevation**: Elevated all workspace manifests, OpenAPI metadata, UI version labels, PWA Service Worker `APP_VERSION` (`ob-shell-v1.6.0`), Chrome Extension MV3 `manifest.json`, `BUNDLED_PORTAL_SELECTORS`, and store bundle `apps/extension/openbarrio-extension-v1.6.0.zip` (`77.78 KB`) to `1.6.0`. Verification suite passes with **752/752 tests** across **106 test files** and **0 ESLint warnings** inside Docker Desktop.

## [1.5.0] - 2026-11-19 ("Decisión in situ")

### Added
- **Block 1 — Privacy-First Analytics & Offline Visit Mode PWA (`@openbarrio/core`, `apps/api`, `apps/web`, `docs`)**:
  - Defined TypeBox contracts for batched civic telemetry (`packages/core/src/types/analytics.ts`) and saved offline visit dossiers (`packages/core/src/types/visit-mode.ts`).
  - Added `POST /api/v1/telemetry` (`apps/api/src/routes/telemetry.routes.ts`) and D1 migration `apps/api/migrations/0010_telemetry_aggregates.sql` with in-memory isolate batching, strict zero-PII / zero-cadastral-ref rejection, and `0 3 1 * *` monthly cron pruning enforcing 13-month retention.
  - Added revocable GDPR opt-in consent banner and 5-language `/privacidad` view backed by `docs/privacy.md` and automated `privacy-doc-sync.test.ts`.
  - Shipped PWA `manifest.webmanifest`, app icons, and minimal versioned Service Worker `apps/web/public/sw.js` (`ob-shell-v1.5.0`) with a controlled manual update toast (zero surprise page reloads), paired with IndexedDB saved visit dossiers (`max 10` LRU) supporting zero-network offline inspection on-site with certified PDF download cleanly disabled offline.
- **Block 2 — Deterministic Visit Checklist & Decision Profiles (`@openbarrio/core`, `apps/web`, `docs`)**:
  - Implemented pure zero-LLM `generateVisitChecklist()` (`packages/core/src/checklist/generate-visit-checklist.ts`) emitting 13 deterministic on-site verification rules (including `broadband_verify_portal`) plus mandatory `unverified_<layer>` checks for every stale, unavailable, or out-of-coverage source across all 15 `ALL_LAYER_KEYS`.
  - Added 5-language Tab 5 Visit Checklist UI (`VisitChecklistPanel.tsx`) with interactive checkboxes, Markdown/TXT export, and A4 print stylesheet.
  - Introduced BarrioScore **v2.1.0** deterministic Decision Profiles (`family`, `investor`, `senior`, `renter`) in `packages/core/src/scoring/profiles.ts` with clamped `[0.6–1.5]` multipliers, weight renormalization, URL `?profile=` synchronization, active profile chip, dossier section reordering, and public methodology docs `docs/methodology/profiles.md` and `docs/methodology/visit-checklist.md` rendered in `/metodologia`.
- **Block 3 — GTFS/NAP Transit Isochrones & SETELECO/CNMC Broadband Coverage (`packages/etl`, `@openbarrio/core`, `apps/api`, `apps/web`, `docs`)**:
  - Documented NAP API access and per-feed licensing in `docs/research/gtfs-nap-licensing.md` and implemented DuckDB Spatial GTFS ingestion (`packages/etl/src/process_gtfs_transit.py`) with D1 migration `apps/api/migrations/0011_transit_stops.sql` and CI-only `NAP_API_KEY` support.
  - Added `transit` contracts/parser (`packages/core/src/types/transit.ts`), `D1TransitProvider` / `MockTransitProvider`, and an accessible Walk vs. GTFS Transit tab in `PedestrianIsochronesCard.tsx` (following WAI-ARIA `tablist` pattern) declaring parametric walk legs (`4.5 km/h`, `1.25x` tortuosity), operator headways, hub travel times, and real `coveragePct` (`out_of_coverage` when partial or absent, zero BarrioScore weight).
  - Documented SETELECO/CNMC datasets and granularity limits in `docs/research/broadband-coverage.md`, implemented `packages/etl/src/process_broadband_coverage.py` and D1 migration `apps/api/migrations/0012_broadband_coverage.sql`, and added `BroadbandCoverage` contracts (`packages/core/src/types/broadband.ts`) plus `D1BroadbandProvider` / `MockBroadbandProvider`.
  - Introduced a broadband-only 6-year staleness window (`BROADBAND_STALE_MAX_DAYS = 2190`) so discontinued historical SETELECO ESP datasets (2013–2020) surface transparently as `stale` while all other 14 layers strictly retain `STALE_MAX_DAYS = 365`.
  - Added `BroadbandConnectivityCard.tsx` with explicit granularity badges and disclaimers, deterministic `broadband_verify_portal` checklist rule, and `/estado-fuentes` source transparency notes across all 5 languages (`es`, `en`, `ca`, `gl`, `eu`).

### Changed
- **Monorepo Release Elevation**: Elevated all workspace manifests, OpenAPI metadata, UI version labels, PWA Service Worker `APP_VERSION`, Chrome Extension MV3 `manifest.json`, `BUNDLED_PORTAL_SELECTORS`, and store bundle `apps/extension/openbarrio-extension-v1.5.0.zip` (`76.50 KB`) to `1.5.0`. Verification suite passes with **733/733 tests** across **99 test files** and **0 ESLint warnings** inside Docker Desktop.

### Fixed
- Fixed clock determinism in `resolveWithStaleWhileRevalidate()` (`apps/api/src/resilience/stale-while-revalidate.ts`) to use `snapshot.ageDays` from `SourceSnapshotStore`'s injected clock when `options.now` is omitted rather than wall-clock `new Date()`.
- Fixed `<LayerStatusBadge>` prop wiring in `VisitChecklistPanel.tsx` (`info={layerInfo ?? ...}` instead of invalid `status`/`staleDays` props) and aligned strict TypeScript test fixtures across `apps/web/tests/`.
- Fixed Service Worker static cache response-type check (`apps/web/public/sw.js`) and redundant consent store initializer (`apps/web/src/store/`).

### Security
- Enforced strict zero-PII and zero-cadastral-reference validation in `POST /api/v1/telemetry`, revocable GDPR opt-in storage, and zero third-party cookies across telemetry and offline PWA visit storage.

## [1.4.0] - 2026-11-19 ("Confianza")

### Added
- **Typed Uncertainty Contract & BarrioScore v2.0.0 (`@openbarrio/core`)**:
  - Added typed `LayerResult<T>`, `LayerStatus` (`ok`, `stale`, `unavailable`, `out_of_coverage`), `LayerStatusInfo`, and `STALE_FRESH_DAYS` (`30`), `STALE_AMBER_DAYS` (`90`), `STALE_MAX_DAYS` (`365`) in `packages/core/src/types/data-status.ts`.
  - Added `UNCERTAIN` (neutral gray) global and per-pillar traffic-light state, `AuditCoverage` tracking (`pillarsWithData`, `pillarsTotal = 5`, `missingCriticalLayers`), and `scoreConfidence` in `packages/core/src/scoring/traffic-light.ts`.
  - Extracted declarative typology weights (`SCORING_WEIGHTS_BY_TYPOLOGY`), modifier table (`SCORING_MODIFIERS`), and `METHODOLOGY_VERSION = '2.0.0'` in `packages/core/src/scoring/weights.ts` with automated documentation synchronization test `methodology-doc-sync.test.ts`.
- **Ministerial Resilience & Stale-While-Revalidate (`apps/api`)**:
  - Implemented `withResilience()` and per-isolate `CircuitBreakerRegistry` in `apps/api/src/resilience/` (8s timeout, 2 exponential-backoff jitter retries on 5xx/timeout/network errors, circuit open on 5 failures/60s, half-open recovery at 60s).
  - Added Cloudflare D1 migration `apps/api/migrations/0009_source_snapshots.sql` and `SourceSnapshotStore` with zero-write reads, SHA-256 content-hash deduplication, 24h verified-timestamp write throttling, background `ctx.waitUntil` revalidation, and scheduled cron pruning in `apps/api/src/worker.ts`.
  - Exposed read-only `GET /api/v1/status/sources` endpoint bypassing edge caching, returning per-provider operational state, isolate circuit state, recent failures, last verified date, and dataset `sourceDate`.
  - Added zero-network ministerial outage, timeout, malformed HTML/XML/JSON, out-of-coverage, and snapshot aging drill suite in `apps/api/tests/resilience/outage-drills.test.ts`.
- **Uncertainty UI, Public Status & Methodology Views (`apps/web`, `apps/extension`)**:
  - Exported all 5 languages (`es`, `en`, `ca`, `gl`, `eu`) in `apps/web/src/i18n/index.ts` and enforced 5-language key parity across all new namespaces (`uncertainty`, `sourcesStatus`, `methodology`, `listingUrl`).
  - Added `LayerStatusBadge` and `DataUnavailableState`, propagated `UNCERTAIN` (gray state), stale `"Verified on <date>"` notices, and unevaluated critical-risk warnings across `ScoreGauge`, `ExecutiveSummaryCard`, `PillarCard`, `AuditDossier`, `CadastralBottomSheet`, `CertifiedPdfReport`, `PropertyDuelModal`, `DuelPillarComparison`, and the Chrome Extension Shadow DOM widget (`apps/extension/src/shared/i18n.ts`).
  - Published interactive 5-language views `/estado-fuentes` (`SourcesStatusView.tsx`) and `/metodologia` (`MethodologyView.tsx`) linked directly from `AuditDossier`, `CertifiedPdfReport`, `Header`, `Footer`, and dynamic `sitemap.xml`.
- **Zero-Fetch Listing URL Channel & Validated Remote Extension Selectors (`@openbarrio/core`, `apps/api`, `apps/web`, `apps/extension`)**:
  - Added `POST /api/v1/listing/resolve` (`apps/api/src/routes/listing.routes.ts`) enforcing strict HTTPS, 5-portal host allowlist (`PORTAL_HOST_ALLOWLIST`), anti-SSRF hostname guards, query/fragment stripping, optional in-memory snippet extraction (`<= 200 KB`), zero storage/zero outbound fetch, RFC 7807 errors, and dedicated `10/min` & `100/day` per-IP isolate rate limiting.
  - Added accessible paste-listing-URL flow with editable confirmation and manual fallback in `HeroSection` / `ListingUrlResolver.tsx`.
  - Exposed `GET /api/v1/extension/selectors` and added client-side `loadRemoteSelectors()` (`apps/extension/src/shared/selectors.ts`) validating JSON-only CSS selectors (`<= 32 KB`, TypeBox schema, safe CSS characters, non-downgrading semver, 24h local cache) with deterministic fallback to `BUNDLED_PORTAL_SELECTORS` and zero new manifest permissions.
- **Public Documentation**:
  - Published `docs/methodology/barrioscore.md` and `docs/LISTING_URL_CHANNEL.md`; updated `docs/DEPLOYMENT_GUIDE.md` Section 9.

### Changed
- **BarrioScore Calculation Impact (v2.0.0 vs v1.3.2)**: Properties with unavailable, timed-out, or out-of-coverage official layers (`SICA`, `SNCZI`, `INE ADRH`, `CEE`, `ITE`) no longer receive silent favorable baseline scores (`52 dB QUIET`, `NONE` flood risk, or neutral/synthetic neighborhood fallbacks). Missing pillars receive zero weight with proportional renormalization across verified pillars, `<3/5` pillar coverage forces `UNCERTAIN` gray state, and missing critical `SICA`/`SNCZI` layers cap the global traffic light below `GREEN`.
- **Refactored Scoring API**: `calculateBarrioScore()` now accepts a clean object parameter (`BarrioScoreInput`) with legacy positional overload retained for compatibility.
- **Monorepo Release Elevation**: Elevated all workspace manifests, OpenAPI metadata, UI version labels, Chrome Extension MV3 `manifest.json`, and store bundle `apps/extension/openbarrio-extension-v1.4.0.zip` (`74.15 KB`) to `1.4.0`. Verification suite passes with **652/652 tests** across **84 test files** and **0 ESLint warnings** inside Docker Desktop.

### Fixed
- Eliminated delete-on-read cache invalidation in `CadastralCache.get()` so expired cadastral snapshots remain available for `stale` fallback up to `365` days.
- Hardened `SNCZIProvider` (`apps/api/src/providers/snczi.provider.ts`) to classify non-empty WMS features lacking recognized flood hazard attributes as `invalid_payload` rather than defaulting to `NONE`.
- Removed hash-synthesized facility/income fallbacks in `AuditService`, `DuelPillarComparison`, `PropertyDuelModal`, and extension UI templates when upstream layers fail.

### Security
- Prevented SSRF, open-redirect crawling, query-token logging, and oversized pastes on `POST /api/v1/listing/resolve` by eliminating outbound server `fetch` completely and enforcing exact allowlist host matching, strict `application/json`, and `200 KB` byte bounds.
- Enforced JSON-only, size-bounded (`<= 32 KB`), non-downgrading semver validation and CSS injection filtering on remote extension selectors, preserving Manifest V3 permissions (`activeTab`, `storage` only).

## [1.3.2] - 2026-11-13

### FinOps & DevOps Architecture Hardening
- **Decoupled PMTiles Vector Tile Streaming (`apps/web`)**:
  - Implemented configurable `VITE_TILES_URL` in `useMapLibre.ts` with automatic fallback to `${VITE_API_URL}/api/v1/tiles`.
  - Enables direct browser-to-R2/CDN streaming in production without proxying through Cloudflare Workers, eliminating Worker request consumption for map navigation and safeguarding the 100,000 req/day free tier quota.
- **Zero-Write D1 Caching & Write Amplification Elimination (`apps/api`)**:
  - Eliminated hot-path telemetry `UPDATE` statements during cache hits in `CadastralCache`, reducing Cloudflare D1 write transactions by >95% and reserving the 100,000 writes/day quota strictly for new data ingestion.
  - Implemented batch maintenance method `pruneExpired(limit)` for periodic, non-blocking cleanup of stale cache records without user-facing latency.
  - Added native Cloudflare Worker Cron Trigger in `wrangler.jsonc` (`0 3 1 * *`) and `worker.ts` with `ctx.waitUntil(cache.pruneExpired(5000))` for 100% automated, zero-cost monthly D1 maintenance.
  - Added comprehensive FinOps verification test suite in `apps/api/tests/providers/cadastral-cache.test.ts` and `apps/api/tests/worker.test.ts` verifying zero write statements on cache hits and successful scheduled cron execution.
- **Deployment & Architecture Documentation (`docs`)**:
  - Updated `docs/DEPLOYMENT_GUIDE.md` with Section 8 detailing zero-cost edge operations, R2 custom domain setup, and D1 quota hardening guidelines.

## [1.3.1] - 2026-11-13

### Security & Hardening
- **CodeQL SAST Remediation & Code Quality Cleansing**:
  - Eliminated unused `sys` and `math` imports across Python ETL scripts (`packages/etl/src/process_municipal_ite.py`, `packages/etl/src/process_ign_seismic.py`, `packages/etl/src/process_ine_vut.py`), resolving CodeQL alerts #100, #99, and #96 (`py/unused-import`).
  - Strengthened URL sanitization in extension test suite (`apps/extension/tests/base.adapter.test.ts`) by enforcing strict WHATWG `URL` host validation (`hostname === 'test-portal.com' || hostname.endsWith('.test-portal.com')`), resolving CodeQL alert #98 (`js/incomplete-url-substring-sanitization`).
  - Eliminated dead store / useless variable assignment in `calculateLegalRentCap` (`packages/core/src/types/seo-tools.ts`), resolving CodeQL alert #97 (`js/useless-assignment-to-local`).
- **Zero-Overrides Architecture & Complete Ecosystem Modernization**:
  - Eradicated artificial `pnpm.overrides` entirely from root `package.json`, ensuring standard, reproducible, and conflict-free dependency resolution.
  - Upgraded all production and development dependencies across all monorepo workspaces to their latest releases available on npm:
    - **Core & Toolchain**: TypeScript `7.0.2`, ESLint `10.14.0`, `@eslint/js` `10.0.1`, `globals` `17.14.0`, `typescript-eslint` `8.72.2`, Vitest `5.1.0`.
    - **Backend API**: Hono `4.13.18`, `@hono/node-server` `2.1.8`, `@hono/swagger-ui` `0.6.2`, `@sinclair/typebox` `0.34.52`, `@types/node` `26.6.6`, `tsx` `4.23.15`, Wrangler `4.162.0`.
    - **Web Frontend**: React `19.3.1`, React DOM `19.3.1`, `@types/react` `19.3.0`, `@types/react-dom` `19.3.0`, Vite `8.3.8`, `@vitejs/plugin-react` `6.3.0`, Tailwind CSS `4.3.5` (migrated to `@tailwindcss/vite` native Vite engine), MapLibre GL `6.18.0`, Zustand `5.1.0`, Lucide React `1.72.0`, `@testing-library/react` `16.3.3`.
    - **Chrome Extension**: `@types/chrome` `0.3.7`, `@types/jsdom` `30.0.0`, JSDOM `31.0.1`.
- **Store-Ready Packaging & Quality Verification**:
  - Regenerated verified Chrome Web Store bundle `apps/extension/openbarrio-extension-v1.3.1.zip` (42.96 KB, Manifest V3).
  - Maintained 100% test pass rate (538/538 passing across all workspaces) and zero ESLint warnings inside Docker Desktop.

## [1.3.0] - 2026-11-13

### Added
- **Building Technical Inspection (ITE/IEE) Official Registry Ingestion & Preventive Statutory Alert (`@openbarrio/core`, `packages/etl`, `apps/api`, `apps/web`)**:
  - Autonomous ETL ingestion and normalization pipeline in `packages/etl/src/process_municipal_ite.py` for open municipal ITE/IEE censuses (Madrid, Barcelona, Euskadi, and Valencia).
  - Core domain models and runtime schemas (`BuildingInspectionSchema`, `evaluateBuildingInspectionAlert()`, `resolveMunicipalRegistry()`) in `@openbarrio/core`.
  - Statutory preventive alert mechanism: buildings $\ge 50$ years without registered inspection in municipalities without digitalized registries receive an official preventive advisory under RD-L 7/2015 art. 29 (*Ley de Suelo y Rehabilitación Urbana*).
  - SQLite & Cloudflare D1 migration `0008_building_inspection_and_seismic.sql` indexing building inspection records by `cadastral_reference`, `municipality_code`, and `inspection_date`.
  - BarrioScore integration: unfavorable ITE penalizes `buildingHealthScore` by -20 points, favorable inspection rewards +5 bonus points, and overdue/statutory alert triggers a critical dossier warning.
  - Dedicated dossier card `BuildingInspectionCard.tsx` with inspection status pills (FAVORABLE, DESFAVORABLE, SUBSANADO, EXENTO, NO_CONSTA), defects breakdown, next statutory inspection interval, and official municipal registry links.
- **15-Minute City Pedestrian Isochrones & WalkScore Catchment Engine (`@openbarrio/core`, `apps/web`)**:
  - Client-side parametric isochrone generator (`calculatePedestrianIsochrones`, `generateParametricIsochrones`) computing 5-minute (375m), 10-minute (750m), and 15-minute (1125m) pedestrian catchment polygons based on a standard 4.5 km/h walking speed with a 1.25x urban tortuosity factor.
  - Density and diversity metric calculation across 8 core urban amenity categories (supermarkets, pharmacies, schools, healthcare centers, transit hubs, parks, libraries, sports facilities).
  - Dedicated interactive card `PedestrianIsochronesCard.tsx` rendering isochrone rings, accessibility breakdown, and WalkScore rating (0-100).
  - MapLibre GL integration in the "Vida Urbana" lens displaying concentric pedestrian buffers centered on the audited parcel.
- **IGN NCSE-02 Seismic Hazard & Structural Pre-Normative Vulnerability (`@openbarrio/core`, `packages/etl`, `apps/api`, `apps/web`)**:
  - Official seismic hazard database ingestion from IGN NCSE-02 normative catalog (`packages/etl/src/process_ign_seismic.py`) covering all ~8,131 Spanish municipalities.
  - Evaluation of basic seismic acceleration ($a_b$) and risk tiers (VERY_LOW $a_b < 0.04g$, LOW $0.04g \le a_b < 0.08g$, MODERATE $0.08g \le a_b < 0.12g$, HIGH $a_b \ge 0.12g$, VERY_HIGH $a_b \ge 0.16g$).
  - Structural vulnerability cross-correlation (`evaluateSeismicVulnerability`): buildings constructed prior to modern seismic codes (NCSE-94 / NCSE-02) located in zones with $a_b \ge 0.08g$ receive a -8 point penalty in `buildingHealthScore` and an engineering advisory.
  - High seismic acceleration ($a_b \ge 0.12g$) penalizes `environmentalScore` by up to -8 points.
  - Dedicated dossier card `SeismicSafetyCard.tsx` with acceleration gauge, seismic risk level, building structural code classification, and safety recommendations.
- **Extension & Multilingual Parity (`apps/extension`, `apps/web`)**:
  - Injected ITE/IEE status badge into the Chrome Extension companion widget template.
  - Full 5-language translation parity (`es`, `en`, `ca`, `gl`, `eu`) across all new domain terms (`ite`, `seismic`, `walkscore`).
- **Packaging & Monorepo Version Elevation to v1.3.0**:
  - Bumped version to `1.3.0` monorepo-wide across `package.json`, `packages/core`, `packages/etl`, `apps/api`, `apps/web`, and `apps/extension`.
  - Generated store-ready Chrome Manifest V3 package: `apps/extension/openbarrio-extension-v1.3.0.zip` (42.96 KB).
  - Total test suite expanded to 538 passing tests (100% success rate) with zero ESLint warnings inside Docker Desktop.

## [1.2.0] - 2026-11-13

### Added
- **Multi-Portal Real Estate Expansion & Adapter Architecture (`apps/extension`)**:
  - Abstract base class `BasePortalAdapter` (`apps/extension/src/content/extractors/base.ts`) establishing standard lifecycle methods (`canExtract`, `extract`, `getMountTarget`, `validate`) and centralized Shadow DOM injection.
  - Native support for 5 major Spanish real estate portals: **Idealista**, **Fotocasa**, **Habitaclia** (`*://*.habitaclia.com/*`), **Pisos.com** (`*://*.pisos.com/*`), and **YaEncontre** (`*://*.yaencontre.com/*`).
  - Unified parsing engine handling dirty price strings, gross/usable square meters (`m²`), construction years, and multi-tier coordinate resolution (Schema.org JSON-LD, microdata, OpenGraph, `geo.position`, `ICBM`, data attributes, and embedded JavaScript variables).
  - Updated Chrome Manifest V3 with expanded host permissions and content script URL matches.
- **Substandard Housing & Commercial Conversion Antifraud Heuristic (`@openbarrio/core`, `apps/web`, `apps/extension`)**:
  - Algorithmic detector `detectSubstandardHousingAlert` identifying illegal commercial-to-residential conversions (*locales comerciales vendidos como vivienda* sin cambio de uso ni cédula de habitabilidad).
  - Evaluates primary Cadastral usage (`COMERCIAL`, `ALMACÉN`, `INDUSTRIAL`, `OFICINAS`) combined with elevation at ground level or below (`PB`, `00`, `BAJO`, `SS`, `S1`, `S2`, `SEMISOTANO`, `SOTANO`) or missing horizontal division.
  - Implemented 25-point penalty in `computeBarrioScore` applied to `buildingHealthScore` and `urbanPlanningScore`, injecting high-priority alerts regarding municipal urbanistic sanctions (up to €600,000), impossibility of municipal padrón registration, and mortgage restrictions.
  - High-impact warning banner rendered in Chrome Extension companion widget and Web `AuditDossier` executive summary.
- **Property Duel 2.0: Multi-Property Comparison Matrix (`apps/web`)**:
  - Expanded comparative architecture from 1 vs 1 duel to an interactive comparison matrix supporting up to 4 assets (A: Cyan, B: Amber, C: Purple, D: Emerald).
  - Dynamic slot management allowing adding (`+ Añadir Inmueble`) and removing candidates with responsive Bento cards and side-by-side differential table.
  - Multi-property 4-polygon SVG radar chart with neon glow shaders.
  - Full bidirectional URL state synchronization via `?compare=ref1,ref2,ref3,ref4` (with backwards compatibility for `?refcat=...&vs=...`) enabling shareable, bookmarkable audit matrices.
  - Dedicated "Riesgo Infravivienda & Cédula de Habitabilidad" comparison row evaluating habitability status across all candidates.
- **Automated Synthetic Monitoring & Portal DOM Regression Testing (`CI/CD`)**:
  - Created canonical DOM snapshot fixtures (`apps/extension/tests/fixtures/`) for Idealista, Fotocasa, Habitaclia, Pisos.com, and YaEncontre with full JSON-LD and meta tag telemetry.
  - Dedicated synthetic test suite (`apps/extension/tests/synthetic-monitoring.test.ts`) validating 100% extraction accuracy and reporting DOM selector anomalies with diagnostic messages.
  - Scheduled GitHub Actions workflow (`.github/workflows/synthetic-monitoring.yml`) executing weekly synthetic checks, publishing health summaries to `$GITHUB_STEP_SUMMARY`, and archiving logs with 30-day retention.
- **Packaging & Version Elevation to v1.2.0**:
  - Upgraded monorepo version to `1.2.0` across `package.json`, `packages/core`, `packages/etl`, `apps/api`, `apps/web`, and `apps/extension`.
  - Built production store-ready Chrome Manifest V3 package: `apps/extension/openbarrio-extension-v1.2.0.zip` (41.61 KB).
  - Total test suite expanded to 512 passing tests (100% success rate) with zero ESLint warnings inside Docker Desktop.

## [1.1.0] - 2026-11-13

### Added
- **Complete Monorepo Multilingual i18n & Zero Hardcoded Copy (`apps/web`)**:
  - Full support for 5 official languages: Spanish (`es`), English (`en`), Catalan (`ca`), Galician (`gl`), and Basque (`eu`).
  - Strict TypeScript schema enforcement (`TranslationSchema`) across all 5 dictionaries, eliminating string divergence and untranslated keys.
  - Complete i18n wiring across all application components: Landing Page, Unified Search bar, Audit Modal, Cartographic Legends HUD, Solar Simulation HUD, Mobile Bottom Navigation, Cadastral Bottom Sheet, Bento Pillar Cards, and civic micro-tools (`/comprobar-metros-catastro`, `/calculadora-alquiler-legal`, `/simulador-itp-ibi`).
  - Enhanced double-brace parameter interpolation (`{{param}}`) with fallback resolution in `LanguageContext.tsx`.
- **Multilingual Programmatic SEO & Routing Engine (`apps/web`)**:
  - Dynamic `<SeoHead>` component emitting automated `<link rel="canonical">` and `<link rel="alternate" hreflang="...">` tags for all 5 languages plus `x-default`.
  - Localized URL aliases and slug resolution (`/mapa` & `/map`, `/fuentes-oficiales` & `/sources`, `/municipios` & `/territories`, `/comprobar-metros-catastro` & `/verify-square-meters`).
  - Scroll restoration and URL state synchronization preserving active language across path transitions.
- **Architectural Agent Directives for i18n and SEO (`.agent/rules` & `AGENTS.md`)**:
  - Created `.agent/rules/i18n-and-seo.md` establishing strict guidelines for zero hardcoded copy, 5-language parity, typed schemas, and programmatic SEO tags.
  - Integrated rule into universal `AGENTS.md` (Sections 3.3 and 5) and `.agent/rules/frontend-react.md` to guarantee persistent agent compliance in all future development turns.
- **High-Intent Civic Micro-Tools (`apps/web` & `packages/core`)**:
  - `/comprobar-metros-catastro`: Real-time surface divergence calculator comparing real estate listing advertised m² against official Sede del Catastro OVC records. Detects legal discrepancy thresholds (>15% per Spanish Supreme Court case law), overpayment estimates, and official cadastral rectification links.
  - `/calculadora-alquiler-legal`: Statutory rental price cap calculator compliant with Spanish Housing Law 12/2023 (*Ley por el Derecho a la Vivienda*) and MIVAU SERPAVI index. Evaluates Stressed Housing Zones (*Zonas Tensionadas*), Large Landlord (*Gran Tenedor*) restrictions, previous contract caps, and CEE energy improvement uplifts.
  - `/simulador-itp-ibi`: Comprehensive regional property transfer tax (*ITP*) simulator across all 17 Autonomous Communities and 2 Autonomous Cities (4% to 10%), including concession brackets (youth <35, large families, VPO), statutory notary and land registry fees (RD 1426/1989 and RD 1427/1989), and annual municipal property tax (*IBI*) estimates.
  - Added responsive zero-distraction embed mode (`?embed=true`) allowing civic media, blogs, and public administration portals to embed any micro-tool as an interactive iframe widget.
- **Programmatic Municipal & District SEO Engine (`apps/api` & `apps/web`)**:
  - `/municipio/:slug`: Dynamic high-density civic intelligence landing pages covering ~8,000 Spanish municipalities (e.g. `/municipio/madrid`, `/municipio/barcelona`, `/municipio/valencia`, `/municipio/bilbao`).
  - Aggregates official INE ADRH net household income (€/year) and national percentiles, statutory MIVAU SERPAVI rental stress classification, CTE DB-HS 6 municipal radon exposure zones, and municipal BarrioScore estimates.
  - `/municipios`: Searchable and filterable national directory indexing Spanish municipalities by province and INE code.
  - Enriched with full Schema.org structured data (`AdministrativeArea`, `BreadcrumbList`, `Dataset`, `SoftwareApplication`, `FinancialProduct`) and strict canonical URLs.
- **Dynamic Edge OpenGraph Social Card Generator (`apps/api`)**:
  - Endpoints `GET /api/v1/og/municipio/:slug` and `GET /api/v1/og/tool/:tool` generating dynamic, semantic 1200x630 SVG social preview cards in Obsidian `#0B1326` dark theme with high-contrast metric chips and official administration seals.
  - Ultra-lightweight and native to Cloudflare Workers Edge with aggressive caching headers (`Cache-Control: public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400`).
- **Contextual Web-to-Extension Conversion Engine (`apps/web`)**:
  - Built `ChromeExtensionBanner.tsx` featuring both non-intrusive in-content contextual callouts and a floating sticky notification bar with automatic Chromium browser detection and persistent local dismissal.
- **Automated XML Sitemaps (`apps/api` & `apps/web`)**:
  - Served canonical dynamic XML sitemap via `GET /api/v1/sitemap/sitemap.xml` and pre-built `apps/web/public/sitemap.xml` referencing core routes, micro-tools, and municipal directories.

### Changed
- **Version Elevation to v1.1.0**:
  - Bumped monorepo package versions across `@openbarrio/core`, `@openbarrio/api`, `@openbarrio/web`, `@openbarrio/extension`, `@openbarrio/etl`, root `package.json`, and `manifest.json`.
  - Packaged store-ready Chrome Manifest V3 release: `apps/extension/openbarrio-extension-v1.1.0.zip` (38.88 KB).

## [1.0.0] - 2026-11-12

### Added
- **MapLibre Thematic Lenses Selector (`apps/web`)**:
  - Introduced a floating segmented tabs pill centered over MapLibre GL offering 4 specialized civic lenses: "Vida Urbana" (15-min walking isochrones, INE income, and cadastre), "Silencio" (MITECO SICA strategic acoustic noise), "Riesgos Naturales" (SNCZI flood return periods T=10..500 and preferential flow), and "Luz 3D" (3D extrusion with real-time solar simulation HUD).
  - Implemented automatic adaptive lens selection triggering "Riesgos Naturales" for rustic parcels and vacant plots, and "Vida Urbana" for residential and commercial units.
- **Direct Pillar Architecture & Critical Hazard Banners (`apps/web`)**:
  - Refined `AuditDossier.tsx` to provide zero-friction direct access to the Hero Bento Score Gauge, land classification regime, and 5-axis SVG Radar chart.
  - Retained high-priority Critical Alert Banner triggered exclusively by authentic hazards (SNCZI flood return periods T=10..500, cadastral surface discrepancy >15%, or expired CEE under RD 390/2021).
- **Unified GIS Navigation Gizmo (`apps/web`)**:
  - Unified MapLibre desktop viewport controls into a single cohesive card (`MapControls.tsx`): compass gizmo, orientation telemetry, zoom pair (+/-), true North alignment, GPS locate me, and national Spain overview.
  - Delegated 3D extrusion and solar simulation exclusively to the "Luz 3D" thematic lens, eliminating cognitive duplicate toggles.
  - Set layer switcher to start cleanly collapsed as `[ Capas (3) ▾ ]`.
- **Dedicated Data Transparency View (`apps/web`)**:
  - Created standalone `/fuentes-oficiales` route (`TransparencyView.tsx`) with multilingual routing aliases (`/sources`, `/fonts-oficials`, `/transparencia`) and direct links to official data licenses (Catastro, INE, MITECO, MIVAU).
- **Canonical Routing & SEO Permalinks (`apps/web`)**:
  - Preserved `/informe/:refcat` as the canonical persistent permalink for audited properties in `useUrlSync.ts` and `workspace.store.ts`, ensuring optimal search engine indexing (SEO) and clean URL sharing.

### Changed
- **Landing View Detoxification & 5-Block Restructuring (`apps/web`)**:
  - Re-architected `LandingView.tsx` into 5 clean, high-impact blocks:
    1. Hero with Sovereign Unified Search & Iconic Presets (Chamberí, Eixample, Ruzafa).
    2. Civic Pain Points Section with Before/After micro-cards & Four Public Data Pillars.
    3. Browser Extension Showcase & Web-to-Extension Store CTA.
    4. Radical Civic Commitment & Principles (0% ads, no tracking, open data).
    5. Interactive GIS Workspace Launcher.
- **Unified Sovereign Cadastral Search (`apps/web`)**:
  - Eliminated manual mode tabs in `HeroSection.tsx`, delivering a single input with auto-detection of 14/20-character cadastral references and postal addresses.
- **Monorepo Version Elevation to v1.0.0**:
  - Elevated all workspace package versions to `1.0.0` (`@openbarrio/api`, `@openbarrio/web`, `@openbarrio/extension`, `@openbarrio/core`, `@openbarrio/etl`, root `package.json`, and `manifest.json`).

### Removed
- **Manual Input Mode Tabs**: Removed manual address/refcat tab switching buttons in `HeroSection.tsx` in favor of zero-friction auto-detection.
- **In-Page Transparency Redundancy**: Relocated `DataTransparencyMatrix` from the landing page flow into its dedicated `/fuentes-oficiales` view.

### Fixed
- **Dossier Crash on Missing Optional Census Section Code (`apps/web`)**: Added fallback handling for `neighborhood.censusSectionCode || neighborhood.censusTractId` preventing `.slice()` errors during offline or partial mock evaluations.
- **Acoustic Metric Property Mapping (`apps/web`)**: Resolved property discrepancy between legacy `noiseLden` and `noise.dayEveningNightDecibels` in `AuditDossier.tsx`.
- **Strict Linting Hygiene (`apps/web`)**: Removed unused imports across landing, transparency, and test modules ensuring zero warnings with `eslint . --max-warnings=0`.

## [0.12.4] - 2026-11-12

### Security & Hardening (Pentesting Audit Hotfix)
- **Arbitrary Local File Read / Path Traversal Mitigation (CWE-22 / OWASP API8:2023 - `apps/api`)**:
  - Implemented immutable `ALLOWED_TILE_FILES` whitelist in `apps/api/src/routes/tiles.routes.ts` restricting tile downloads to legitimate vector assets (`census_tracts.pmtiles`, `floods.pmtiles`, `noise.pmtiles`, `census_tracts_simplified.geojson`, `census_tracts.geojson`).
  - Added strict path validation using `path.basename` preventing directory traversal sequences (`../../`) in local filesystem fallback handlers.
  - Returned standardized RFC 7807 Problem Details (`400 Bad Request`) for any unauthorized or malformed resource request.
- **Client Cache Bypass Elimination & DoS Mitigation (CWE-400 / OWASP API4:2023 - `apps/api`)**:
  - Disabled unauthorized client-driven cache bypass (`Cache-Control: no-cache`) in `apps/api/src/middleware/cache.middleware.ts` by default, protecting upstream Spanish public services (Catastro, MITECO, INE) from request flooding.
  - Added configurable `allowClientBypass` option strictly scoped for internal automated testing.
- **DOM Cross-Site Scripting (XSS) Sanitization (CWE-79 / OWASP A03:2021 - `apps/extension`)**:
  - Implemented universal `escapeHtml` utility encoding HTML entities (`&`, `<`, `>`, `"`, `'`) and `sanitizeUrl` validating protocol schemes in `apps/extension/src/shared/utils.ts`.
  - Escaped all dynamically extracted facility names, addresses, municipal strings, and error messages before injecting into Shadow DOM in `apps/extension/src/content/ui/templates.ts`.
- **Extension Message Passing Origin Verification (CWE-284 / OWASP A01:2021 - `apps/extension`)**:
  - Validated `sender.tab` in `apps/extension/src/background.ts` to strictly prohibit webpage content scripts from altering the extension's target API configuration (`SET_CONFIG`).
- **CI/CD Supply Chain Hardening (CWE-829 / OWASP A08:2021 - `.github/workflows`)**:
  - Enforced strict `--frozen-lockfile` in `.github/workflows/deploy.yml` preventing dependency drift during Cloudflare production releases.
  - Masked Cloudflare token ID logging and added fallback warnings in `.github/workflows/data-pipeline.yml`.
- **Tooling Harmonization**:
  - Aligned `wrangler` in `apps/api/package.json` to monorepo root version `^3.114.17`.

## [0.12.3] - 2026-11-12

### Fixed
- **VUT Tourist Housing Statistical Fallback Telemetry (`@openbarrio/core`, `apps/api`, `apps/web`)**:
  - Added explicit `isEstimated: boolean` schema property to `VutEvaluationDTO` in `@openbarrio/core` to clearly differentiate official INE observations from statistical fallback estimations.
  - Calibrated `evaluateVutSaturation()` to dynamically adjust the data source label between `"INE - Medición del número de viviendas de uso turístico en España (Oficial)"` and `"Estimación Heurística Territorial (Sección sin datos INE)"`.
  - Updated `VutProvider` in `apps/api` to return `isEstimated: false` when queried from official `census_tract_vut` database records and `isEstimated: true` when executing `resolveDeterministicFallback()` on uncatalogued census tracts or offline stores.
  - Enhanced `VutSaturationCard` in `apps/web` with dual-badge status telemetry (`INE Oficial` with green shield vs. `Estimación Territorial` with amber alert icon) and added an amber contextual warning banner when displaying estimated tourist saturation metrics, preventing uncatalogued census sections from being falsely attributed as official INE observations.

## [0.12.2] - 2026-11-03

### Fixed
- **Cloudflare Edge Provider Database Injection (`apps/api`)**:
  - Resolved an issue where `c.env.DB` was only bound to `ine` and `connectivity` providers at request time in Cloudflare Workers, leaving all other database-backed providers (`cee`, `longitudinalMarket`, `radon`, `vut`, `serpavi`, `sica`, `snczi`, `catastro`) with `undefined` database instances.
  - Implemented `setDatabase(db: D1Database)` on all D1-backed provider classes and connected the global `injectDatabase()` middleware in `apps/api/src/app.ts`.
  - Guarantees official registered Energy Performance Certificates (CEE) are retrieved with `isEstimated: false` directly from Cloudflare D1 at the edge.
- **Automated D1 Migrations in Deployment Pipelines (`.github/workflows`)**:
  - Replaced manual sequential execution of individual SQL migrations in `deploy.yml` and `data-pipeline.yml` with `wrangler d1 migrations apply openbarrio-d1 --remote` to guarantee all 7 database migrations are applied cleanly during deployment.

### Added
- **S3 Multipart Upload for Large PMTiles to Cloudflare R2 (`.github/workflows/data-pipeline.yml`)**:
  - Bypassed Wrangler CLI's 300 MiB upload threshold by deriving native AWS S3 HMAC credentials directly from `CLOUDFLARE_API_TOKEN` (`id` from verify endpoint and SHA-256 hash).
  - Integrated AWS CLI S3 multipart upload with automatic credential derivation in the data pipeline, allowing full-fidelity transfer of large geospatial datasets (such as MITECO `floods.pmtiles`, 486.5 MiB) without downsampling or precision loss.

## [0.12.1] - 2026-11-03

### Fixed
- **Cadastral Routing & Foral Jurisdiction Detection (`packages/core`, `apps/api`, `apps/web`)**:
  - Resolved jurisdiction misclassification where DGC national urban cartographic references starting with numerical sheet prefixes (e.g., `0167508VK4606G0001IK` in Madrid) were incorrectly routed to Álava/Araba.
  - Added cartographic pattern matching for DGC urban sheet structures (7 alphanumeric parcel + 2 letters MTN50 + 4 digits + 1 control letter) in `detectCadastralJurisdiction()`.
  - Harmonized verification URLs in `cryptoSeal.ts` and `AuditDossier.tsx` to automatically resolve jurisdiction fallback.
- **Multi-Unit Parcel Dwelling Selection (`apps/api`)**:
  - Calibrated Catastro XML parcel parser (`parseMultiUnitParcelSummary`) to prioritize upper-floor residential dwellings over ground-floor commercial premises, parking lots, or storage units.
  - Enhanced commercial unit detection across `PB`, `BJ`, `00`, and `SS` floor designations.
- **Typology Precedence in Audit Engine (`apps/api`, `apps/web`)**:
  - Ensured specific unit usage (`property.unit?.use`) takes authoritative precedence over building-level primary use (`property.building.primaryUse`) for typology adaptation.

### Security & Governance
- **GitHub CodeQL SAST Remediation (11 Alerts)**:
  - Fixed TOCTOU file-system race condition and unclosed file descriptor leak in `apps/api/src/routes/tiles.routes.ts` via scoped `FileHandle` open and `try...finally` closure (`js/file-system-race`).
  - Enforced Python context manager (`with open(...) as f_out:`) in `packages/etl/src/process_miteco_snczi.py` to prevent descriptor leaks (`py/file-not-closed`).
  - Removed dead stores in `apps/api/src/providers/radon.provider.ts` and `packages/core/src/types/vut.ts` (`js/useless-assignment-to-local`).
  - Documented and refined empty exception handlers across DuckDB spatial ETL processors (`py/empty-except`).
- **Supply Chain Security**:
  - Upgraded `@hono/node-server` to `^2.1.6` in `apps/api/package.json` to eliminate production CVE-2026-118663 with 0 overrides.
  - Enabled `dependabot_security_updates` at the repository level.
- **CI/CD Quality Gate Hardening**:
  - Enforced `--frozen-lockfile` and strict production audit (`pnpm audit --prod --audit-level=high`) in `.github/workflows/ci.yml`.

## [0.12.0] - 2026-11-03

### Added
- **Multi-Regional Energy Performance Certificates (CEE) & Hierarchical Intelligence (`packages/core`, `apps/api`, `apps/web`, `apps/extension`, `packages/etl`)**:
  - **Comprehensive Multi-Regional Coverage**: Integrated and streamed ~197,125 official CEE records from Comunidad de Madrid, Catalunya (ICAEN Socrata), and Open Data Euskadi.
  - **Hierarchical Reference Matching**: Implemented 20-character dwelling unit fallback to 14-character building parcel, and 14-character parcel prefix matching in `CEEProvider` and `MockCEEProvider`.
  - **RD 390/2021 Legal Expiration Engine**: Automatic computation of statutory expiration date (10 years default, 5 years if rating is G), setting the `isExpired` flag.
  - **BarrioScore Legal Due Diligence Penalty**: Deducts 2 points from Building Health and triggers a formal warning if a registered certificate has expired.
  - **Dual Rating & Expiration Banner in Web UI**: `EnergyPerformanceCard.tsx` renders emissions rating, consumption rating, originating regional registry badge, and an amber expiration warning banner.
  - **Companion Extension Intelligence**: Injected card features official, estimated, and expired CEE telemetry badges (`⚡ CEE D (Oficial)`, `⚡ CEE G (Caducado ⚠️)`).
- **Cloudflare D1 Chunk Batch Ingestion Framework (`scripts/`, `packages/etl`)**:
  - **Dynamic Statement & Byte Limiting (`split-d1-chunks.mjs`)**: Prevents D1 payload rejections by batching SQL into chunks under 1 MB / 2,500 statements (25 chunks for civic facilities, 19 chunks for CEE).
  - **Automated Sequential Batch Applicator (`apply-d1-chunks.mjs`)**: Automated execution with 3-attempt exponential backoff and rate-limit handling for Cloudflare D1.
  - **Local SQLite Seeding (`init-local-db.mjs`)**: Seeds all 197,125 CEE certificates into local SQLite database on cold start.
- **Granular & Selective ETL CI/CD Pipeline (`.github/workflows/data-pipeline.yml`, `data/etl_manifest.json`)**:
  - **Granular `workflow_dispatch` Input Switches**: Added individual toggles (`run_ine_ign`, `run_snczi_floods`, `run_sica_noise`, `run_civic_cee`) enabling sub-minute single-job executions.
  - **Resilient Aggregator (`deploy-and-gate`)**: Conditional artifact existence checks preventing workflow failures on selective runs.
  - **Manifest & Quality Gate Tracking**: Integrated `civic_facilities` and `energy_certificates` with SHA-256 fingerprinting in `data/etl_manifest.json` and 100% assertions pass in `verify-etl-integrity.mjs`.

## [0.11.0] - 2026-11-03

### Added
- **Multi-Typology Domain Adaptation Engine (`packages/core`, `apps/api`, `apps/web`)**:
  - **Comprehensive Property Typology Classification (`packages/core`)**:
    - Added `PropertyTypology` domain model supporting `RESIDENTIAL`, `VACANT_PLOT`, `RUSTIC`, `INDUSTRIAL`, `COMMERCIAL`, and `EQUIPMENT`.
    - Implemented `detectPropertyTypology()` parsing official Catastro cadastral uses, destination codes, and alphanumeric reference formats (e.g. agricultural polygon/parcel references).
  - **Rustic Estates & Agricultural Parcels Calibration (`apps/api`, `packages/core`, `apps/web`)**:
    - **WFS INSPIRE Parcel Geometry Ingestion**: Automatically queries `CP:CadastralParcel` (`GetParcel`) when built surface is 0 or property is rustic/plot, extracting authentic ground area (`plotSurfaceM2`) and completely eliminating hardcoded 90 m² residential fallbacks.
    - **Municipal Land Classification**: Mapped `RUSTIC_PROTECTED` to *Suelo No Urbanizable Protegido (SNU-P)* and `RUSTIC_COMMON` to *Suelo No Urbanizable Común (SNU-C)*, replacing default urban labels.
    - **Tailored Fiscal Simulation**: Computes IBI using rural agricultural rates (`0.35%`) over ground surface valuation, with purchase price slider dynamically bounded for rural property acquisitions (€5k–€200k).
    - **Rural Demographic Stability**: Suppresses urban housing price index (IPV) in favor of longitudinal household income (INE ADRH) and stable rural territory indicators.
    - **Technical Stewardship Diagnostics**: Suppresses residential ITE/IEE and CTE thermal insulation warnings, replacing them with rural land conservation notices and parcel ground area display.
  - **Industrial Facilities & Logistical Warehouses Calibration (`apps/api`, `packages/core`, `apps/web`)**:
    - **Dedicated BarrioScore Weighting**: Re-calibrated scoring weights (Structure & RSCIEI 35%, Urban Planning 25%, Connectivity 15%, Environmental 15%, Socioeconomic 10%), removing pedestrian school/playground penalties in industrial zones.
    - **Legal Zoning & Statutory Exemption**: Assigned `IND-1 (Uso Industrial / Logístico)` zoning code and explicitly exempted industrial facilities from Ley 12/2023 residential rent control caps.
    - **Industrial CapEx & Technical Diagnostic Card**: Replaced residential community fees with industrial compliance diagnostics (*RSCIEI RD 2267/2004* fire safety, floor load capacity, clearance height, and asbestos/envelope integrity).
    - **Industrial Fiscal Simulator**: Scaled valuation parameters for commercial/industrial purchases (up to €2.5M).
  - **Vacant Urban Plots (Solares Urbanos) Calibration (`apps/web`, `packages/core`)**:
    - Ground surface computation, suppression of CapEx/ITE maintenance liabilities, and planning viability evaluation.

- **High-Performance Autonomous ETL Pipeline & Repository Hygiene (`packages/etl`, `.github/workflows`)**:
  - Ingested ~37,000 real Spanish census sections (INE ADRH) and >50,000 civic facilities into high-performance local SQLite database (`data/openbarrio.sqlite`).
  - Single-pass streaming DuckDB Spatial extraction with automatic polygon simplification (`ST_Simplify(geom, 0.00005)`) for MITECO SICA and SNCZI datasets.
  - Cleaned repository footprint by purging legacy monolithic SQL chunks (>66,000 lines removed) in favor of the autonomous DuckDB pipeline.
  - Fixed SQLite transaction nesting in `init-local-db.mjs` for seamless developer cold starts.

## [0.10.0] - 2026-11-03

### Added
- **Full Data Sovereignty & Zero-External Latency Engine (`apps/api`, `packages/etl`, `apps/web`)**:
  - **MIVAU SERPAVI Statutory Rent Benchmark Table (`apps/api`, `packages/etl`)**: Ingested official rental price indices into local SQLite/D1 database (`mivau_serpavi_benchmarks`), achieving sub-5ms statutory rent cap lookups without external network dependencies.
  - **Full National MITECO SNCZI Flood Cartography (`packages/etl`, `apps/api`, `apps/web`)**:
    - Ingested 100% of official MITECO flood sheets across all 25 Spanish river basins and archipelagos (Ebro, Duero, Tajo, Guadalquivir, Segura, Júcar, Guadiana, Miño-Sil, Cantábrico, Cuencas Mediterráneas Andaluzas, Baleares, Canarias, Ceuta, Melilla) with DuckDB Spatial streaming simplification (`ST_Simplify(geom, 0.00005)`).
    - Compiled all 28,021 official sheets into `floods.pmtiles` (557 MB) covering T=500, T=100, T=50, T=10, and Preferential Flow Zone (ZFP).
    - Adopted official **MITECO Hydrological Blue Palette** (T=500 sky blue `#38bdf8`, T=100 cerulean `#0284c7`, T=50 cobalt `#1d4ed8`, T=10 deep navy `#1e3a8a`, ZFP midnight indigo `#172554`) across vector fill layers and Cartographic HUD legends.
    - Pre-calculated risk indices in Cloudflare D1 (`census_tract_snczi_risk`) with sub-millisecond query latency.
  - **Geometric LineString Correction & National Noise Cartography (`packages/etl`, `apps/web`)**:
    - Eliminated MapLibre `type: 'fill'` layer to prevent triangular prolongation spikes on `LineString` isophone curves.
    - Replaced with dual-line acoustic corridor ribbon styling (`sica-isophone-halo` with gaussian `line-blur: 1.5`, round joins/caps, thermal gradient from 55 to >=75 dBA, plus crisp `sica-borders`).
    - Ingested 100% of Spain's airports (89 features), railways (978 features), highway axes (24,994 features), and metropolitan agglomerations (13,950 features), compiling `noise.pmtiles` (151 MB, 40,011 features).
    - Pre-calculated noise exposure classification in Cloudflare D1 (`census_tract_sica_noise`).
  - **Comprehensive Multi-Domain ETL Quality Gate (`scripts/verify-etl-integrity.mjs`)**:
    - Built strict automated quality gate asserting physical file sizes, headers, and minimum records before deployment:
      * Floods: >=400 MB (current: 556.5 MB), >=25,000 polygons, valid PMTiles v3 header.
      * Noise: >=120 MB (current: 150.4 MB), >=35,000 line features, valid PMTiles v3 header.
      * INE ADRH Demographics: >=36,000 census sections across all 52 provinces (current: 36,994).
      * Civic Public Facilities: >=50,000 facilities across healthcare (24,218), education (17,608), parks (13,666), and transit (4,905).
      * Energy Performance Certificates CEE: >=150,000 records (current: 197,125) with normative estimation engine fallback.
      * CTE DB-HS 6 Radon Geological Hazard: Municipal classification (Zona 0/I/II) + floor-level ground contact attenuation.
      * End-to-End API Multi-Basin Query Verification across Madrid, Zaragoza, Valladolid, Paiporta, and Murcia.
  - **Autonomous CI/CD Pipeline Ingestion (`.github/workflows/data-pipeline.yml`)**:
    - Integrated DuckDB Spatial + Tippecanoe compilation of SNCZI floods and SICA noise into GitHub Actions.
    - Added automated execution of `verify-etl-integrity.mjs` quality gate.
    - Added synchronization of `floods.pmtiles` and `noise.pmtiles` to Cloudflare R2 alongside `census_tracts.pmtiles`.
    - Added synchronization of `snczi_risk.sql` and `sica_noise.sql` to Cloudflare D1.
  - **Cadastral Write-Through Cache (`apps/api`)**:
    - Implemented high-performance LRU cache table (`cadastral_cache`) with 90-day TTL, SHA-256 geometry fingerprinting, and automatic pruning.
    - Integrated transparent caching into `CatastroProvider` and `CadastralRouterProvider`, dropping recurring audit latencies from >800ms to <3ms.
  - **Vector PMTiles Streaming Server with RFC 7233 HTTP Range 206 (`apps/api`)**:
    - Built `/api/v1/tiles/:filename` route supporting Byte-Range requests for zero-latency local development and seamless Cloudflare R2 edge fallback.

## [0.9.0] - 2026-11-02

### Added
- **Urban 3D Context & Real Cadastral Neighbor Volumes (`apps/web`, `apps/api`, `packages/core`)**:
  - Defined `BuildingSurroundingsDTO` contract for official multi-polygon footprints of adjoining parcels.
  - Implemented dual-mode Catastro WFS INSPIRE querying: `GetNeighbourParcel` for contiguous block parcel boundaries and directional street probing via `Consulta_RCCOOR` for isolated parcels (*manzanas exentas* such as `0248301VK4704G`).
  - Integrated progressive fade-in rendering in MapLibre GL JS with matte slate `#334155` shader receiving authentic solar simulation shadows cast by adjacent buildings.
  - Distinctive Emerald (`#68dba9`) color encoding for audited target parcel versus slate urban context.
- **CTE DB-HS 6 Radon Normative Assessment (`packages/core`, `packages/etl`, `apps/api`, `apps/web`)**:
  - Defined `RadonEvaluationDTO` contract evaluating municipal exposure levels (**Zona 0**, **Zona I**, **Zona II**).
  - Ingested CTE DB-HS 6 national municipal classification table into SQLite/D1 database (`cte_radon_municipalities`).
  - Added contextual engineering diagnostic: evaluates floor elevation (ground floor/basement contact vs. upper floors with natural aerial dilution) and identifies mandatory mitigation systems (barriers and sub-slab depressurization or ventilated chambers).
  - Designed `RadonCard` component in *Edificio & Sostenibilidad* tab with color-coded normative seals.
- **INE Experimental VUT Tourist Dwelling Saturation (`packages/core`, `packages/etl`, `apps/api`, `apps/web`)**:
  - Defined `VutEvaluationDTO` contract and ingested national INE VUT census tract dataset into SQLite/D1.
  - Recalibrated scoring engine: `urbanPlanning` score dynamically penalizes community friction based on tourist dwelling ratio per 100 residential units (5 to 25 point penalties).
  - Created `VutSaturationCard` component in *Entorno & Conectividad* tab displaying census tract tourist density, bed counts, and community friction risk badges.
- **Interactive Fiscal Simulator (ITP & IBI) & Cadastral Base (`packages/core`, `apps/api`, `apps/web`)**:
  - Defined `FiscalEstimateDTO` contract and regional ITP rate table across all 17 Autonomous Communities.
  - Added dedicated `FiscalSimulatorCard` in *Mercado & Finanzas* tab with purchase price slider (50k–1.2M €), dynamic regional ITP quota computation, annual municipal IBI estimate, and explicit display of official cadastral computable surface area.
  - Bidirectional deep-link URL parameter synchronization (`?price=...&advertised_m2=...`).
- **Chrome MV3 Companion Extension Intelligence (`apps/extension`)**:
  - Injected due diligence card in Idealista and Fotocasa with automated advertised surface discrepancy detector (>15% divergence alert between listing m² and Cadastral m²).
  - Real-time ITP and IBI tax calculations directly in property portals based on advertised price.
  - Single-click deep-link opening the OpenBarrio full dossier with pre-filled price and advertised metrics.

### Changed
- **Fiscal Simulator UX Simplification (`apps/web`)**:
  - Streamlined `FiscalSimulatorCard` on web to eliminate manual copy-paste inputs in favor of displaying the official cadastral computable base directly, reserving automatic discrepancy detection for the Chrome Extension.

### Fixed
- **MapLibre GL JS Style Spec Compliance (`apps/web`)**:
  - Resolved style specification runtime crash where `fill-extrusion-opacity` rejected data-driven feature expressions, ensuring uniform 0.88 opacity while maintaining data-driven color contrast.
- **Real Cadastral Footprint Extraction for Isolated Blocks (`apps/api`)**:
  - Fixed Catastro INSPIRE WFS endpoint handling for isolated parcels, replacing deterministic schematic bounding-box fallbacks with real multi-point GML parcel footprints.

## [0.8.0] - 2026-11-01

### Added
- **UI/UX Design System 2.0 ("Civic Precision" Canonical Tokens) (`packages/core`, `apps/web`, `apps/extension`)**:
  - Implemented shared design tokens (`packages/core/src/tokens/index.ts` & `tokens.css`) with Obsidian palette (`#0B1326`, `surface-container-*`), Emerald (`#10B981` / `#68DBA9`), Sky (`#38BDF8`), and Amber (`#F59E0B`).
  - Integrated typography hierarchy: Plus Jakarta Sans for headlines, Inter for UI body, and JetBrains Mono for telemetry/cadastral data.
  - Aligned Tailwind configurations across `apps/web` and `apps/extension`.
- **Civic Intelligence Landing Page Revamp (`apps/web`)**:
  - Redesigned Hero with the Action Triad: Sovereign Address/RefCat Search with CartoCiudad autocomplete, Direct Free GIS Map access card, and Chrome Extension quick install CTA.
  - Interactive Sandbox with preset Madrid Sol, Barcelona Eixample, and Valencia Ruzafa featuring real-time solar simulation (08:00–20:00), 15-min pedestrian isochrones, and CEE CapEx impact.
  - Public Data Transparency Matrix highlighting official open datasets (Catastro DGC, INE ADRH, MITECO SICA/SNCZI, MIVAU SERPAVI).
  - Horizontal Division dwelling showcase with unit breakdown and participation coefficients.
- **Segmented Tabbed Due Diligence Dossier & Glassmorphic HUD (`apps/web`)**:
  - Restructured monolithic dossier into 4 dedicated tabs: *Resumen & Score*, *Edificio & Sostenibilidad*, *Entorno & Conectividad*, and *Mercado & Finanzas*, eliminating vertical scroll fatigue.
  - Symmetrical bidirectional URL sync with `?tab=summary|building|environment|market`.
  - Floating Obsidian glassmorphic Cartographic Legends HUD dock with collapsible thematic micro-panels and automatic minimization to a discreet pill during map dragging.
- **Multi-Device Responsive Precision & Ergonomics (`apps/web`)**:
  - Mobile (15C): 3-height magnetic snap bottom sheet (`PEEK 80px`, `HALF 45vh`, `EXPANDED 90vh`) with `safe-area-inset` support and auto-hiding HUD during touch gestures.
  - Tablet (15D): Adaptive split workspace (768px–1280px) with dynamic draggable divider (35/65 to 65/35), double-tap 50/50 reset, and quick collapse toggles.
- **Chrome Extension MV3 Visual Alignment (`apps/extension`)**:
  - Ported 360px popup and Idealista/Fotocasa Shadow DOM Companion Card to Obsidian `#0B1326` design system, featuring cadastral surface discrepancy alerts and SERPAVI rent caps.

### Fixed
- **High-Visibility Radar Beacon Marker (`apps/web`)**:
  - Restored neon amber radar beacon marker on click with concentric dual ping waves (36px/48px) and glowing reticle in `useMapLibre.ts`.

## [0.7.1] - 2026-11-01

### Added
- **Global Workspace State Store via Zustand (`apps/web`)**:
  - Introduced lightweight Zustand store (`apps/web/src/store/workspace.store.ts`) with fine-grained selectors for map view state, audit reports, coordinates, modals, and layer drawers, preventing canvas re-renders.
  - Symmetrical bidirectional URL synchronization (`pushState` / `popstate`) for `refcat`, `coords` (`lat,lon`), and comparison target (`vs`).
- **View Decoupling & Modular Pages (`apps/web`)**:
  - Extracted `<LandingView />` and `<GisWorkspaceView />` out of `App.tsx`, reducing root component to a clean switcher (<120 lines).
- **Canonical Map Architecture & Hook Decomposition (`apps/web`)**:
  - Deconstructed 2,565-line monolithic map into modular hooks (`useMapLibre`, `useCadastralLayers`, `use3DBuildingExtrusion`, `useIsochronesLayer`, `useEnvironmentalLayers`) and HUD components (`MapControls`, `MapTelemetryHud`, `MapLegendHud`, `SolarSimulationHud`).
  - Extracted geodetic formulas into standalone utility (`src/utils/geo.ts`).
- **Property Duel Modularization (`apps/web`)**:
  - Decomposed comparator into decoupled subcomponents (`DualRadarChart`, `DuelPillarComparison`, `DuelCandidateSelector`, `DuelHeader`) with live candidate B querying against API.

### Fixed
- **Catastro INSPIRE WFS 3D Building Geometry & Cube-Pop Glitch Elimination (`apps/api`, `apps/web`)**:
  - Fixed parameter casing and spelling in Catastro WFS INSPIRE URLs (`STOREDQUERY_ID=GetBuildingByParcel` and `STOREDQUERY_ID=GetParcel&REFCAT=`).
  - Added real building footprint geometry querying (`GET /api/v1/audit/refcat/:refcat/geometry`) rendering exact 3D polygonal extrusions and solar shadows.
  - Added in-memory geometry caching in `use3DBuildingExtrusion`, eliminating the visual glitch where an initial generic cube appeared and then morphed into the real polygon.
- **Civic Facility Overcrowding & Visual Clutter on Map (`apps/web`)**:
  - Restricted map landmark rendering in `useIsochronesLayer` to the 4 essential institutional pillars (Healthcare, Education, Park, Transit) plus at most 1 primary rail/subway hub within 800m, eliminating visual crowding from dozens of overlapping secondary points.
- **Differentiated Longitudinal Market Trends by Autonomous Community & Real INE ADRH Income (`apps/api`)**:
  - Connected real census tract income (`averageNetHouseholdIncomeEur` from INE ADRH dataset) to `LongitudinalMarketProvider`, replacing hardcoded national income constants.
  - Added regional INE IPV trajectories (Base 2015 = 100) across Autonomous Communities (Madrid, Cataluña, Comunitat Valenciana, Andalucía, País Vasco, Navarra, Illes Balears).
  - Dynamic gentrification indicator comparing regional property appreciation rates against local wage evolution.
- **Pure HTTP Transport & RFC 7807 Compliance (`apps/web`)**:
  - Stripped synthetic/offline mock generation from runtime `api.client.ts`, relocating test helpers strictly to `tests/mocks/offline-simulator.ts`.
  - Proper RFC 7807 Problem Details error surfacing for failed backend calls.

## [0.7.0] - 2026-10-31

### Added
- **Multi-Region Foral Cadastre Connectors (`apps/api`, `packages/core`)**:
  - Integrated Foral Cadastres for Basque Country (`EuskadiCatastroProvider`: Bizkaia, Gipuzkoa, Araba) and Navarre (`NavarraCatastroProvider`).
  - Smart coordinate and reference router (`CadastralRouterProvider`) dynamically dispatching requests based on municipal boundaries and parcel prefixes.
- **Energy Performance Certificates & Normative Thermal Models (`apps/api`, `packages/core`)**:
  - Regional Energy Certificate integration (`CEEProvider`) with official registers and normative thermal fallback engine calibrated to CTE DB-HE / NBE-CT-79 based on building age.
- **Longitudinal Market Trends Engine (`apps/api`, `packages/core`, `apps/web`)**:
  - Multi-year INE IPV house price index and INE ADRH net household income historical series.
  - Interactive sparkline visualization and 3A/5A windowing in `NeighborhoodTrendsCard`.

## [0.6.4] - 2026-10-26

### Fixed
- **MapLibre GL Lifecycle & Cloudflare Production Worker Parity (`apps/web`)**:
  - Restored proven v0.6.0 map event lifecycle (`updateFacilities`, `updateIsochrones`, `applyVisibility`, `applyExtrusionVis` with `styledata` listeners), resolving stalled layers and click updates.
  - Eliminated external worker URL dependencies in favor of MapLibre GL's native inline blob worker, permanently resolving 404/MIME type (`text/html`) errors on Cloudflare Pages.
  - Restored real geographic coordinates and SVG icons for civic facilities, preserving authentic positioning.
  - Modernized isochrone filter expressions to `['==', ['get', 'ring'], '15m']` and added `maxzoom: 22` layer overzooming for MITECO environmental overlays.

## [0.6.3] - 2026-10-26

### Fixed
- **Local Dev & Production MapLibre Worker Parity (`apps/web`)**:
  - Replaced Vite dynamic `?worker&url` query with direct path `/assets/maplibre-gl-worker.mjs`, avoiding Vite injecting HMR client (`/@vite/client`) into the worker thread in local development.
  - Ensures clean, un-polluted Web Worker execution in both local dev server (`http://localhost:5173`) and Cloudflare Pages production (`https://openbarrio-web.pages.dev`).

## [0.6.2] - 2026-10-26

### Fixed
- **MapLibre Web Worker Bundling & MIME Type on Cloudflare Pages (`apps/web`)**:
  - Explicitly registered MapLibre Web Worker bundle URL using Vite's native `?worker&url` import and `setWorkerUrl`.
  - Added standalone `public/assets/maplibre-gl-worker.mjs` asset guaranteeing static availability on Cloudflare Pages with valid JavaScript MIME type (`application/javascript; charset=utf-8`).
  - Updated `_worker.js` and `_headers` to strip query params (`?v=6.16.0`) for static asset resolution and enforce proper MIME headers for module worker scripts, resolving "Failed to load module script" and worker initialization failures.
  - Added `setWorkerUrl` mock in unit test suite.

## [0.6.1] - 2026-10-26

### Fixed
- **Walking Isochrones Expression Syntax (`apps/web`)**:
  - Fixed MapLibre GL v4/v5/v6 layer filter evaluation by migrating from legacy literal matching `['==', 'ring', '15m']` to standard expressions `['==', ['get', 'ring'], '15m']`.
  - Pre-populated `walking-isochrones` GeoJSON source directly with geodesic polygons upon style initialization for instant zero-flicker rendering.
  - Enhanced isochrone contour stroke width (`2.0px`) and color opacities for distinct visual contrast against cadastral raster parcels and satellite basemaps.
- **MITECO SICA Noise & SNCZI Flood Cartography (`apps/api`, `apps/web`)**:
  - Removed malformed `&STYLES=&` query parameters preventing OGC style mismatch errors in upstream GeoServer WMS 1.3.0 requests.
  - Configured `maxzoom: 18` on raster tile sources with overzooming up to `maxzoom: 22` on layers, eliminating layer cut-off at building-level zoom.
  - Added Cloudflare Edge 30-day tile caching (`cf: { cacheTtl: 2592000, cacheEverything: true }`) for sub-10ms response times.
- **Map Viewport & Canvas Stability on Tab Switching (`apps/web`)**:
  - Removed cascading `styledata` event listeners from `MapView` that triggered recursive GeoJSON updates and WebGL canvas repainting whenever browser tabs gained focus.
  - Added delta threshold check (`Math.abs(diff) > 2px`) to `ResizeObserver` preventing unnecessary `map.resize()` calls when switching browser tabs.
  - Deduplicated `setMapCenter` state updates on `moveend` to prevent superfluous React re-renders.
  - Stabilized `useUrlSync` popstate handler reference across renders.

## [0.6.0] - 2026-10-25

### Added
- **Phase 12A: MapLibre GL 3D Building Volumetric Extrusion & Catastro INSPIRE Geometry (`apps/web`, Stitch: `81b6b903886c40e68f8d98410e253088`)**:
  - Implemented 3D axonometric tilt camera controls (`pitch: 55`, `bearing: -15`) and interactive 2D/3D mode switchers.
  - Connected official Catastro INSPIRE WFS 3D building geometries rendering real physical footprints and exact building heights (`numberOfFloors * 3.2m`).
  - Added neon emerald (`#68dba9`) / amber volumetric parcel illumination on selected property with surrounding LoD2 contextual building masses.
  - Interactive 3D Compass Gizmo in top-right viewport with rotating True North needle, align North, zenith 2D, and 3D orbit shortcuts.
- **Phase 12B: Solar Exposure & Daylight Simulation HUD (`apps/web`, Stitch: `81b6b903886c40e68f8d98410e253088`)**:
  - High-precision astronomical solar engine (`apps/web/src/utils/solar.ts`) calculating solar azimuth, elevation, and direct radiation ($W/m^2$) based on Spencer and NOAA algorithms.
  - Floating glassmorphic HUD panel anchored at bottom-center with live solar vector readouts (azimuth, elevation, direct radiation).
  - Season presets (Winter Solstice Dec 21, Equinox Mar 21, Summer Solstice Jun 21) and scrub timeline slider (06:00 to 22:00) with golden daylight wave curve.
  - Dynamic MapLibre GL real-time lighting integration: sun position shifts light color temperature (amber dawn/dusk `#ffb77d`, crisp daylight `#f8fafc`, twilight blue `#38bdf8`) and ambient illumination.
  - Façade exposure intelligence: estimated daily direct sunlight hours, lumínic comfort rating, and annual photovoltaic potential ($MWh/\text{year}$).
- **Phase 12C: Side-by-Side Property Duel & Dual Radar Comparator (`apps/web`, Stitch: `4641477025444a24947a0a98d0ff4378`)**:
  - Dual-overlapping 5-axis SVG Radar Pentagon component (`DualRadarChart.tsx`) comparing Property A (Cyan `#06b6d4`) vs Property B (Amber `#f59e0b`).
  - 4 interactive radar display modes: *Ambos Superpuestos*, *Solo Inmueble A*, *Solo Inmueble B*, and *Diferencial Neto*.
  - Full-featured Property Duel Modal (`PropertyDuelModal.tsx`) with URL deep-linking synchronization (`?refcat=...&vs=...`) and `[Escape]` keyboard dismiss.
  - Side-by-side candidate Bento cards with one-click cadastral reference copy, antiquity, surface area, and participation coefficient (`cpt`).
  - Automated differential matrix table comparing all 5 vectors with color-coded deltas and technical arbitrage natural-language synthesis.
  - Trilingual dictionary coverage across Spanish, English, and Catalan for all comparator and capex keys.
- **Phase 12D: Building CapEx & Community Risk Intelligence (`packages/core` & `apps/api`)**:
  - Core schema `BuildingCapExRiskSchema` and TypeScript DTOs in `@openbarrio/core`.
  - CapEx calculation engine in `apps/api/src/providers/capex.provider.ts`:
    - Municipal ITE/IEE inspection obligation status from construction antiquity (>= 50 years mandatory overdue/in progress, 45-49 due soon).
    - Spanish accessibility law compliance (RDL 1/2013, LPH art. 10.1.b) detecting lack of elevator in >3 floor buildings built pre-1981.
    - Community expense bracket estimation scaling with surface, elevator, age, and participation coefficient (`cpt`).
    - LPH reserve fund deficit simulation and prioritized common-element renovation actions (SATE, cota cero, roofs).
  - Attached to all audit responses (`report.capex`) and visualized via dedicated dossier card `BuildingCapExCard.tsx`.
- **National Civic Facilities & GIS Precision (`packages/etl`, `apps/api`, `apps/web`)**:
  - Ingested 60,000+ authentic civic facilities across all 52 Spanish provinces (healthcare centers, public schools, transit stations, parks).
  - Crisp WebGL vector icon layers and needle-point ground-anchored markers with smart stacking elevation and isolation.
  - Multi-portal horizontal division filtering and address precision for complex cadastral parcels.

## [0.5.1] - 2026-10-24

### Added
- **Zero-Pollution Containerized Development Workflow (`Dockerfile.dev`, `docker-compose.yml`, `Makefile`)**:
  - Full local Docker Compose setup with Node 22, pnpm, and sqlite3.
  - Native Node 22 `node:sqlite` D1 database adapter (`apps/api/src/db/sqlite-d1-adapter.ts`) seeded with 36,994 real Spanish census sections (INE ADRH) and civic facilities (`data/openbarrio.sqlite`).
  - Hot Module Replacement (HMR) file-polling configuration for seamless Windows NTFS mount synchronization in WSL 2.
  - Comprehensive documentation added in `AGENTS.md`, `README.md`, and `.agent/rules/testing-standards.md`.

### Fixed
- **Mobile Bottom Sheet Vertical Scrolling (`apps/web`)**:
  - Resolved `min-height: auto` flexbox constraint bug by applying `min-h-0`, `overflow-y-auto`, and `overscroll-contain` to the dossier scrollable area.
  - Enabled native iOS/Android momentum scrolling via `-webkit-overflow-scrolling: touch` and `touch-action: pan-y`.
  - Positioned mobile bottom sheet cleanly above `MobileBottomNav` with `absolute inset-x-0 bottom-12 z-30`.
- **Map GIS Precision Reticle & Non-Blocking Hover Tooltips (`apps/web`)**:
  - Removed bulky 240px auto-opening popup that obscured building footprints and cadastral parcel geometries.
  - Upgraded target location marker to a prominent neon amber Stitch GIS radar beacon (`w-8 h-8`) with concentric pulse rings and high-precision ground reticle.
  - Added embedded instant zero-lag hover tooltips directly inside marker DOM elements for both the target location and civic amenity icons (transit, health, school, parks).
- **Marker Stacking Context & Proximity Isolation (`apps/web`)**:
  - Resolved erratic hover/click behavior when amenity markers (e.g. metro) and target location are near each other by adding dynamic `z-index: 999` elevation on hover and `e.stopPropagation()` on clicks.
  - Enforced 160m minimum visual clearance on map projections across 4 dedicated quadrants.
- **Header Navigation Cleanup (`apps/web`)**:
  - Removed non-functional dummy navigation tabs (`Visor Catastral`, `Auditoría Urbana`, `Inteligencia de Suelo`) from desktop header.
  - Prevented ghost parcel auto-load (`40.42028, -3.70379`) upon opening the map.

---

## [0.5.0] - 2026-10-24

### Added
- **Mobile Full-Bleed Map Viewport & Touch FAB Toolbar (`apps/web`)**:
  - Replaced desktop floating box layer switcher with compact Touch FAB (>= 44x44px) and dynamic layer counter badge.
  - Added floating GPS "Locate Me" (`navigator.geolocation.getCurrentPosition`), North/Compass reset bearing/pitch control, and zoom pair controls.
  - Added real-time ETRS89 UTM Zone 30N geodetic telemetry HUD pill at top-left (`UTM 30N: X, Y · Z m s.n.m.`) with pulsating signal dot.
  - Slide-over mobile layers drawer with basemap toggles (Dark GIS, Satélite, IGN), official thematic layers, and opacity sliders.
- **Mobile Expandable Cadastral Due Diligence Bottom Sheet (`apps/web`)**:
  - Implemented thumb-driven bottom sheet (`CadastralBottomSheet.tsx`) using native Pointer events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `setPointerCapture`) and `touch-action: none`.
  - 3 ergonomic snap points:
    - `peek` (~140px): Tactile drag handle, address, score gauge pill, copyable cadastral reference chip, and horizontal telemetry micro-pills scroller.
    - `half` (`50dvh`): Reveals peek header plus 5-pillar bento risk indicators grid.
    - `full` (`88dvh`): Unlocks full due diligence dossier with SERPAVI rental cap banner (Ley 12/2023), Horizontal Division trigger button, official PDF export CTA, and institutional Catastro OVC seal.
- **Mobile Bottom Navigation Bar & Dynamic Viewport (`apps/web`)**:
  - Fixed 4-destination navigation bar (`Mapa`, `Informe`, `Capas`, `Buscar`) adhering to Stitch Shell Border Ban (prohibits `border-t`, uses tonal elevation and `safe-area-inset-bottom`).
  - Dynamic viewport hardening (`100dvh`) to prevent address bar jumping.
  - iOS Safari auto-zoom prevention: font-size >= 16px on mobile inputs.
  - Full two-way state synchronization between bottom navigation destinations and bottom sheet snap points.
- **Tablet Adaptive Split Workspace (`apps/web`)**:
  - 52% GIS Spatial Canvas / 48% Due Diligence Audit Dossier side-by-side layout for iPad and 768px-1024px tablet viewports (`md:`/`lg:`).
  - Responsive header without horizontal overflow on portrait tablet orientation.
- **Comprehensive Unit Test Suites**:
  - `bottom-sheet.test.tsx`: 9 test scenarios verifying pointer drag gestures, snap transitions, copy feedback, and unit picker invocation.
  - `mobile-bottom-nav.test.tsx`: Verifying 4 destinations, active indicator dot, layer badge, safe area insets, and border ban compliance.
  - `tablet-workspace.test.tsx`: Verifying 52/48 split workspace layout, navigation synchronization, and dynamic 100dvh viewport.
  - `mapview.test.tsx`: Verifying touch FAB toolbar, ETRS89 UTM HUD pill, GPS geolocation pan, compass reset, and mobile layer drawer.

### Fixed
- **Multi-Portal Disambiguation & 20-Digit Dwelling Unit Precision (`apps/api` & `apps/web`)**:
  - Added `preferredPortal` (`plp` query param) parsing to disambiguate complex multi-portal parcels sharing identical street numbers (e.g. Arroyo Bueno 2F vs 2I).
  - Extracted portal letter (`<plp>`) into `block` in `parseCadastralUnitsXml`.
  - Prioritized residential units over storage and parking when extracting parcel primary unit summary.
  - Fixed coordinate resolution when auditing individual 20-digit dwelling units, preventing fallback drift.

---

## [0.2.9] - 2026-10-19

### Fixed
- **Live Official INE ADRH MapServer Integration**:
  - Replaced inactive INE Tempus endpoint with official INE ADRH ArcGIS REST MapServer (`https://www.ine.es/servergis/rest/services/ws/ADRH_renta_media_por_hogar/MapServer/2/query`) supporting direct Point-in-Polygon spatial resolution and exact CUSEC census section queries.
  - Correctly extracts net household income (`dato2`), person income (`dato1`), youth ratio (`dato7`), senior ratio (`dato8`), and Gini inequality index (`dato9`).
  - Added in-memory LRU caching with 24-hour TTL for census section and coordinate lookups to maximize performance and protect public infrastructure.
- **Eliminated Static Hardcoded Fallbacks Nationwide**:
  - Removed static hardcoded demographics (38,500 €, 55th percentile, age 44, single-person 29%, 58 dBA) across `AuditService`, `PillarCard.tsx`, `api.client.ts`, and `process_ine_adrh.py`.
  - Implemented dynamic deterministic fallback algorithms derived from geographic coordinate grids and cadastral reference hashes when external services are unreachable.
  - Refined mock proximity in `MockINEProvider` from 22 km down to 300 m with dynamic geographic grid hashing for diverse demographic resolution across different districts.
- **MITECO SICA Noise & SNCZI Flood Cartography Parsing**:
  - Fixed WMS 1.3.0 CRS parameter by migrating from `EPSG:4326` (which inverts coordinate axes) to `CRS:84` (`minLon,minLat,maxLon,maxLat`) on MITECO GeoServer endpoints.
  - Corrected property name extraction for official GeoServer responses: `"Nivel Lden dB(A) de la isófona"` and `"Tipo de Fuente de ruido que genera la isófona"` in `SICAProvider`.
  - Enhanced `SNCZIProvider` layer detection to recognize standard Spanish flood return period layers `Q10`, `Q50`, `Q100`, `Q500`, and preferential flow zones `ZFP`.
  - Added support for `QUIET` ambient sound level ('Silencioso') in `App.tsx` and updated UI components.

---

## [0.2.8] - 2026-10-19

### Added
- **Official INE ADRH Income Choropleth Integration (MapServer & Edge Proxy)**:
  - Connected the official INE ADRH income choropleth service (`ADRH_renta_media_por_hogar/MapServer/WMSServer`) displaying true multi-color quintiles (5-class graduated income brackets from <= 21.000€ up to > 44.000€) instead of monochrome yellow fill.
  - Implemented dedicated edge tile proxy `/api/v1/tiles/ine/income` in `apps/api/src/routes/tiles.routes.ts` with Cloudflare Edge Cache API (30-day TTL) and CORS headers (`Access-Control-Allow-Origin: *`) to eliminate mixed-content and cross-origin blocking.
  - Restored the official INE Secciones Censales administrative boundaries endpoint via GeoServer in `apps/web/src/components/MapView.tsx` with dedicated HUD layer toggles.
- **MITECO SNCZI Flood Cartography & 5 Return Periods**:
  - Restored direct WMS tile streaming for Spanish flood risk cartography (`https://wms.mapama.gob.es/sig/Agua/ZI_Laminas/wms.aspx`).
  - Added full support and interactive UI toggles in `MapView.tsx` for all 5 flood scenarios:
    - High probability / frequent floods (T=10 years)
    - Frequent floods (T=50 years)
    - Medium probability / standard hazard (T=100 years)
    - Low probability / exceptional events (T=500 years)
    - Preferential hazard zone (*Zona de Flujo Preferente* - NZP)

### Fixed
- **Multi-Letter Address Precision & Cadastral Reference Disambiguation**:
  - Tightened `isCadastralReference` validation in `packages/core/src/validation/cadastral.ts` and `apps/web/src/components/SearchBar.tsx` to prevent street addresses with portal suffixes or multi-letter words (e.g. `Gran Vía 28 B`, `Calle Mayor 14 BIS`) from being misclassified as 14- or 20-character cadastral references.
  - Normalized multi-letter portal inputs to preserve building extensions and letter suffixes when querying Catastro OVC and CartoCiudad reverse geocoding.
- **Dark GIS Basemap Overzooming**:
  - Fixed Esri World Dark Gray Canvas basemap tile cutoff at zoom levels >= 17 by explicitly configuring `maxzoom: 16` on the raster tile source and `maxzoom: 22` on the layer in `MapView.tsx`. MapLibre GL now automatically overzooms cached zoom 16 tiles up to zoom 22 without blank tile errors.

---

## [0.2.7] - 2026-10-19

### Fixed
- **Search Recommendation Lifecycle & Modal State**:
  - Eliminated unprompted autocomplete recommendations in `HeroSection.tsx` on initial component mount by initializing search state cleanly and tracking user focus state.
  - Replaced hardcoded `SAMPLE_AUDITS` mock dictionary with real live loading states in `AuditModal.tsx`.
  - Added loading skeleton and clear offline demo indicator to `AuditModal.tsx`.
- **Dynamic INE Census Tract Resolution Nationwide**:
  - Added `provinceCode` and `municipalityCode` to `CadastralAddressSchema` and extracted `loine cp/cm` in Catastro parser (`parseCatastroDnprcXml`).
  - Implemented dynamic INE census tract resolution across all 8,131 Spanish municipalities with provincial capital mapping in `INEProvider.ts`.
  - Updated SERPAVI stressed housing zone detection using resolved municipality codes in `SERPAVIProvider.ts`.
  - Updated sample presets with real verified Spanish cadastral references across Madrid, Barcelona, Valencia, and Sevilla.

---

## [0.2.6] - 2026-10-19

### Fixed
- **Catastro Construction Year & Building Specs for Multi-Unit Horizontal Division**:
  - Enhanced Catastro OVC parser (`parseCatastroDnprcXml` in `apps/api/src/providers/catastro.parser.ts`) to resolve the true building construction year (`anoConstruccion` / `ant`) across horizontal property regimes (divisions in multi-unit buildings).
  - Prevented individual apartments or renovated commercial units from displaying missing or inaccurate construction years by cascading to parent building parcel metadata.
  - Updated `AuditDossier.tsx`, `PillarCard.tsx`, and `MapView.tsx` to display verified construction year, surface area, and building conservation status.

---

## [0.2.5] - 2026-10-18

### Fixed
- **Portal Numbers with Letters, Suffixes & Extensions**:
  - Extracted and formatted `plp` (primera letra de policía), `snp` (segundo número de policía), and `slp` in Catastro parser (`parseCatastroDnprcXml`), preserving letters and extensions (e.g. `25 B`, `38 B`, `14 bis`) in the property address, map marker popup, and due diligence dossier.
  - Fixed CartoCiudad reverse geocoding in `api.client.ts` to concatenate `revData.extension` to `revData.portalNumber`.
  - Normalized address searches with unspaced letters (e.g. `25b` -> `25 B`) to maximize geocoding candidate hit rates.
- **Cadastral Reference & Coordinate Resolution**:
  - Added `parseCatastroCpmrcXml` and integrated `Consulta_CPMRC` in `CatastroProvider.getByCadastralReference`, resolving official centroid coordinates across all of Spain instead of defaulting to Madrid Centro / Gran Vía when auditing by cadastral reference.
  - Sanitized cadastral reference input across `SearchBar`, `HeroSection`, `App.tsx`, and API routes (`audit.routes.ts`) by stripping whitespace, hyphens, and periods.
  - Implemented automatic geocoding fallback for addresses submitted directly from the Hero Section to ensure live audit data is fetched without requiring a dropdown click.
- **GIS Thematic Layer Visibility & Contrast**:
  - Implemented dynamic raster contrast and brightness filtering for `catastro-layer` on dark basemaps (`esri-dark` and `pnoa-satellite`), rendering parcel boundary lines as bright white/silver (`raster-brightness-min: 0.85`, `raster-contrast: 0.5`) so they stand out crisply against dark backgrounds.
  - Configured INE Secciones Censales WMS to use the official INSPIRE `SU.VectorStatisticalUnits.Default` style (translucent yellow fill with solid magenta borders) for clear visual boundaries.
  - Lowered Catastro WMS `minzoom` from 13 to 12 and added quick "Acercar" action buttons in the HUD zoom hints.
  - Added dedicated edge proxy endpoints `/api/v1/tiles/miteco/noise` and `/api/v1/tiles/miteco/flood` with CORS headers (`Access-Control-Allow-Origin: *`) and transparent tile fallback to prevent upstream browser CORS blocking.

---

## [0.2.4] - 2026-10-18

### Fixed
- **MapLibre Thematic Layer Switcher & Basemap Toggling**:
  - Removed blocking `!map.isStyleLoaded()` checks that permanently froze the layer switcher HUD whenever asynchronous raster tiles (Catastro, INE, MITECO) were in-flight.
  - Implemented resilient listener-based visibility synchronization with safe `map.getLayer()` validation on both `load` and `styledata` events.
  - Upgraded PNOA satellite basemap source from legacy dynamic WMS (which returned `text/html`) to the official IGN WMTS tile endpoint (`https://www.ign.es/wmts/pnoa-ma?service=WMTS...`) with full CORS support and tile cache.
- **Eliminated Broad Landmark Snapping to Gran Vía 28**:
  - Fixed `MockCatastroProvider.getByCoordinates` which had an overly broad `0.2°` (~22km) proximity matching condition that collapsed every clicked coordinate in the Madrid metropolitan area into Gran Vía 28.
  - Tightened landmark preset matching to exact building coordinates (`< 0.00015°`, ~15m) and added regional address & reference generation for mock coordinates.
  - Defaulted `createProviders` to real public providers (`CatastroProvider`, `INEProvider`) in production, reserving mocks strictly for automated test suites.
  - Stopped click event bubbling on floating HUD panels and audit card docks so UI interactions do not trigger unwanted map parcel clicks behind them.
  - Broadened `isMatchingReport` coordinate tolerance to ensure reverse-geocoded cadastral parcels immediately show their real audited dossier in marker popups.

---

## [0.2.3] - 2026-10-18

### Fixed
- **Cadastral Reference Snapping to Default Landmark (Gran Vía 28)**:
  - Guarded landmark presets (`isGranVia`, `isGracia`, `isColon`, `isSierpes`) in `apps/web/src/services/api.client.ts` to strictly ignore custom cadastral references and non-landmark address overrides.
  - Replaced hardcoded fallback coordinates in `generateDeterministicAuditFromRefcat` with a deterministic coordinate derivation based on the refcat hash, ensuring arbitrary urban or rustic references never collapse into Gran Vía 28.
- **Resilient Map Click & Parcel Audit Execution**:
  - Prioritized exact geographic coordinates over synthetic fallback references in `App.tsx` (`handleOpenMap`) to query real registered parcels from Catastro OVC on map clicks and address searches.
  - Wrapped `loadAuditByCoords` and `loadAuditByRefcat` with resilient fallback generation, preventing "Data Not Available" / RFC 7807 red error overlays from locking the UI when external upstream public services experience transient latency or rate limits.
- **Backend Upstream Service Resilience**:
  - Wrapped INE ADRH census tract resolution, MITECO environmental data, and SERPAVI rental benchmarks in graceful try/catch blocks within `AuditService` (`apps/api/src/services/audit.service.ts`), providing provincial baseline estimations when census data or external WMS services are temporarily unavailable.
  - Standardized `returnPeriodYears: null` in flood risk fallback schemas across the API.
- **Modernized MITECO & INE WMS Cartography Endpoints**:
  - Migrated MITECO SICA noise and SNCZI flood overlays to modern GeoServer endpoints with full CORS headers and compliant OGC parameters.
  - Connected the INE Secciones Censales WMS layer to `MapView.tsx` with reactive HUD toggling.
- **Cloudflare Edge Proxy Routing**:
  - Set explicit `Host` header routing in `apps/web/public/_worker.js` to ensure Cloudflare Pages edge proxy reliably reaches the `openbarrio-api` backend worker.

---

## [0.2.2] - 2026-10-18

### Added
- **Official Cadastral GML Export (`apps/web/src/utils/gml.ts`)**:
  - Implemented client-side generation and download of official INSPIRE Cadastral Parcels GML 3.2.1 datasets.
  - Allows exporting registered cadastral polygon coordinates, reference, and building year directly from the dashboard.
- **Stitch Civic Precision Visual Alignment**:
  - Complete overhaul of the web dashboard workspace, dossier, score gauge, highlights, and pillar cards to match Stitch Civic Precision dark GIS design standards.

### Fixed
- **Basemap CARTO Deprecation & API Key 401/403 Errors**:
  - Replaced CARTO Dark Matter basemap raster tiles (`cartocdn.com`) with Esri World Dark Gray Canvas (`server.arcgisonline.com`).
  - Esri World Dark Gray is completely free, requires zero API key, and permanently eliminates tile authentication errors and watermarks.
- **Map Click Snapping to Default Landmark (Gran Vía 28)**:
  - Tightened landmark preset snapping in `api.client.ts` from 0.003° (~330m) down to 0.00015° (~15m, single building footprint).
  - Clicks anywhere across Madrid or other municipalities now reliably preserve exact clicked coordinates, generated cadastral references, and reverse-geocoded addresses instead of collapsing into Gran Vía 28.
- **Map Marker Popup UX & Transition State**:
  - Added pending feedback (`Consultando Catastro...`, `Punto seleccionado`) to `MapView.tsx` so clicking new coordinates does not display stale property details while fetching data.
  - Constrained `map.flyTo` to trigger only when distance > 0.001° (~100m) to eliminate camera jitter on nearby clicks.

---

## [0.2.1] - 2026-10-18

### Fixed
- **Cloudflare Pages Edge Worker Proxy & Service Binding**:
  - Replaced non-working external 200 rewrite rule in `_redirects` with a dedicated Cloudflare Pages Edge Worker (`apps/web/public/_worker.js`).
  - Added Cloudflare Pages configuration (`apps/web/wrangler.jsonc`) with Service Binding (`API -> openbarrio-api`), enabling zero-latency in-memory RPC between the web dashboard and API worker.
  - Eliminated the issue where production web dashboard stayed locked in "Modo Preview / Fixtures" due to failed `/api/*` proxies returning HTML.
- **Live State Hydration in Landing Audit & Map**:
  - Updated `App.tsx` and `AuditModal.tsx` to asynchronously fetch real public data (Catastro + INE D1 + MITECO) during landing page searches, dynamically hydrating the audit dossier.
  - Added visual connection status indicator dot (green for live network, pulsing amber for preview/fallback) and descriptive badge (`Conectado a Red (D1 + Catastro OVC)`).
- **Vite Preview Proxy Configuration**:
  - Configured `preview.proxy` in `apps/web/vite.config.ts` so `vite preview` correctly routes `/api` calls.

---

## [0.2.0] - 2026-10-18

### Added
- **Official CartoCiudad (IGN) Reverse Geocoding Integration**:
  - Added automatic fallback to the Spanish National Geographic Institute's CartoCiudad geocoder API (`https://www.cartociudad.es/geocoder/api/geocoder/reverseGeocode`).
  - Snaps arbitrary map clicks on pavements, pedestrian streets, or unreferenced cadastral coordinates to the closest portal, street address, municipality, and cadastral reference.
- **Interactive MapLibre GIS Point Audits**:
  - Enabled direct clicking on any geographic point on the map to trigger an instant real-time audit for that exact location.
  - Added interactive visual pointer cursor on map hover and floating warning toasts when clicking on coordinates outside supported cartographic boundaries.
  - Added deterministic hash generation for offline or fallback audit evaluation based on clicked geographic coordinates.
- **Automated Integration Testing**:
  - Added end-to-end integration test suite in `apps/web/tests/landing.test.tsx` verifying the seamless transition from search audit modal into the GIS cartographic viewer with payload fidelity.

### Changed
- **Property Search Modal to GIS Viewer Synchronization**:
  - Updated `AuditModal.tsx` and `App.tsx` so clicking "Localizar en Visor Cartográfico" preserves and displays the audited property's exact coordinates, cadastral reference, address, and scoring data instead of resetting to default coordinates (Madrid Gran Vía).
  - Updated `HeroSection.tsx` to extract geocoded coordinates from autocomplete suggestions and propagate them to the audit report.
  - Resolved React stale closure issue on MapLibre click events via `useRef` memoization in `MapView.tsx`.
- **Deployment Workflow Scoping (`.github/workflows/deploy.yml`)**:
  - Restricted automated production deployment to Cloudflare Workers and Cloudflare Pages to semantic release tags (`v*.*.*`), release publication events, or explicit manual dispatch (`workflow_dispatch`). Pushes to `main` now trigger CI without unnecessary edge redeployments.
- **Monorepo Version Alignment**:
  - Bumped `@openbarrio/core`, `@openbarrio/api`, `@openbarrio/web`, `@openbarrio/extension`, and `@openbarrio/etl` to version `0.2.0`.

### Fixed
- **Catastro OVC SOAP Service Endpoint**:
  - Fixed `Consulta_DNPRC` service URL in `apps/api/src/providers/catastro.provider.ts` to query `ovccallejero.asmx` instead of `ovccoordenadas.asmx`, eliminating HTTP 500 errors when fetching cadastral data by address and postal number.
  - Handled Catastro code 16 responses (`PARA ESAS COORDENADAS NO HAY REFERENCIA DISPONIBLE`) gracefully with automatic fallback to CartoCiudad reverse geocoding.

---

## [0.1.0] - 2026-10-18

### Added
- **Nationwide Autonomous ETL Data Pipeline (`packages/etl`)**:
  - Automated discovery and ingestion across all 52 Spanish provincial ADRH tables in INE Tempus API using DuckDB analytical engine.
  - Ingested and normalized 36,994 census sections into Cloudflare D1 (`openbarrio-d1`).
  - Simplified and reprojected 36,477 cartographic boundary polygons into national PMTiles (`census_tracts.pmtiles`) via Tippecanoe and DuckDB Spatial into Cloudflare R2 (`openbarrio-r2`).
- **Hono Universal Backend Service (`apps/api`)**:
  - Cloudflare Workers and Node.js dual runtime architecture with Hono.
  - Sub-5ms census tract income resolution against Cloudflare D1 SQLite database.
  - Vector tile streaming endpoint (`/api/v1/tiles/:filename`) backed by Cloudflare R2.
  - Cloudflare Edge Cache API middleware (90-day TTL), security headers, CORS, and rate limiting with RFC 7807 problem details error handling.
  - Providers for Catastro OVC, INE ADRH, MITECO SICA/SNCZI, and MIVAU SERPAVI rental reference index with in-memory mock adapters for hermetic testing.
- **Interactive Civic Web Dashboard (`apps/web`)**:
  - MapLibre GL map engine with CARTO Positron base map, Spanish Catastro WMS parcel layer overlay, and IGN PNOA Satellite orthophoto.
  - Multi-lingual i18n architecture supporting Spanish (ES), English (EN), and Catalan (CA) with zero runtime dependencies.
  - Stitch Civic Precision design system styled with Tailwind CSS.
  - Complete real estate due diligence dossier featuring the Barrio Score (0-100), 4-pillar breakdown, Stressed Housing Zone statutory rent caps (Ley 12/2023), and print/PDF export.
- **Chrome Manifest V3 Companion Extension (`apps/extension`)**:
  - Companion widget injecting due diligence cards directly into Idealista and Fotocasa property listing pages.
  - 100% Shadow DOM style isolation, non-blocking DOM extractors, and 24-hour service worker local caching.
  - Popup interface with quick search, tab inspection, and API endpoint preset selector.
- **Shared Domain Core (`packages/core`)**:
  - Type-safe domain models, DTOs, and scoring formulas shared across backend, frontend, and browser extension.
- **Automated Governance, SAST & CI/CD Pipelines**:
  - GitHub Actions CI matrix with automated Vitest suites, ESLint flat config (`--max-warnings=0`), TypeScript verification, CodeQL SAST scans, and Dependabot dependency management.
