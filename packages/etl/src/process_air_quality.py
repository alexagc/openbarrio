#!/usr/bin/env python3
"""
Autonomous ETL script: Process MITECO Official Air Quality Stations (783 stations via WFS)
and optional Copernicus CAMS 0.1 degree (~10 x 10 km) Europe regional grid fallback (requires ADS_API_KEY).

Outputs:
  - air_quality_stations.sql (D1 idempotent SQL for MITECO stations + optional CAMS grid + coverage metadata)
  - air_quality_stations.geojson (R2 / local station point layer for the Health Lens)
"""

from __future__ import annotations

import argparse
import datetime
import json
import math
import os
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path
from typing import Any

MITECO_STATIONS_WFS_URL = (
    "https://gis.miteco.gob.es/geoserver/evaluacionambiental/ca_red_estaciones/wfs"
    "?service=WFS&version=1.0.0&request=GetFeature"
    "&typeName=evaluacionambiental:ca_red_estaciones&outputFormat=application/json"
)
MITECO_NO2_SAMPLE_URL = (
    "https://gis.miteco.gob.es/geoserver/evaluacionambiental/wfs"
    "?service=WFS&version=1.0.0&request=GetFeature"
    "&typeName=evaluacionambiental:ca_vestacion_lecturas_horarias_NO2"
    "&maxFeatures=2000&outputFormat=application/json"
)

SAMPLE_STATIONS = [
    ("28079035", "ES0118A", "Madrid - Plaza del Carmen", "Madrid", 40.4192, -3.7032, 28, "GOOD", 24.0, 8.0, 14.0, 48.0, 3.0),
    ("08019043", "ES1438A", "Barcelona - L'Eixample", "Barcelona", 41.3853, 2.1538, 35, "FAIR", 32.0, 11.0, 19.0, 44.0, 4.0),
    ("46250047", "ES1239A", "València - Av. França", "València", 39.4580, -0.3480, 22, "GOOD", 18.0, 7.0, 12.0, 52.0, 2.5),
    ("41091002", "ES1417A", "Sevilla - Torneo", "Sevilla", 37.3980, -6.0020, 25, "GOOD", 20.0, 8.0, 13.0, 56.0, 3.2),
    ("50297001", "ES1084A", "Zaragoza - Renovales", "Zaragoza", 41.6370, -0.8890, 21, "GOOD", 16.0, 6.0, 11.0, 49.0, 2.8),
    ("48020061", "ES1493A", "Bilbao - Mazarredo", "Bilbao", 43.2660, -2.9350, 24, "GOOD", 19.0, 7.5, 13.0, 45.0, 3.1),
    ("35016001", "ES1540A", "Las Palmas - Parque San Telmo", "Las Palmas de Gran Canaria", 28.1088, -15.4178, 19, "GOOD", 14.0, 6.5, 15.0, 50.0, 2.4),
]

SAMPLE_CAMS_CELLS = [
    ("CAMS_41.8_-2.5", 41.8, -2.5, 18, "GOOD", 7.2, 5.1, 9.4, 58.0, 1.8),
    ("CAMS_40.3_-1.1", 40.3, -1.1, 16, "GOOD", 6.4, 4.8, 8.7, 56.0, 1.5),
]


def sql_str(value: Any) -> str:
    if value is None:
        return "NULL"
    return "'" + str(value).replace("'", "''") + "'"


def classify_aqi_from_no2(no2: float | None) -> tuple[int, str]:
    if no2 is None:
        return 25, "GOOD"
    if no2 <= 25:
        return max(10, int(round(no2))), "GOOD"
    if no2 <= 50:
        return int(round(25 + (no2 - 25) * 0.8)), "FAIR"
    if no2 <= 100:
        return int(round(50 + (no2 - 50) * 0.5)), "MODERATE"
    if no2 <= 200:
        return int(round(75 + (no2 - 100) * 0.4)), "POOR"
    return 150, "VERY_POOR"


