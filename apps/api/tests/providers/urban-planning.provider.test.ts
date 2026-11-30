import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it, expect } from 'vitest';
import { CadastralProperty } from '@openbarrio/core';
import {
  UrbanPlanningProvider,
  MockUrbanPlanningProvider,
} from '../../src/providers/urban-planning.provider.js';
import { wrapSqliteAsD1 } from '../../src/db/sqlite-d1-adapter.js';

describe('Urban Planning Provider (Madrid & Euskadi Pilot)', () => {
  const urbanMadrid: CadastralProperty = {
    cadastralReference: '9872023VH5797S0001WX',
    address: {
      street: 'Calle Gran Vía',
      number: '28',
      postalCode: '28013',
      municipality: 'Madrid',
      province: 'Madrid',
      municipalityCode: '28079',
      provinceCode: '28',
    },
    coordinates: { latitude: 40.42028, longitude: -3.70379, srs: 'EPSG:4326' },
    building: {
      constructionYear: 1924,
      builtSurfaceM2: 31500,
      primaryUse: 'Comercial',
      unitsCount: 48,
      hasCommercialGroundFloor: true,
    },
  };

  const bilbaoProperty: CadastralProperty = {
    cadastralReference: '48020A001000010000XY',
    address: {
      street: 'Gran Vía Don Diego López de Haro',
      number: '12',
      postalCode: '48001',
      municipality: 'Bilbao',
      province: 'Bizkaia',
      municipalityCode: '48020',
      provinceCode: '48',
    },
    coordinates: { latitude: 43.263, longitude: -2.935, srs: 'EPSG:4326' },
    building: {
      constructionYear: 1975,
      builtSurfaceM2: 2400,
      primaryUse: 'Residencial',
      unitsCount: 18,
      hasCommercialGroundFloor: true,
    },
  };

  const bcnProperty: CadastralProperty = {
    cadastralReference: '08019A002000050000AB',
    address: {
      street: 'Passeig de Gràcia',
      number: '43',
      postalCode: '08007',
      municipality: 'Barcelona',
      province: 'Barcelona',
      municipalityCode: '08019',
      provinceCode: '08',
    },
    coordinates: { latitude: 41.39167, longitude: 2.16472, srs: 'EPSG:4326' },
    building: {
      constructionYear: 1904,
      builtSurfaceM2: 4300,
      primaryUse: 'Residencial',
      unitsCount: 12,
      hasCommercialGroundFloor: true,
    },
  };

  const soriaProperty: CadastralProperty = {
    cadastralReference: '42173A001000010000CD',
    address: {
      street: 'Calle Collado',
      number: '10',
      postalCode: '42002',
      municipality: 'Soria',
      province: 'Soria',
      municipalityCode: '42173',
      provinceCode: '42',
    },
    coordinates: { latitude: 41.766, longitude: -2.479, srs: 'EPSG:4326' },
    building: {
      constructionYear: 1980,
      builtSurfaceM2: 900,
      primaryUse: 'Residencial',
      unitsCount: 6,
      hasCommercialGroundFloor: false,
    },
  };

  describe('UrbanPlanningProvider', () => {
    const provider = new UrbanPlanningProvider();

    it('resolves Madrid and Euskadi pilot municipalities with mandatory municipal notice and null outOfOrdinanceStatus', async () => {
      const madridRes = await provider.getUrbanPlanning(urbanMadrid);
      expect(madridRes.status).toBe('ok');
      expect(madridRes.data?.pilotRegion).toBe('MADRID');
      expect(madridRes.data?.landClassification).toBe('URBAN_CONSOLIDATED');
      expect(madridRes.data?.outOfOrdinanceStatus).toBeNull();
      expect(madridRes.data?.municipalityOfficialNotice).toBe(true);

      const bilbaoRes = await provider.getUrbanPlanning(bilbaoProperty);
      expect(bilbaoRes.status).toBe('ok');
      expect(bilbaoRes.data?.pilotRegion).toBe('EUSKADI');
      expect(bilbaoRes.data?.outOfOrdinanceStatus).toBeNull();
    });

    it('returns honest out_of_coverage (3.02%) outside the Madrid & Euskadi pilot', async () => {
      const bcnRes = await provider.getUrbanPlanning(bcnProperty);
      expect(bcnRes.status).toBe('out_of_coverage');
      expect(bcnRes.reason).toBe('no_coverage');
      expect(bcnRes.coveragePct).toBeCloseTo(3.02, 2);
      expect(bcnRes.data).toBeUndefined();

      const soriaRes = await provider.getUrbanPlanning(soriaProperty);
      expect(soriaRes.status).toBe('out_of_coverage');
      expect(soriaRes.coveragePct).toBeCloseTo(3.02, 2);
    });

    it('queries D1 urban_planning_zones and surfaces explicit outOfOrdinanceStatus only when present in source', async () => {
      const sqlite = new DatabaseSync(':memory:');
      const migPath = path.resolve(process.cwd(), 'migrations/0013_v170_deep_territory.sql');
      sqlite.exec(fs.readFileSync(migPath, 'utf8'));
      sqlite
        .prepare(
          `INSERT INTO urban_planning_zones
           (zone_id, pilot_region, municipality_code, land_classification, raw_classification, zoning_code, ordinance_label, is_protected, out_of_ordinance, min_lat, max_lat, min_lon, max_lon, centroid_lat, centroid_lon, source_dataset, source_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          'Z1',
          'MADRID',
          '28079',
          'URBAN_CONSOLIDATED',
          'Suelo Urbano Consolidado',
          'NZ-1',
          'Norma Zonal 1',
          0,
          'OUT_OF_ORDINANCE',
          40.40,
          40.45,
          -3.75,
          -3.68,
          40.42,
          -3.70,
          'SIGMA Madrid',
          '2026-11-01'
        );

      const d1Provider = new UrbanPlanningProvider({ db: wrapSqliteAsD1(sqlite) });
      const res = await d1Provider.getUrbanPlanning(urbanMadrid);
      expect(res.status).toBe('ok');
      expect(res.data?.outOfOrdinanceStatus).toBe('OUT_OF_ORDINANCE');
      expect(res.data?.sourceDataset).toBe('SIGMA Madrid');
    });
  });

  describe('MockUrbanPlanningProvider', () => {
    const mock = new MockUrbanPlanningProvider();

    it('returns out_of_coverage outside pilot and allows explicit test override', async () => {
      const bcn = await mock.getUrbanPlanning(bcnProperty);
      expect(bcn.status).toBe('out_of_coverage');

      mock.setOverride('CUSTOM_TEST_RC_01', {
        landClassification: 'DEVELOPABLE',
        zoningCode: 'SURB-NEW',
        isProtectedLand: false,
        declaredRenovationsCount: 3,
        lastRenovationYear: 2021,
        isStressedHousingZone: true,
        pilotRegion: 'MADRID',
        outOfOrdinanceStatus: null,
        municipalityOfficialNotice: true,
      });

      const res = await mock.getUrbanPlanning({
        ...urbanMadrid,
        cadastralReference: 'CUSTOM_TEST_RC_01',
      });
      expect(res.status).toBe('ok');
      expect(res.data?.landClassification).toBe('DEVELOPABLE');
      expect(res.data?.outOfOrdinanceStatus).toBeNull();
    });
  });
});
