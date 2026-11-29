# Open-Data Grant Application Requirements Checklist

Use this checklist before submitting any public, European, or philanthropic open-data grant application. Verify every requirement directly against the target call's official rules (*bases reguladoras*).

## 1. Legal & Fiscal Eligibility
- [ ] Confirm eligible entity type (individual, non-profit association, foundation, university partner, or Open Collective fiscal host).
- [ ] Verify tax/registration certificates, NIF/CIF, and bank account ownership certificate if required.
- [ ] Confirm whether co-applicants or public-administration letters of support are allowed or beneficial.
- [ ] Check compatibility with existing grants (*minimis* / double-funding rules).

## 2. Open-Source & Open-Data Compliance
- [ ] Verify OSI-approved license (`LICENSE` -> Apache-2.0) is clearly visible in repository root and web footer.
- [ ] Verify datasets redistributed in R2/Parquet respect upstream licenses (e.g. CC BY 4.0, IGN/INE reuse terms, MITMS NAP GTFS allowlist in `docs/research/gtfs-nap-licensing.md`).
- [ ] Confirm `parquet_manifest.json` and `/datos-abiertos` expose `source`, `sourceDate`, and `license` for every variable.
- [ ] Ensure `GOVERNANCE.md` and `CONTRIBUTING.md` are published and up to date.

## 3. Privacy, Ethics & Neutrality
- [ ] Document zero-server-upload guarantees for private PDFs (*Nota Simple* local analyzer).
- [ ] Link `docs/privacy.md` (`/privacidad`) and `GOVERNANCE.md` neutrality pledge (`/transparencia`).
- [ ] Verify zero third-party ad trackers, zero paywalls, and non-commercial citizen access.

## 4. Technical & Accessibility Evidence
- [ ] Prepare recent CI test counts (`make docker-test`) and lint verification (`make docker-lint`).
- [ ] Include bundle/performance impact evidence (`docs/performance-v1.6.0.md`).
- [ ] Confirm 5-language coverage (`es`, `en`, `ca`, `gl`, `eu`) and keyboard/screen-reader accessibility.

## 5. Financial & Reporting Readiness
- [ ] Populate real infrastructure invoices/receipts in `/transparencia` (`VITE_TRANSPARENCY_CONFIG_JSON`) without estimates presented as actuals.
- [ ] Prepare verifiable impact metrics (privacy-preserving aggregate counts, dataset downloads, GitHub releases, test coverage) without collecting user PII.
- [ ] Verify reporting deadlines and open-access publication obligations required by the grantor.
