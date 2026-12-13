# OpenBarrio 🏘️🇪🇸

[![CI Pipeline](https://github.com/alexcg1/openbarrio/actions/workflows/ci.yml/badge.svg)](https://github.com/alexcg1/openbarrio/actions/workflows/ci.yml)
[![Version: v2.0.0](https://img.shields.io/badge/Version-v2.0.0-blue.svg)](CHANGELOG.md)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Runtime: Node.js 22 LTS](https://img.shields.io/badge/Runtime-Node.js_22_LTS-green.svg)](https://nodejs.org/)
[![Monorepo: pnpm](https://img.shields.io/badge/Monorepo-pnpm_workspaces-orange.svg)](https://pnpm.io/)
[![Docker: Ready](https://img.shields.io/badge/Docker-Zero--Pollution_Ready-2496ED.svg)](docker-compose.yml)

**OpenBarrio** is a sovereign open-source civic-tech and real estate due diligence platform that aggregates, normalizes, and visualizes official open data from Spanish public administrations:
* **Sede Electrónica del Catastro (DGC & Foral):** Construction year, surface area, horizontal division unit picking, and INSPIRE WFS 3D building volumetric geometry.
* **INE (Instituto Nacional de Estadística):** Atlas de Distribución de Renta de los Hogares (ADRH, ~37,000 census sections), demographics, and Tourist Dwellings (VUT).
* **CTE DB-HS 6:** Official municipal radon geological hazard classifications and mandatory mitigation prescriptions.
* **MITECO:** SICA strategic acoustic noise contours (>40,000 national isochrones), SNCZI flood hazard cartography (>28,000 fluvial polygons), and real-time Air Quality.
* **MIVAU:** SERPAVI statutory rental benchmark index under Ley 12/2023 por el Derecho a la Vivienda.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph DataSovereignty ["Sovereign Data Storage & Cloudflare Edge"]
        D1["Cloudflare D1<br/>(SQLite: INE ADRH, SERPAVI, CEE, Radon, GTFS Transit, Broadband)"]
        R2["Cloudflare R2 Storage<br/>(PMTiles: Census, Floods, Noise)"]
        ETL["Autonomous ETL Pipeline<br/>(DuckDB Spatial + Tippecanoe)"]
        ETL -->|Sync| D1
        ETL -->|Sync| R2
    end

    subgraph BackendTier ["Universal Backend API (apps/api)"]
        Router["Cadastral Router<br/>(DGC, Bizkaia, Gipuzkoa, Álava, Navarra)"]
        Service["Audit Service<br/>(BarrioScore Multi-Pillar Engine)"]
        TileProxy["RFC 7233 Range HTTP Server<br/>(PMTiles Vector Streaming)"]
        D1 --> Service
        R2 --> TileProxy
        Router --> Service
    end

    subgraph ClientTier ["User Delivery Interfaces"]
        Web["React 18 + MapLibre GL Dashboard (apps/web)<br/>• 3D Building Extrusions & Solar Shading<br/>• Typology-Aware Bento Dossier<br/>• Side-by-Side Property Comparator"]
        Ext["Chrome Manifest V3 Companion (apps/extension)<br/>• Injected Idealista, Fotocasa, Habitaclia, Pisos.com & YaEncontre<br/>• Instant ITP/IBI Fiscal Estimates<br/>• Substandard Housing & Surface Alerts"]
    end

    Service --> Web
    Service --> Ext
    TileProxy --> Web
```

---

## ✨ Key Platform Features

### 00a. Open Platform: Municipal Observatory, Verified Agency Cards & Closed-RAG Copilot (v2.0.0)
* **Municipal Housing Observatory Pilot (`/observatorio`):** Strictly aggregated municipal indicators from official D1 tables (overdue/unfavorable ITE/IEE, age-based preventive alerts, honest `out_of_coverage` substandard housing indicators, and Ley 12/2023 stressed zones) with k-anonymity cell suppression (`n >= 5`), explicit coverage & source dates, and open CSV/JSON/GeoJSON exports.
* **Verified Agency Cards & Zero-Tracking Shadow DOM Widget (`/ficha/:refcat`):** Free, non-purchasable seal evaluated deterministically against 5 public objective criteria ([docs/verified-agency-seal.md](docs/verified-agency-seal.md)) without altering `BarrioScore`, paired with `<openbarrio-verified-card>` running inside a closed Shadow DOM (`Referrer-Policy: no-referrer`, zero cookies, zero tracking).
* **Closed-RAG Explanation Copilot (Workers AI):** Generates plain-language dossier explanations strictly from numbered facts `[F1]..[Fn]` with mandatory sentence citations, localized `"No consta"` fallback, deterministic post-verifier rejecting ungrounded numbers or buy/rent/valuation advice, `(refcat, lang, question, methodologyVersion)` caching, dual kill switch (`COPILOT_ENABLED=false` default), and visible 5-language disclaimer.
* **Breaking Contract Cleanups (`docs/migration/v2.md`):** Removed legacy transitional `AuditScoreBreakdown` top-level aliases and positional `calculateBarrioScore()` overload; standardized `/api/v1/municipalities/*` errors to RFC 7807 `application/problem+json`.

### 00. Deep Territory: Pilot Urban Planning, Air Quality & Neutral Security Context (v1.7.0)
* **WFS/INSPIRE Urban Planning Pilot (`urban_planning.pmtiles` & D1):** Madrid Region (IDEM + Madrid Capital SIGMA) and Basque Country (GeoEuskadi Udalplan) zoning polygons covering **3.02%** of Spanish land area (`431/8,132` munis · `16.93%` tracts), surfaced in the `Planeamiento` map lens and dossier with mandatory *Ayuntamiento* statutory disclaimers and conditional `outOfOrdinanceStatus` (`-10` / `-20`). Regions outside the pilot report `out_of_coverage` honestly.
* **Non-Interpolated Air Quality (`station_point <= 15 km` + Optional CAMS `10x10 km`):** Official MITECO 783-station monitoring network covering **41.2%** of municipalities within `15 km` (no misleading distant interpolation), paired with optional informative-only Copernicus CAMS `0.1°` regional grids (`0` BarrioScore weight) in the `Salud` map lens and dossier.
* **Non-Stigmatizing Citizen Security Context (`0` Weight in BarrioScore `v2.2.0`):** Direct Ministerio del Interior SEC municipal series for all `431` municipalities `> 20,000` hab. (**5.30%** of munis · **62.32%** of tracts) plus contextual `provincial_rural_remainder` rates for rural towns `<= 20,000` hab., presented strictly in neutral `slate`/`sky` UI with multi-year trends, CCAA/national comparisons, zero map crime overlay, and explicit granularity disclaimers.

### 0a. Sustainability, Client-Side Processing & Open Transparency (v1.6.0)
* **100% Local Nota Simple PDF Analyzer (`/analizar-nota-simple` & Dossier):** Lazy-loaded `pdfjs-dist` parses registry PDFs exclusively inside browser RAM (zero server transmission, logs, or analytics), cross-checks registered surface and cadastral reference with Catastro, highlights encumbrances, and displays 5-language non-legal-advice disclaimers.
* **Lazy DuckDB-WASM & Open Data Explorer (`/datos-abiertos`):** On-demand single-threaded DuckDB-WASM queries ZSTD-compressed municipal Parquet partitions directly browser-to-R2 via HTTP Range (`0 KB` initial bundle / CWV impact), with CSV, JSON, and Parquet exports carrying per-column source and date provenance.
* **Public Transparency & Open Governance (`/transparencia`):** Dedicated 5-language view publishing configurable infrastructure cost placeholders, strict algorithmic neutrality policy, links to `/privacidad` and `/metodologia`, alongside `CONTRIBUTING.md`, `GOVERNANCE.md`, `.github/FUNDING.yml`, and generic grant templates in `docs/funding/`.

### 0. On-Site Decision Platform: Visit Mode PWA, Checklist, Profiles, GTFS Transit & Broadband (v1.5.0)
* **Offline Visit Mode PWA & Saved Dossiers:** Installable PWA (`manifest.webmanifest`, minimal `sw.js` `ob-shell-v2.0.0` with manual update toast) and IndexedDB dossier storage (`max 10` LRU) allowing offline on-site property visits with zero network calls and cleanly disabled certified PDF export offline.
* **Deterministic Visit Checklist & Decision Profiles (`v2.2.0`):** Zero-LLM on-site checklist (`generateVisitChecklist()`) combining 13 alert rules with `unverified_<layer>` prompts across all 16 sources plus Markdown/TXT/A4 print exports; 4 buyer/renter profiles (`family`, `investor`, `senior`, `renter`) with URL `?profile=` sync preserving immutable base BarrioScore.
* **GTFS/NAP Public Transit & SETELECO/CNMC Broadband:** Licensed GTFS stops (`transit_stops`), parametric walk legs (`4.5 km/h`, `1.25x`), and real partial-coverage percentages (`out_of_coverage` when incomplete), alongside SETELECO/CNMC FTTH/5G coverage (`broadband_coverage`) with mandatory granularity disclosure, broadband-only `BROADBAND_STALE_MAX_DAYS = 2190` historical exception, and 5-language `/privacidad` + `/estado-fuentes` transparency views.

### 0b. Trust, Typed Uncertainty, Ministerial Resilience & Public Methodology (v1.4.0)
* **Zero False Safety & Typed `LayerResult<T>`:** Official layers explicitly track `ok`, `stale`, `unavailable`, and `out_of_coverage`. Upstream failures or uncovered parcels never fabricate safe noise/flood defaults; missing critical `SICA`/`SNCZI` layers cap the global traffic light below green and flag unevaluated risks across Web, Certified PDF, Property Duel, and Extension.
* **BarrioScore v2.0.0 & Public Methodology (`/metodologia`):** Declarative typology weight tables and normative modifiers (`packages/core/src/scoring/weights.ts`) synchronized automatically with [docs/methodology/barrioscore.md](docs/methodology/barrioscore.md), plus weight renormalization across verified pillars (`<3/5` pillars triggers gray `UNCERTAIN`).
* **Ministerial Resilience & Live Source Status (`/estado-fuentes`):** Bounded retries/timeouts with per-isolate circuit breakers (`withResilience`), zero-write D1 `source_snapshots` (`0009_source_snapshots.sql`) serving verified snapshots up to 365 days, and public telemetry via `GET /api/v1/status/sources`.
* **Zero-Fetch Listing URL Channel & MV3 Remote Selectors:** Paste-URL resolution (`POST /api/v1/listing/resolve`) restricted to allowlisted portals with zero server fetching or storage ([docs/LISTING_URL_CHANNEL.md](docs/LISTING_URL_CHANNEL.md)), paired with validated JSON-only remote extension selectors (`GET /api/v1/extension/selectors`, `<= 32 KB`, bundled fallback).

### 1. Building Structural Health (ITE/IEE), 15-Minute City WalkScore & Seismic Hazard (v1.3.0)
* **Building Technical Inspection (ITE/IEE) Integration:** Municipal open data ingestion (Madrid, Barcelona, Euskadi, Valencia) cross-referenced with official Sede del Catastro construction years. Evaluates favorable/unfavorable outcomes, active structural defects, and statutory preventive alerts for buildings $\ge 50$ years in un-digitalized municipalities under RD-L 7/2015 art. 29.
* **15-Minute City Pedestrian Isochrones:** Client-side parametric isochrones in MapLibre GL generating 5-minute (375m), 10-minute (750m), and 15-minute (1125m) walking catchment zones with 1.25x urban tortuosity and multi-category civic amenities density analysis.
* **IGN NCSE-02 Seismic Hazard & Vulnerability:** Municipal basic seismic acceleration ($a_b$) mapping across all ~8,131 Spanish municipalities. Identifies pre-1994 unreinforced structural vulnerabilities in moderate-to-high risk zones ($a_b \ge 0.08g$).
* **Companion Extension & Dossier Parity:** Injected ITE status badges in real estate portals and dedicated interactive cards (`BuildingInspectionCard`, `PedestrianIsochronesCard`, `SeismicSafetyCard`) in the due diligence dossier with full 5-language translation.

### 2. Multi-Portal Expansion, Antifraud Infravivienda & Property Duel 2.0 (v1.2.0)
* **Expanded Portal Companion Widget:** Abstract `BasePortalAdapter` with unified Shadow DOM lifecycle across 5 top real estate portals: **Idealista**, **Fotocasa**, **Habitaclia**, **Pisos.com**, and **YaEncontre**.
* **Substandard Housing & Commercial Conversion Antifraud:** Algorithmic heuristic detecting non-residential Cadastral uses (`COMERCIAL`, `ALMACÉN`, `OFICINAS`) on ground floors or basements without cédula de habitabilidad or horizontal division. Penalizes BarrioScore by up to 25 points and alerts users to municipal fines up to €600,000.
* **Property Duel 2.0 — Multi-Property Matrix:** Multi-asset comparative matrix comparing up to 4 properties simultaneously (A: Cyan, B: Amber, C: Purple, D: Emerald) with 4-polygon SVG radar overlays, differential telemetry deltas, and shareable URL state persistence via `?compare=ref1,ref2,ref3,ref4`.
* **Playwright Synthetic Monitoring:** Automated weekly CI/CD workflow testing frozen canonical DOM snapshots of all 5 portals to catch selector breakage and anti-bot anomalies before they impact end-users.

### 3. Sovereign PMTiles Vector Streaming
All national administrative, demographic, and environmental layers are compiled into sovereign **PMTiles v3** vector archives hosted on Cloudflare R2:
* **`census_tracts.pmtiles` (85.3 MB):** All ~37,000 Spanish census sections with embedded household net revenue and municipal percentile ranks.
* **`floods.pmtiles` (556.5 MB):** All 28,021 official MITECO SNCZI flood hazard polygons across T=10, 50, 100, 500 return periods and Preferential Flow Zones (ZFP).
* **`noise.pmtiles` (150.4 MB):** All 40,011 strategic acoustic noise isochrones from MITECO SICA (airports, high-speed rail, highways, metropolitan agglomerations).

Served via HTTP Range requests with sub-15ms tile latency and zero external ministerial dependency.

### 4. Civic Micro-Tools & Programmatic SEO (v1.1.0)
* **High-Intent Standalone & Embeddable Micro-Tools:**
  * `/comprobar-metros-catastro`: Instant surface discrepancy check between listing m² and official Catastro OVC records with >15% legal alert threshold and overpayment estimate.
  * `/calculadora-alquiler-legal`: Statutory rent cap calculator under Ley 12/2023 por el Derecho a la Vivienda, evaluating Zonas Tensionadas, Gran Tenedor rules, and SERPAVI benchmarks.
  * `/simulador-itp-ibi`: Comprehensive regional ITP tax estimator across all 17 Autonomous Communities, reduced youth/family brackets, notary and registry fees (RD 1426/1989 and RD 1427/1989), and annual municipal IBI.
  * `?embed=true` mode: Minimalist responsive widget mode for easy iframe embedding in civic media and real estate platforms.
* **Programmatic Municipal & District SEO Engine:**
  * Dynamic municipal exploration pages (`/municipio/:slug`) for ~8,000 Spanish territories with aggregated INE ADRH household revenue, SERPAVI rental status, CTE DB-HS 6 radon hazard zones, and municipal BarrioScore.
  * National directory (`/municipios`) with real-time filtering and province search.
  * Structured JSON-LD Schema.org metadata (`AdministrativeArea`, `BreadcrumbList`, `Dataset`, `SoftwareApplication`, `FinancialProduct`) and automated canonical XML sitemaps.
* **Dynamic Edge OpenGraph Social Cards:**
  * High-contrast Obsidian `#0B1326` SVG social cards generated dynamically at the edge (`/api/v1/og/municipio/:slug` and `/api/v1/og/tool/:tool`) with live metric badges and administration seals.
* **Web-to-Extension Conversion CTA:**
  * Contextual in-content banners and non-intrusive floating sticky notification bar with automatic Chromium detection.

### 5. MapLibre Thematic Lenses & Progressive Executive Disclosure (v1.0.0)
* **Thematic Lenses Selector:** 6 specialized cartographic views centered atop the map (`Vida Urbana`, `Silencio`, `Riesgos Naturales`, `Planeamiento`, `Salud`, `Luz 3D`) with adaptive auto-activation based on property typology (e.g. rustic parcels automatically activate flood risk cartography).
* **3-Second Executive Summary:** Instant executive dossier signal with overall score, critical alert banners (surface discrepancy >15%, active flood zones, expired energy certificates under RD 390/2021), and 3 instant verdict pills before progressive disclosure of in-depth technical analysis.
* **Unified Sovereign Search:** Single unified search input with auto-detection of cadastral references and addresses, eliminating manual mode toggling.
* **Store-Ready Extension Bundle:** Zero-dependency packaging pipeline (`pnpm package:extension`) generating audited, verified `openbarrio-extension-v2.0.0.zip` ready for Chrome Web Store.
* **Dedicated Data Transparency Portal:** Independent `/fuentes-oficiales` route detailing compliance with Directive INSPIRE 2007/2/EC and Law 19/2013.

### 6. Urban 3D Extrusion & Solar Simulation
* **INSPIRE 3D Volumetric Extrusions:** Live rendering of cadastral parcels with true building heights and adjoining surrounding building context.
* **Dynamic Solar Shading HUD:** Real-time astronomical solar position calculation throughout the year with cast shadows onto facades to assess winter light exposure and thermal comfort.

### 7. Non-Residential Typology Adaptation
Diligent reports automatically adapt according to official Catastro usage typology (`PropertyTypology`):
* **`VACANT_PLOT` (*Solar Urbano*):** Evaluates development potential without penalizing lack of building antiquity, ITE, or residential energy certificates.
* **`INDUSTRIAL` (*Nave Industrial*):** Assesses logistics connectivity, RSCIEI fire standards, and environmental corridors without residential rent caps.
* **`RUSTIC` (*Finca Rústica*):** Emphasizes environmental preservation and hydrological safety while suppressing residential CapEx.
* **`COMMERCIAL` / `EQUIPMENT` / `RESIDENTIAL`:** Tailored metric benchmarks for every real estate asset class.

### 8. High-Performance Autonomous ETL Pipeline
* **GitHub Actions 4-Job Concurrency Matrix:** Independent parallel execution across `etl-ine-ign`, `etl-snczi-floods`, `etl-sica-noise`, and `etl-civic-cee`.
* **Adaptive Connection Pooling:** 6 concurrent worker threads with exponential backoff and randomized jitter (`0.5s - 2.5s`) for ministerial GeoServers.
* **Zero-Transfer No-Op Caching:** Inspects upstream `ETag`/`Last-Modified` against `data/etl_manifest.json` and skips redundant downloads when datasets are current.

---

## 🚀 Quick Start with Docker (Zero Host Pollution)

OpenBarrio adheres to a strict **Zero Host Pollution** policy: Node.js, pnpm, Python, or native databases do not need to be installed on your host machine. Everything runs containerized via **Docker Desktop**:

### 1. Launch the Stack
```bash
make docker-up
# or:
docker compose up -d
```

### 2. Available Local Endpoints
* **Web Dashboard:** [http://localhost:5173](http://localhost:5173) (React + MapLibre GL + Stitch Glassmorphic HUD)
* **REST API:** [http://localhost:3001](http://localhost:3001) (Hono Universal API)
* **OpenAPI / Swagger:** [http://localhost:3001/docs](http://localhost:3001/docs)

### 3. Running Containerized Tests & Linting
```bash
# Execute Vitest across all workspace projects (752/752 passing across 106 files):
make docker-test

# Run ESLint with zero warnings:
make docker-lint
```

---

## 📦 Monorepo Workspace Structure

```
openbarrio/
├── packages/
│   ├── core/           # Shared TypeScript schemas, TypeBox DTOs, scoring & typology models
│   └── etl/            # Autonomous DuckDB Spatial pipelines for INE, IGN, SNCZI & SICA
├── apps/
│   ├── api/            # Hono Universal API (Cloudflare Workers & Node.js) with OpenAPI docs
│   ├── web/            # React 19 + Vite web exploration dashboard and due diligence dossier
│   └── extension/      # Chrome Manifest V3 companion widget (Idealista, Fotocasa, Habitaclia, Pisos.com, YaEncontre)
├── data/               # Seed datasets, SQLite persistence and etl_manifest.json
├── scripts/            # Database initialization and quality gatekeeper scripts
├── .github/workflows/  # Automated CI/CD, SAST CodeQL, and 4-job ETL pipelines
├── docker-compose.yml  # Containerized development stack
└── pnpm-workspace.yaml # Monorepo workspace configuration
```

---

## 🛡️ Security & Governance
* See [SECURITY.md](file:///SECURITY.md) for vulnerability disclosure protocols, CodeQL SAST configuration, and supply chain governance.
* See [GOVERNANCE.md](file:///GOVERNANCE.md) and [CONTRIBUTING.md](file:///CONTRIBUTING.md) for open-source neutrality, funding, and contribution standards.
* See [AGENTS.md](file:///AGENTS.md) for universal agent and contributor guidelines.
* See [CHANGELOG.md](file:///CHANGELOG.md) for release version history.

---

## ⚖️ License
Licensed under the [Apache License, Version 2.0](file:///LICENSE).