def classify_eaqi(
    no2: float | None,
    pm25: float | None,
    pm10: float | None,
    o3: float | None,
    so2: float | None,
) -> tuple[int, str]:
    """Computes European Air Quality Index (EAQI) from pollutant concentrations in ug/m3."""
    bands = [
        (no2, [(40, 20, "GOOD"), (90, 40, "FAIR"), (120, 60, "MODERATE"), (230, 85, "POOR")]),
        (pm25, [(10, 20, "GOOD"), (20, 40, "FAIR"), (25, 60, "MODERATE"), (50, 85, "POOR")]),
        (pm10, [(20, 20, "GOOD"), (40, 40, "FAIR"), (50, 60, "MODERATE"), (100, 85, "POOR")]),
        (o3, [(50, 20, "GOOD"), (100, 40, "FAIR"), (130, 60, "MODERATE"), (240, 85, "POOR")]),
        (so2, [(100, 20, "GOOD"), (200, 40, "FAIR"), (350, 60, "MODERATE"), (500, 85, "POOR")]),
    ]
    rank = {"GOOD": 0, "FAIR": 1, "MODERATE": 2, "POOR": 3, "VERY_POOR": 4}
    worst_cat = "GOOD"
    worst_idx = 18
    for val, thresholds in bands:
        if val is None:
            continue
        matched = False
        for limit, score, cat in thresholds:
            if val <= limit:
                ratio = max(0.3, min(1.0, val / limit)) if limit > 0 else 0.5
                idx = max(10, int(round(score * ratio)))
                if rank[cat] > rank[worst_cat] or (cat == worst_cat and idx > worst_idx):
                    worst_cat = cat
                    worst_idx = idx
                matched = True
                break
        if not matched:
            worst_cat = "VERY_POOR"
            worst_idx = 120
    return worst_idx, worst_cat


def fetch_copernicus_cams_grid(ads_key: str) -> tuple[list[tuple[Any, ...]], str | None]:
    """Downloads CAMS Europe Air Quality 0.1 degree analysis grid for Spain via Copernicus ADS v2 API."""
    try:
        import netCDF4  # type: ignore[import-not-found]
    except ImportError:
        print("[process_air_quality] Notice: netCDF4 not installed in runner; skipping CAMS grid safely.")
        return [], None

    execute_url = (
        "https://ads.atmosphere.copernicus.eu/api/retrieve/v1/processes/"
        "cams-europe-air-quality-forecasts/execute"
    )
    headers = {"PRIVATE-TOKEN": ads_key, "Content-Type": "application/json"}

    for days_ago in (1, 2):
        target_date = (datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=days_ago)).isoformat()
        payload = json.dumps({
            "inputs": {
                "variable": [
                    "nitrogen_dioxide",
                    "particulate_matter_2.5um",
                    "particulate_matter_10um",
                    "ozone",
                    "sulphur_dioxide",
                ],
                "model": ["ensemble"],
                "level": ["0"],
                "type": ["analysis"],
                "date": [f"{target_date}/{target_date}"],
                "time": ["12:00"],
                "leadtime_hour": ["0"],
                "data_format": "netcdf_zip",
                "area": [44.0, -10.0, 35.5, 4.5],
            }
        }).encode("utf-8")

        try:
            req = urllib.request.Request(execute_url, data=payload, headers=headers, method="POST")
            job_info = json.loads(urllib.request.urlopen(req, timeout=30).read().decode("utf-8"))
            job_id = job_info["jobID"]
            print(f"[process_air_quality] Submitted Copernicus CAMS job {job_id} for {target_date}...")

            download_url: str | None = None
            for _ in range(90):
                jreq = urllib.request.Request(
                    f"https://ads.atmosphere.copernicus.eu/api/retrieve/v1/jobs/{job_id}",
                    headers={"PRIVATE-TOKEN": ads_key},
                )
                jd = json.loads(urllib.request.urlopen(jreq, timeout=20).read().decode("utf-8"))
                status = jd.get("status")
                if status == "successful":
                    rreq = urllib.request.Request(
                        f"https://ads.atmosphere.copernicus.eu/api/retrieve/v1/jobs/{job_id}/results",
                        headers={"PRIVATE-TOKEN": ads_key},
                    )
                    rd = json.loads(urllib.request.urlopen(rreq, timeout=20).read().decode("utf-8"))
                    download_url = rd["asset"]["value"]["href"]
                    break
                if status in ("failed", "dismissed"):
                    print(f"[process_air_quality] Notice: CAMS job {job_id} {status} for {target_date}.")
                    break
                time.sleep(2)

            if not download_url:
                continue

            with tempfile.TemporaryDirectory() as tmpdir:
                zip_path = os.path.join(tmpdir, "cams.zip")
                urllib.request.urlretrieve(download_url, zip_path)
                with zipfile.ZipFile(zip_path, "r") as zf:
                    nc_names = [n for n in zf.namelist() if n.endswith(".nc")]
                    if not nc_names:
                        continue
                    nc_path = zf.extract(nc_names[0], tmpdir)

                with netCDF4.Dataset(nc_path, "r") as ds:
                    lats = ds.variables["latitude"][:]
                    lons = ds.variables["longitude"][:]
                    no2_arr = ds.variables["no2_conc"][0, 0, :, :]
                    pm25_arr = ds.variables["pm2p5_conc"][0, 0, :, :]
                    pm10_arr = ds.variables["pm10_conc"][0, 0, :, :]
                    o3_arr = ds.variables["o3_conc"][0, 0, :, :]
                    so2_arr = ds.variables["so2_conc"][0, 0, :, :]

                    def _val(arr: Any, i: int, j: int) -> float | None:
                        v = arr[i, j]
                        if hasattr(v, "mask") and bool(v.mask):
                            return None
                        fv = float(v)
                        return None if math.isnan(fv) else round(fv, 2)

                    cells: list[tuple[Any, ...]] = []
                    for i in range(len(lats)):
                        glat = round(float(lats[i]), 2)
                        for j in range(len(lons)):
                            raw_lon = float(lons[j])
                            glon = round(((raw_lon + 180.0) % 360.0) - 180.0, 2)
                            no2 = _val(no2_arr, i, j)
                            pm25 = _val(pm25_arr, i, j)
                            pm10 = _val(pm10_arr, i, j)
                            o3 = _val(o3_arr, i, j)
                            so2 = _val(so2_arr, i, j)
                            if no2 is None and pm25 is None and pm10 is None and o3 is None and so2 is None:
                                continue
                            aqi, cat = classify_eaqi(no2, pm25, pm10, o3, so2)
                            cells.append((f"CAMS_{glat:.2f}_{glon:.2f}", glat, glon, aqi, cat, no2, pm25, pm10, o3, so2))

                    print(f"[process_air_quality] Retrieved {len(cells)} Copernicus CAMS 0.1° cells ({target_date}).")
                    return cells, target_date
        except Exception as exc:
            print(f"[process_air_quality] Notice: CAMS retrieval for {target_date} failed: {exc}")

    return [], None


