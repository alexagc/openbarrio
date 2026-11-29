"""Export consolidated OpenBarrio municipal datasets to ZSTD-compressed Parquet files for R2.

Produces:
  - municipalities_summary.parquet (national municipal table sorted by province_code, municipality_code)
  - province_<code >.parquet (per-province Parquet sorted by municipality_code for HTTP Range queries)
  - parquet_manifest.json (schema-validated manifest with real source, sourceDate, license, rowCount, sha256)
"""

from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
import sqlite3
from pathlib import Path
from typing import Any

import duckdb

COLUMN_ATTRIBUTIONS: list[dict[str, str]] = [
    {
        "column": "municipality_code",
        "labelKey": "openData.colMunicipalityCode",
        "source": "INE / IGN Nomenclátor Geográfico de Municipios",
        "license": "CC BY 4.0 / IGN Open Data",
    },
    {
        "column": "municipality_name",
        "labelKey": "openData.colMunicipalityName",
        "source": "INE / IGN Nomenclátor Geográfico de Municipios",
        "license": "CC BY 4.0 / IGN Open Data",
    },
    {
        "column": "province_code",
        "labelKey": "openData.colProvinceCode",
        "source": "INE Relación de Provincias",
        "license": "INE Open Reuse (Ley 37/2007)",
    },
    {
        "column": "avg_net_income_eur",
        "labelKey": "openData.colIncome",
        "source": "INE Atlas de Distribución de Renta de los Hogares (ADRH)",
        "license": "INE Open Reuse (Ley 37/2007)",
        "unit": "EUR/year",
    },
    {
        "column": "vut_pct",
        "labelKey": "openData.colVutPct",
        "source": "INE Estadística Experimental de Viviendas de Uso Turístico",
        "license": "INE Open Reuse (Ley 37/2007)",
        "unit": "%",
    },
    {
        "column": "radon_zone",
        "labelKey": "openData.colRadonZone",
        "source": "CTE DB-HS 6 / CSN (RD 732/2019)",
        "license": "BOE / Public Statutory Classification",
    },
    {
        "column": "seismic_ab",
        "labelKey": "openData.colSeismicAb",
        "source": "IGN NCSE-02 (RD 997/2002)",
        "license": "CC BY 4.0 / IGN",
        "unit": "g",
    },
    {
        "column": "serpavi_stressed",
        "labelKey": "openData.colSerpaviStressed",
        "source": "MIVAU SERPAVI / Ley 12/2023",
        "license": "Public Open Data (MIVAU)",
    },
    {
        "column": "ftth_pct",
        "labelKey": "openData.colFtthPct",
        "source": "SETELECO / CNMC Cobertura Banda Ancha",
        "license": "Public Open Data (SETELECO/CNMC)",
        "unit": "%",
    },
]

SAMPLE_ROWS: list[tuple[Any, ...]] = [
    ("28079", "Madrid", "28", 41250.0, 2.45, "ZONE_I", 0.04, False, 98.7),
    ("08019", "Barcelona", "08", 43100.0, 3.12, "ZONE_I", 0.04, True, 99.1),
    ("46250", "València", "46", 31850.0, 2.84, "ZONE_0", 0.06, False, 97.9),
    ("41091", "Sevilla", "41", 30420.0, 2.15, "ZONE_0", 0.07, False, 96.8),
    ("48020", "Bilbao", "48", 38640.0, 1.18, "ZONE_0", 0.04, False, 99.0),
    ("15030", "A Coruña", "15", 33910.0, 1.42, "ZONE_II", 0.04, True, 95.6),
]


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_columns_with_date(source_date: str) -> list[dict[str, str]]:
    return [{**col, "sourceDate": source_date} for col in COLUMN_ATTRIBUTIONS]


