# OpenBarrio Verified Agency Seal Criteria (`v1.0.0`)

- **Version:** `1.0.0` (introduced in OpenBarrio `v2.0.0`)
- **Implementation:** `packages/core/src/types/verified-card.ts` (`evaluateAgencyVerificationSeal`)
- **Public View:** `/ficha/:refcat` (`es`), `/verified-card/:refcat` (`en`), `/fitxa/:refcat` (`ca`), `/gl/ficha/:refcat` (`gl`), `/fitxa-egiaztatua/:refcat` (`eu`)
- **Embeddable Widget:** `GET /api/v1/widget/verified-card.js` (`<openbarrio-verified-card>`)

---

## 1. Non-Purchasable Civic Principle

The **"Ficha Verificada OpenBarrio"** seal **cannot be bought, sponsored, or requested via commercial agreements**. It is computed deterministically in real time from official Spanish public registries without altering `BarrioScore` or concealing environmental, structural, or legal risks.

---

## 2. The 5 Objective Public Criteria

A property earns `sealStatus: 'VERIFIED'` (`sealEarned: true`) **if and only if** all 5 criteria pass:

1. **Cadastral Surface Tolerance (`cadastral_surface_match`):**
   - Official built surface in Sede del Catastro (`OVC`) must be > 0 m².
   - When an advertised surface (`declaredSurfaceM2`) is supplied, relative deviation must satisfy `|declared - official| / official <= 15%` (Spanish Supreme Court *exceso/defecto de cabida* threshold; RD Leg. 1/2004).
2. **Residential Use Integrity (`residential_use_integrity`):**
   - Official cadastral use must be residential-compatible with **no** `HIGH` substandard commercial-to-residential alert (`detectSubstandardHousingAlert`), and declared use cannot present a non-residential unit as residential.
3. **Valid Non-Expired Energy Performance Certificate (`valid_energy_certificate`):**
   - An official (non-estimated) regional Energy Performance Certificate (`CEE`) must exist and **not** be expired under **Real Decreto 390/2021**.
4. **Ley 12/2023 Stressed Zone & SERPAVI Rental Disclosure (`stressed_zone_rent_disclosure`):**
   - For rental listings (`isRental=true`) located inside a declared **Zona Tensionada** (Ley 12/2023), the listing must disclose the official MIVAU SERPAVI rental reference range (`disclosedSerpaviRange=true`). Marked `not_applicable` outside stressed zones or for sale listings.
5. **Immutable Link to Full Official Dossier (`immutable_dossier_link`):**
   - Every verified card exposes a direct, unmodified link to the complete OpenBarrio audit dossier (`/informe/:refcat`) showing all 16 official layers and risks.

---

## 3. Zero-Tracking Closed Shadow DOM Widget

Agencies and civic portals may embed `<openbarrio-verified-card>` using:
```html
<script src="https://api.openbarrio.org/api/v1/widget/verified-card.js" defer referrerpolicy="no-referrer"></script>
<openbarrio-verified-card refcat="9872023VH5797S0001WX"></openbarrio-verified-card>
```

Privacy & security guarantees:
- **Closed Shadow DOM** (`attachShadow({ mode: 'closed' })`) prevents host-page CSS leakage and script tampering.
- **Zero tracking:** sets no cookies, writes nothing to `localStorage`/`sessionStorage`, sends `credentials: 'omit'` and `Referrer-Policy: no-referrer`, and emits zero telemetry beacons.
- **Safe DOM rendering:** uses `document.createElement` + `textContent` exclusively (no `innerHTML` with API strings).
