# Generic Open-Data & Civic-Tech Grant Application Template

> **Disclaimer:** This document is a **reusable generic template** for public-sector, academic, or philanthropic open-data grants. It does **not** assert that any specific grant call is currently open or verify external deadlines. Fill in all `[PLACEHOLDER]` fields and verify the target call's official rules before submitting.

---

## 1. Project Identification

- **Project Name:** OpenBarrio
- **Repository:** `https://github.com/alexcg1/openbarrio` (Apache-2.0 License)
- **Public Demo / Portal:** `[PLACEHOLDER: https://openbarrio.org]`
- **Applicant / Fiscal Host:** `[PLACEHOLDER: Legal Name / Association / Open Collective Fiscal Host]`
- **Contact Email:** `[PLACEHOLDER: contact@example.org]`
- **Target Grant Call:** `[PLACEHOLDER: Call Name, Granting Body, Reference Code, Deadline]`

## 2. Executive Summary (Problem & Public Interest)

Housing transactions and rentals in Spain suffer from severe information asymmetry: citizens must navigate fragmented public portals (Catastro, INE, MITECO, MIVAU, municipal ITE registries, and Land Registry *Notas Simples*) while commercial portals emphasize marketing metrics over statutory risks (acoustic noise, flood hazard, energy compliance, substandard commercial-to-residential conversions, and stressed rent caps).

**OpenBarrio** aggregates, normalizes, and explains official public-sector open data free of charge, in 5 languages (`es`, `en`, `ca`, `gl`, `eu`), with zero ads, zero paywalls, and strict privacy-by-design.

## 3. Alignment with Open-Data & Reusability Frameworks

- **Spanish & EU Open Data Standards:** Implements Directive (EU) 2019/1024 (Open Data), Spanish Law 37/2007 on reuse of public-sector information, and INSPIRE Directive 2007/2/CE.
- **Verifiable Data Provenance:** Every dataset cites its official source, statistical year/date, and license (`INE ADRH`, `Sede Electrónica del Catastro`, `MITECO SICA & SNCZI`, `MIVAU SERPAVI`, `IGN NCSE-02`, `CTE DB-HS 6`, `MITMS NAP GTFS`, `SETELECO/CNMC`).
- **Open Research & Journalism Layer:** Publishes ZSTD-compressed Apache Parquet partitions queried directly in-browser via lazy DuckDB-WASM over HTTP Range requests, enabling CSV/JSON/Parquet downloads without proprietary lock-in.

## 4. Privacy-by-Design & Citizen Protection

- **100% Local Document Analysis:** Sensitive citizen PDFs (such as *Notas Simples*) are parsed exclusively inside browser RAM (`pdfjs-dist`), never transmitted to servers, logs, or analytics.
- **Cookie-Free / Zero-PII Telemetry:** Optional aggregate counters contain zero personal identifiers, zero IP storage, and zero cadastral references.
- **Strict Neutrality:** Audited governance (`GOVERNANCE.md`) guarantees that no sponsorship or donation influences scoring algorithms (`BarrioScore`).

## 5. Work Plan & Milestones (`[PLACEHOLDER: Duration, e.g. 6–12 months]`)

| Milestone | Deliverable | Success Metric (Verifiable) | Timeline |
| :--- | :--- | :--- | :--- |
| M1 | `[PLACEHOLDER: Autonomous ETL & Parquet expansion]` | `[PLACEHOLDER: e.g. 100% municipalities updated + manifest SHA-256]` | `[PLACEHOLDER: Months 1–3]` |
| M2 | `[PLACEHOLDER: Regional open registry connectors]` | `[PLACEHOLDER: e.g. N new municipal ITE/CEE open sources]` | `[PLACEHOLDER: Months 4–6]` |
| M3 | `[PLACEHOLDER: Accessibility, journalism & civic guides]` | `[PLACEHOLDER: WCAG AA audit + 5-lang documentation]` | `[PLACEHOLDER: Months 7–9]` |

## 6. Requested Budget Breakdown (`[PLACEHOLDER: Total EUR]`)

| Category | Description | Justification | Requested Amount (EUR) |
| :--- | :--- | :--- | :--- |
| Edge Infrastructure | Hosting, D1, R2 storage, domain | Keeps citizen & researcher access free | `[PLACEHOLDER: EUR]` |
| Data Engineering & ETL | Pipeline maintenance & new open datasets | Quarterly updates & integrity checks | `[PLACEHOLDER: EUR]` |
| Accessibility & Localization | 5-language review & WCAG improvements | Equal access across Spain's co-official languages | `[PLACEHOLDER: EUR]` |
| **Total** | | | **`[PLACEHOLDER: EUR]`** |

## 7. Sustainability Beyond the Grant

OpenBarrio's edge-first architecture (static Pages + Cloudflare D1/R2 direct Range streaming + client-side DuckDB-WASM/PDF.js) minimizes recurring compute costs. All code, ETL scripts, and schemas remain permanently open-source under Apache-2.0.