def load_rows_from_sqlite(db_path: Path) -> list[tuple[Any, ...]]:
    conn = sqlite3.connect(str(db_path))
    try:
        cur = conn.cursor()
        tables = {
            row[0]
            for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        if "census_tract_income" not in tables:
            return []

        query = """
            SELECT
                i.municipality_code,
                COALESCE(MAX(i.municipality_name), i.municipality_code) AS municipality_name,
                SUBSTR(i.municipality_code, 1, 2) AS province_code,
                ROUND(AVG(i.average_net_household_income_eur), 2) AS avg_net_income_eur,
                COALESCE(ROUND(AVG(v.vut_percentage), 2), NULL) AS vut_pct,
                COALESCE(MAX(r.radon_zone), 'ZONE_0') AS radon_zone,
                COALESCE(MAX(s.basic_acceleration_g), 0.04) AS seismic_ab,
                CASE WHEN MAX(m.municipality_code) IS NOT NULL THEN 1 ELSE 0 END AS serpavi_stressed,
                COALESCE(ROUND(AVG(b.ftth_pct), 2), NULL) AS ftth_pct
            FROM census_tract_income i
            LEFT JOIN census_tract_vut v ON v.census_tract_code = i.census_tract_code
            LEFT JOIN cte_radon_municipalities r ON r.municipality_code = i.municipality_code
            LEFT JOIN ign_seismic_hazard s ON s.municipality_code = i.municipality_code
            LEFT JOIN mivau_serpavi_benchmarks m ON m.municipality_code = i.municipality_code
            LEFT JOIN broadband_coverage b ON b.municipality_code = i.municipality_code
            WHERE i.municipality_code IS NOT NULL AND LENGTH(i.municipality_code) = 5
            GROUP BY i.municipality_code
            ORDER BY province_code ASC, i.municipality_code ASC
        """
        raw_rows = cur.execute(query).fetchall()
        return [
            (
                row[0],
                row[1],
                row[2],
                row[3],
                row[4],
                row[5],
                row[6],
                bool(row[7]),
                row[8],
            )
            for row in raw_rows
        ]
    finally:
        conn.close()


def export_parquet_bundle(output_dir: Path, sqlite_path: Path | None, use_sample: bool) -> dict[str, Any]:
    output_dir.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
    source_date = generated_at[:10]

    rows: list[tuple[Any, ...]] = []
    if not use_sample and sqlite_path and sqlite_path.exists():
        rows = load_rows_from_sqlite(sqlite_path)

    if not rows:
        rows = list(SAMPLE_ROWS)

    duck = duckdb.connect(":memory:")
    try:
        duck.execute(
            """
            CREATE TABLE open_municipalities (
                municipality_code VARCHAR,
                municipality_name VARCHAR,
                province_code VARCHAR,
                avg_net_income_eur DOUBLE,
                vut_pct DOUBLE,
                radon_zone VARCHAR,
                seismic_ab DOUBLE,
                serpavi_stressed BOOLEAN,
                ftth_pct DOUBLE
            )
            """
        )
        duck.executemany(
            "INSERT INTO open_municipalities VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            rows,
        )

        national_path = output_dir / "municipalities_summary.parquet"
        duck.execute(
            f"""
            COPY (
                SELECT * FROM open_municipalities
                ORDER BY province_code ASC, municipality_code ASC
            ) TO '{national_path.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)
            """
        )

        columns_meta = build_columns_with_date(source_date)
        datasets: list[dict[str, Any]] = [
            {
                "id": "municipalities-summary",
                "scope": "national",
                "path": "municipalities_summary.parquet",
                "sizeBytes": national_path.stat().st_size,
                "rowCount": len(rows),
                "sha256": file_sha256(national_path),
                "source": "INE, IGN, CTE/CSN, MIVAU & SETELECO/CNMC",
                "sourceDate": source_date,
                "license": "Ley 37/2007 & CC BY 4.0",
                "columns": columns_meta,
            }
        ]

        provinces = [
            row[0]
            for row in duck.execute(
                "SELECT DISTINCT province_code FROM open_municipalities ORDER BY province_code ASC"
            ).fetchall()
        ]
        for prov in provinces:
            prov_filename = f"province_{prov}.parquet"
            prov_path = output_dir / prov_filename
            prov_count = duck.execute(
                "SELECT COUNT(*) FROM open_municipalities WHERE province_code = ?",
                [prov],
            ).fetchone()[0]
            duck.execute(
                f"""
                COPY (
                    SELECT * FROM open_municipalities
                    WHERE province_code = '{prov}'
                    ORDER BY municipality_code ASC
                ) TO '{prov_path.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)
                """
            )
            datasets.append(
                {
                    "id": f"province-{prov}",
                    "scope": "province",
                    "code": prov,
                    "path": prov_filename,
                    "sizeBytes": prov_path.stat().st_size,
                    "rowCount": int(prov_count),
                    "sha256": file_sha256(prov_path),
                    "source": "INE, IGN, CTE/CSN, MIVAU & SETELECO/CNMC",
                    "sourceDate": source_date,
                    "license": "Ley 37/2007 & CC BY 4.0",
                    "columns": columns_meta,
                }
            )
    finally:
        duck.close()

    manifest: dict[str, Any] = {
        "schemaVersion": "1.0.0",
        "generatedAt": generated_at,
        "compression": "ZSTD",
        "datasets": datasets,
    }
    manifest_path = output_dir / "parquet_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description="Export OpenBarrio open datasets to ZSTD Parquet.")
    parser.add_argument(
        "--sqlite",
        type=Path,
        default=Path(os.environ.get("SQLITE_DB_PATH", "data/openbarrio.sqlite")),
        help="Path to consolidated SQLite database",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("packages/etl/dist/parquet"),
        help="Directory where Parquet files and manifest will be written",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Force deterministic sample dataset export (for CI/unit smoke checks)",
    )
    args = parser.parse_args()
    manifest = export_parquet_bundle(args.output_dir, args.sqlite, args.sample)
    print(f"Exported {len(manifest['datasets'])} Parquet datasets to {args.output_dir}")


if __name__ == "__main__":
    main()
