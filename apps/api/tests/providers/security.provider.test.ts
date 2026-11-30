import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it, expect } from 'vitest';
import {
  D1SecurityProvider,
  MockSecurityProvider,
} from '../../src/providers/security.provider.js';
import { wrapSqliteAsD1 } from '../../src/db/sqlite-d1-adapter.js';

describe('Citizen Security Provider (Ministerio del Interior SEC)', () => {
  it('returns ok municipal data for >20,000 hab. municipalities in D1', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const migPath = path.resolve(process.cwd(), 'migrations/0013_v170_deep_territory.sql');
    sqlite.exec(fs.readFileSync(migPath, 'utf8'));
    sqlite
      .prepare(
        `INSERT INTO municipal_security_stats
         (municipality_code, municipality_name, province_code, province_name, ccaa_name, population_ref, period_label, source_date, total_offenses_per_1000, conventional_per_1000, home_burglaries_per_1000, yoy_change_pct, ccaa_rate_per_1000, national_rate_per_1000, series_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        '28079',
        'Madrid',
        '28',
        'Madrid',
        'Comunidad de Madrid',
        3416771,
        '2026-Q2 (Jan-Jun)',
        '2026-11-20',
        31.4,
        24.8,
        0.72,
        -1.8,
        29.2,
        25.6,
        JSON.stringify([{ period: '2025', totalOffensesPer1000Hab: 61.9 }])
      );

    const provider = new D1SecurityProvider({
      db: wrapSqliteAsD1(sqlite),
      now: () => new Date('2026-11-30T00:00:00Z'),
    });

    const res = await provider.getSecurityData('28079', '28');
    expect(res.status).toBe('ok');
    expect(res.coveragePct).toBeCloseTo(5.3, 2);
    expect(res.data?.granularity).toBe('municipality');
    expect(res.data?.informativeOnly).toBe(true);
    expect(res.data?.yoyChangePct).toBe(-1.8);
  });

  it('returns out_of_coverage paired with provincial <=20k remainder context for small towns', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const migPath = path.resolve(process.cwd(), 'migrations/0013_v170_deep_territory.sql');
    sqlite.exec(fs.readFileSync(migPath, 'utf8'));
    sqlite
      .prepare(
        `INSERT INTO provincial_rural_security_stats
         (province_code, province_name, ccaa_name, population_ref, period_label, source_date, total_offenses_per_1000, conventional_per_1000, home_burglaries_per_1000, yoy_change_pct, ccaa_rate_per_1000, national_rate_per_1000, series_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        '42',
        'Soria',
        'Castilla y León',
        48000,
        '2026-Q2 (Jan-Jun)',
        '2026-11-20',
        13.8,
        9.6,
        0.32,
        -1.4,
        18.2,
        25.6,
        JSON.stringify([{ period: '2025', totalOffensesPer1000Hab: 27.6 }])
      );

    const provider = new D1SecurityProvider({
      db: wrapSqliteAsD1(sqlite),
      now: () => new Date('2026-11-30T00:00:00Z'),
    });

    const res = await provider.getSecurityData('42001', '42');
    expect(res.status).toBe('out_of_coverage');
    expect(res.reason).toBe('no_coverage');
    expect(res.coveragePct).toBeCloseTo(5.3, 2);
    expect(res.data?.granularity).toBe('provincial_rural_remainder');
    expect(res.data?.totalOffensesPer1000Hab).toBe(13.8);
  });

  it('provides deterministic MockSecurityProvider for >20k cities and <=20k rural towns', async () => {
    const mock = new MockSecurityProvider();
    const madrid = await mock.getSecurityData('28079', '28');
    expect(madrid.status).toBe('ok');
    expect(madrid.data?.granularity).toBe('municipality');

    const soriaVillage = await mock.getSecurityData('42004', '42');
    expect(soriaVillage.status).toBe('out_of_coverage');
    expect(soriaVillage.data?.granularity).toBe('provincial_rural_remainder');
  });
});
