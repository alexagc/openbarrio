# OpenBarrio Governance & Neutrality Charter

## 1. Mission & Non-Profit Commitment

OpenBarrio is an open-source civic-tech platform licensed under the **Apache License 2.0** (`LICENSE`). Its purpose is to make official Spanish public-sector real estate, environmental, demographic, and urban-planning data accessible and understandable for citizens, tenants, homebuyers, journalists, and researchers.

Citizens never pay to use OpenBarrio.

## 2. Algorithmic Neutrality & Conflict-of-Interest Policy

- **No Pay-to-Play:** No donation, grant, sponsorship, or institutional partnership may ever alter `BarrioScore`, property risk verdicts, traffic-light thresholds, or search visibility.
- **Public Methodology:** All scoring weights, modifiers, and data uncertainty rules are open-source in `packages/core/src/scoring/` and documented in `docs/methodology/`.
- **Data Provenance:** Every territorial indicator must cite its official public administration source and publication/verification date. Missing or out-of-coverage data is surfaced explicitly (`unavailable` / `out_of_coverage`), never fabricated.

## 3. Project Decision Model

- **Maintainer Stewardship:** Currently maintained under a benevolent-maintainer model led by the project founder (`@alexcg1`), with open review via GitHub Issues and Pull Requests.
- **Consensus & Transparency:** Breaking changes to `BarrioScore` methodology, privacy guarantees, or open-data contracts require:
  1. A public issue/PR describing the rationale and official statutory or statistical source.
  2. Passing automated CI tests (including `methodology-doc-sync.test.ts`, `privacy-doc-sync.test.ts`, and `make docker-lint`).
  3. Documentation updates in `docs/` and `CHANGELOG.md`.

## 4. Funding & Infrastructure Transparency

- Voluntary donations (e.g., GitHub Sponsors or Open Collective) and public/philanthropic open-data grants are used strictly to cover domain registration, edge hosting/storage, and maintenance.
- Infrastructure costs and active funding channels are published on `/transparencia` (`/transparency`).
- Security issues are handled under `SECURITY.md`.