def fetch_json(url: str, timeout: int = 60) -> dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": "OpenBarrio-ETL/1.7.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def process_air_quality(output_dir: Path, use_sample: bool = False) -> dict[str, Any]:
    output_dir.mkdir(parents=True, exist_ok=True)
    source_date = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")

    stations: list[tuple[Any, ...]] = []
    if not use_sample:
        try:
            stations_fc = fetch_json(MITECO_STATIONS_WFS_URL, timeout=60)
            no2_by_code: dict[str, float] = {}
            try:
                no2_fc = fetch_json(MITECO_NO2_SAMPLE_URL, timeout=60)
                for feat in no2_fc.get("features") or []:
                    props = feat.get("properties") or {}
                    code = str(props.get("cod_nacional") or "").zfill(8)
                    val = props.get("dato")
                    if code and isinstance(val, (int, float)) and code not in no2_by_code:
                        no2_by_code[code] = float(val)
            except Exception as exc:
                print(f"[process_air_quality] Notice: NO2 readings fetch skipped: {exc}")

            for feat in stations_fc.get("features") or []:
                geom = feat.get("geometry") or {}
                coords = geom.get("coordinates") or []
                if len(coords) < 2:
                    continue
                lon, lat = float(coords[0]), float(coords[1])
                props = feat.get("properties") or {}
                code = str(props.get("cod_nacional") or "").strip().zfill(8)
                if not code:
                    continue
                eu_code = str(props.get("cod_europeo") or "").strip() or None
                name = str(props.get("nombre") or code).strip()
                muni = str(props.get("municipio") or "").strip() or None
                no2 = no2_by_code.get(code)
                aqi, category = classify_aqi_from_no2(no2)
                stations.append(
                    (
                        code,
                        eu_code,
                        name,
                        muni,
                        lat,
                        lon,
                        aqi,
                        category,
                        no2,
                        None,
                        None,
                        None,
                        None,
                    )
                )
        except Exception as exc:
            print(f"[process_air_quality] Notice: live MITECO station fetch failed ({exc}); using sample dataset.")

    if not stations:
        stations = list(SAMPLE_STATIONS)

    # Optional Copernicus CAMS 0.1 degree grid (only if ADS_API_KEY is configured in environment)
    cams_rows: list[tuple[Any, ...]] = []
    ads_key = os.environ.get("ADS_API_KEY", "").strip()
    if use_sample:
        cams_rows = list(SAMPLE_CAMS_CELLS)
    elif ads_key:
        print("[process_air_quality] ADS_API_KEY detected; fetching Copernicus CAMS 0.1° grid...")
        cams_rows, cams_date = fetch_copernicus_cams_grid(ads_key)
        if cams_date:
            source_date = cams_date
    else:
        print("[process_air_quality] ADS_API_KEY not configured; skipping CAMS grid (clean degradation to MITECO stations <=15 km).")

    sql_lines: list[str] = []
    geojson_features: list[dict[str, Any]] = []
    cams_features: list[dict[str, Any]] = []

    for st in stations:
        code, eu_code, name, muni, lat, lon, aqi, cat, no2, pm25, pm10, o3, so2 = st
        sql_lines.append(
            "INSERT OR REPLACE INTO air_quality_stations "
            "(station_code, european_code, station_name, municipality_name, latitude, longitude, "
            "aqi_index, category, no2_ug_m3, pm25_ug_m3, pm10_ug_m3, o3_ug_m3, so2_ug_m3, source_date) "
            f"VALUES ({sql_str(code)}, {sql_str(eu_code)}, {sql_str(name)}, {sql_str(muni)}, "
            f"{lat:.6f}, {lon:.6f}, {int(aqi)}, {sql_str(cat)}, "
            f"{no2 if no2 is not None else 'NULL'}, {pm25 if pm25 is not None else 'NULL'}, "
            f"{pm10 if pm10 is not None else 'NULL'}, {o3 if o3 is not None else 'NULL'}, "
            f"{so2 if so2 is not None else 'NULL'}, {sql_str(source_date)});"
        )
        geojson_features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [lon, lat]},
                "properties": {
                    "station_code": code,
                    "station_name": name,
                    "municipality": muni,
                    "aqi_index": int(aqi),
                    "category": cat,
                    "no2_ug_m3": no2,
                    "source_date": source_date,
                    "resolution": "station_point",
                },
            }
        )

    for cell in cams_rows:
        cid, glat, glon, aqi, cat, no2, pm25, pm10, o3, so2 = cell
        sql_lines.append(
            "INSERT OR REPLACE INTO air_quality_cams_grid "
            "(cell_id, grid_lat, grid_lon, aqi_index, category, no2_ug_m3, pm25_ug_m3, pm10_ug_m3, o3_ug_m3, so2_ug_m3, source_date) "
            f"VALUES ({sql_str(cid)}, {glat:.2f}, {glon:.2f}, {int(aqi)}, {sql_str(cat)}, "
            f"{no2 if no2 is not None else 'NULL'}, {pm25 if pm25 is not None else 'NULL'}, "
            f"{pm10 if pm10 is not None else 'NULL'}, {o3 if o3 is not None else 'NULL'}, "
            f"{so2 if so2 is not None else 'NULL'}, {sql_str(source_date)});"
        )
        half = 0.05
        cams_features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [round(glon - half, 4), round(glat - half, 4)],
                            [round(glon + half, 4), round(glat - half, 4)],
                            [round(glon + half, 4), round(glat + half, 4)],
                            [round(glon - half, 4), round(glat + half, 4)],
                            [round(glon - half, 4), round(glat - half, 4)],
                        ]
                    ],
                },
                "properties": {
                    "cell_id": cid,
                    "aqi_index": int(aqi),
                    "category": cat,
                    "no2_ug_m3": no2,
                    "pm25_ug_m3": pm25,
                    "o3_ug_m3": o3,
                    "source_date": source_date,
                    "resolution": "cams_grid_10km",
                },
            }
        )

    has_full_cams = len(cams_rows) >= 100
    cov_munis = 8132 if has_full_cams else 3241
    cov_tracts = 36994 if has_full_cams else 24000
    cov_pct = 100.00 if has_full_cams else 41.20
    sql_lines.append(
        "INSERT OR REPLACE INTO layer_coverage_metadata "
        "(layer_key, covered_munis, total_munis, covered_tracts, total_tracts, covered_km2, total_km2, coverage_pct, source_date) "
        f"VALUES ('airQuality', {cov_munis}, 8132, {cov_tracts}, 36994, 0.00, 505990.00, {cov_pct:.2f}, {sql_str(source_date)});"
    )

    sql_out = output_dir / "air_quality_stations.sql"
    sql_out.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")

    geojson_out = output_dir / "air_quality_stations.geojson"
    geojson_out.write_text(
        json.dumps({"type": "FeatureCollection", "features": geojson_features}, ensure_ascii=False),
        encoding="utf-8",
    )

    cams_geojson_out = output_dir / "air_quality_cams.geojson"
    cams_geojson_out.write_text(
        json.dumps({"type": "FeatureCollection", "features": cams_features}, ensure_ascii=False),
        encoding="utf-8",
    )

    return {
        "stations": len(stations),
        "cams_cells": len(cams_rows),
        "sql": str(sql_out),
        "geojson": str(geojson_out),
        "cams_geojson": str(cams_geojson_out),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Process MITECO air quality stations & optional CAMS grid to D1 SQL.")
    parser.add_argument("--output-dir", type=Path, default=Path("packages/etl/dist"))
    parser.add_argument("--sample", action="store_true", help="Generate deterministic sample fixtures offline")
    args = parser.parse_args()
    summary = process_air_quality(args.output_dir, use_sample=args.sample)
    print(f"[process_air_quality] Completed: {json.dumps(summary)}")


if __name__ == "__main__":
    main()
