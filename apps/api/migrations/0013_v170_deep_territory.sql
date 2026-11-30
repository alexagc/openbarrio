-- Cloudflare D1 Migration 0013: v1.7.0 Deep Territory Layers
-- 1. Madrid & Euskadi Urban Planning Pilot Spatial Zones (companion lookup to urban_planning.pmtiles in R2)
CREATE TABLE IF NOT EXISTS urban_planning_zones (
  zone_id TEXT PRIMARY KEY,
  pilot_region TEXT NOT NULL,                 -- 'MADRID' | 'EUSKADI'
  municipality_code TEXT NOT NULL,            -- 5-digit INE municipality code
  land_classification TEXT NOT NULL,          -- 'URBAN_CONSOLIDATED' | 'URBAN_UNCONSOLIDATED' | 'DEVELOPABLE' | 'RUSTIC_PROTECTED' | 'RUSTIC_COMMON' | 'UNKNOWN'
  raw_classification TEXT NOT NULL,
  zoning_code TEXT,
  ordinance_label TEXT,
  is_protected INTEGER NOT NULL DEFAULT 0,
  out_of_ordinance TEXT,                      -- 'CONFORMING' | 'OUT_OF_ORDINANCE' | 'PARTIAL' | NULL (only if explicitly present in official source)
  min_lat REAL NOT NULL,
  max_lat REAL NOT NULL,
  min_lon REAL NOT NULL,
  max_lon REAL NOT NULL,
  centroid_lat REAL NOT NULL,
  centroid_lon REAL NOT NULL,
  source_dataset TEXT NOT NULL,
  source_date TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_up_zones_muni ON urban_planning_zones(municipality_code);
CREATE INDEX IF NOT EXISTS idx_up_zones_bbox ON urban_planning_zones(min_lat, max_lat, min_lon, max_lon);

-- 2. Ministerio del Interior SEC Municipal Security (>20,000 inhabitants)
CREATE TABLE IF NOT EXISTS municipal_security_stats (
  municipality_code TEXT PRIMARY KEY,
  municipality_name TEXT NOT NULL,
  province_code TEXT NOT NULL,
  province_name TEXT NOT NULL,
  ccaa_name TEXT NOT NULL,
  population_ref INTEGER NOT NULL,
  period_label TEXT NOT NULL,
  source_date TEXT NOT NULL,
  total_offenses_per_1000 REAL NOT NULL,
  conventional_per_1000 REAL NOT NULL,
  home_burglaries_per_1000 REAL NOT NULL,
  yoy_change_pct REAL NOT NULL,
  ccaa_rate_per_1000 REAL NOT NULL,
  national_rate_per_1000 REAL NOT NULL,
  series_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_sec_muni_prov ON municipal_security_stats(province_code);

-- 3. Ministerio del Interior SEC Provincial Remainder (<=20,000 inhabitants)
CREATE TABLE IF NOT EXISTS provincial_rural_security_stats (
  province_code TEXT PRIMARY KEY,
  province_name TEXT NOT NULL,
  ccaa_name TEXT NOT NULL,
  population_ref INTEGER NOT NULL,
  period_label TEXT NOT NULL,
  source_date TEXT NOT NULL,
  total_offenses_per_1000 REAL NOT NULL,
  conventional_per_1000 REAL NOT NULL,
  home_burglaries_per_1000 REAL NOT NULL,
  yoy_change_pct REAL NOT NULL,
  ccaa_rate_per_1000 REAL NOT NULL,
  national_rate_per_1000 REAL NOT NULL,
  series_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

-- 4. MITECO Official Air Quality Stations (783 stations nationwide, <=15 km representativeness)
CREATE TABLE IF NOT EXISTS air_quality_stations (
  station_code TEXT PRIMARY KEY,
  european_code TEXT,
  station_name TEXT NOT NULL,
  municipality_name TEXT,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  aqi_index INTEGER NOT NULL,
  category TEXT NOT NULL,                     -- 'GOOD' | 'FAIR' | 'MODERATE' | 'POOR' | 'VERY_POOR'
  no2_ug_m3 REAL,
  pm25_ug_m3 REAL,
  pm10_ug_m3 REAL,
  o3_ug_m3 REAL,
  so2_ug_m3 REAL,
  source_date TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_aq_stations_coords ON air_quality_stations(latitude, longitude);

-- 5. Copernicus CAMS 0.1 degree (~10 x 10 km) Regional Air Quality Grid (informative rural fallback)
CREATE TABLE IF NOT EXISTS air_quality_cams_grid (
  cell_id TEXT PRIMARY KEY,
  grid_lat REAL NOT NULL,
  grid_lon REAL NOT NULL,
  aqi_index INTEGER NOT NULL,
  category TEXT NOT NULL,
  no2_ug_m3 REAL,
  pm25_ug_m3 REAL,
  pm10_ug_m3 REAL,
  o3_ug_m3 REAL,
  so2_ug_m3 REAL,
  source_date TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_aq_cams_coords ON air_quality_cams_grid(grid_lat, grid_lon);

-- 6. Real Measured Layer Coverage Telemetry Metadata
CREATE TABLE IF NOT EXISTS layer_coverage_metadata (
  layer_key TEXT PRIMARY KEY,
  covered_munis INTEGER NOT NULL,
  total_munis INTEGER NOT NULL,
  covered_tracts INTEGER NOT NULL,
  total_tracts INTEGER NOT NULL,
  covered_km2 REAL NOT NULL,
  total_km2 REAL NOT NULL,
  coverage_pct REAL NOT NULL,
  source_date TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
