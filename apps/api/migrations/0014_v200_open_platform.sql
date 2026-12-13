-- Cloudflare D1 Migration 0014: OpenBarrio v2.0.0 Open Platform
-- 1. Precomputed Municipal Observatory Aggregates (strictly from official open datasets; never cadastral_cache)
CREATE TABLE IF NOT EXISTS municipal_observatory_aggregates (
  municipality_code TEXT PRIMARY KEY,
  municipality_name TEXT NOT NULL,
  province_code TEXT NOT NULL,
  province_name TEXT NOT NULL,
  autonomous_community TEXT NOT NULL,
  ite_total_records INTEGER NOT NULL DEFAULT 0,
  ite_overdue_or_unfavorable_count INTEGER NOT NULL DEFAULT 0,
  ite_preventive_age_alert_count INTEGER NOT NULL DEFAULT 0,
  ite_coverage_pct REAL NOT NULL DEFAULT 0,
  ite_source_name TEXT NOT NULL DEFAULT 'Pending municipal ITE/IEE registry',
  ite_source_date TEXT NOT NULL DEFAULT '2026-12-13',
  substandard_total_records INTEGER NOT NULL DEFAULT 0,
  substandard_signal_count INTEGER NOT NULL DEFAULT 0,
  substandard_coverage_pct REAL NOT NULL DEFAULT 0,
  substandard_source_name TEXT NOT NULL DEFAULT 'Pending official municipal registry',
  substandard_source_date TEXT NOT NULL DEFAULT '2026-12-13',
  is_stressed_market INTEGER NOT NULL DEFAULT 0,
  serpavi_median_eur_m2 REAL,
  serpavi_source_date TEXT NOT NULL DEFAULT '2026-10-01',
  stressed_zone_coverage_pct REAL NOT NULL DEFAULT 100,
  centroid_lat REAL,
  centroid_lon REAL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE INDEX IF NOT EXISTS idx_obs_prov ON municipal_observatory_aggregates(province_code);
CREATE INDEX IF NOT EXISTS idx_obs_stressed ON municipal_observatory_aggregates(is_stressed_market);

-- 2. Runtime Feature Flags (instant operational kill switches without redeploy)
CREATE TABLE IF NOT EXISTS runtime_feature_flags (
  flag_key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

INSERT OR IGNORE INTO runtime_feature_flags (flag_key, enabled)
VALUES ('copilot_enabled', 0);

-- 3. Verified Copilot Explanation Cache (keyed by refcat + lang + question hash + methodology)
CREATE TABLE IF NOT EXISTS copilot_explanation_cache (
  cache_key TEXT PRIMARY KEY,
  refcat TEXT NOT NULL,
  lang TEXT NOT NULL,
  methodology_version TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_copilot_cache_refcat ON copilot_explanation_cache(refcat);
CREATE INDEX IF NOT EXISTS idx_copilot_cache_expires ON copilot_explanation_cache(expires_at);
