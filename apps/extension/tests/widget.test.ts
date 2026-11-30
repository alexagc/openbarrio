import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { OpenBarrioWidget, WIDGET_ROOT_ID } from '../src/content/ui/widget.js';
import type { PropertyAuditReport } from '@openbarrio/core';

describe('OpenBarrioWidget', () => {
  let dom: JSDOM;

  const mockReport: PropertyAuditReport = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    generatedAt: '2026-10-18T12:00:00Z',
    property: {
      cadastralReference: '9872023VH5797S0001WX',
      address: {
        street: 'Calle de Serrano',
        number: '45',
        postalCode: '28001',
        municipality: 'Madrid',
        province: 'Madrid',
      },
      coordinates: {
        latitude: 40.4285,
        longitude: -3.6872,
        srs: 'EPSG:4326',
      },
      building: {
        constructionYear: 1985,
        builtSurfaceM2: 120,
        primaryUse: 'Residencial',
        unitsCount: 16,
        hasCommercialGroundFloor: true,
      },
    },
    neighborhood: {
      censusSectionCode: '2807901001',
      averageNetHouseholdIncomeEur: 52000,
      averageNetPersonIncomeEur: 24000,
      percentileInMunicipality: 88,
      rankingInCity: { rank: 12, totalSections: 150 },
      demographics: {
        medianAge: 46,
        singlePersonHouseholdPercentage: 28,
      },
    },
    environment: {
      noise: {
        dayEveningNightDecibels: 54,
        category: 'MODERATE',
        predominantSource: 'ROAD_TRAFFIC',
      },
      floodRisk: {
        level: 'NONE',
        returnPeriodYears: null,
        isInPreferentialFlowZone: false,
      },
    },
    score: {
      overallScore: 84,
      subscores: {
        building: 80,
        connectivity: 85,
        environmental: 85,
        socioeconomic: 90,
        urbanPlanning: 80,
      },
      socioeconomicScore: 90,
      buildingHealthScore: 80,
      acousticComfortScore: 88,
      climateSafetyScore: 100,
      keyHighlights: ['High-income cluster', 'Quiet residential environment'],
      keyRisks: [],
    },
    rentalBenchmark: {
      officialRangeLowerEurM2: 14.5,
      officialRangeUpperEurM2: 17.8,
      estimatedMonthlyRentLowerEur: 1740,
      estimatedMonthlyRentUpperEur: 2136,
      isStressedHousingZone: true,
    },
  };

  beforeEach(() => {
    dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
      url: 'https://www.idealista.com/inmueble/101234567/',
    });
    // Set global document/window for the widget
    globalThis.document = dom.window.document as unknown as Document;
    globalThis.window = dom.window as unknown as Window & typeof globalThis;
    globalThis.HTMLElement = dom.window.HTMLElement;
  });

  afterEach(() => {
    const root = dom.window.document.getElementById(WIDGET_ROOT_ID);
    if (root && root.parentElement) {
      root.parentElement.removeChild(root);
    }
  });

  it('should mount into document.body with isolated Shadow DOM', () => {
    const widget = new OpenBarrioWidget();
    const root = dom.window.document.getElementById(WIDGET_ROOT_ID);

    expect(root).not.toBeNull();
    expect(widget.getShadowRoot()).not.toBeNull();
    expect(root?.shadowRoot).toBe(widget.getShadowRoot());
  });

  it('should render skeleton loading state with portal identification', () => {
    const widget = new OpenBarrioWidget();
    widget.showLoading('Idealista');

    const shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('OpenBarrio');
    expect(shadow?.innerHTML).toContain('Idealista');
    expect(shadow?.innerHTML).toContain('ob-skeleton-shimmer');
  });

  it('should render full audit card with score, stressed zone alert, and environmental metrics', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const content = shadow?.innerHTML || '';

    // Overall Barrio Score
    expect(content).toContain('84');
    expect(content).toContain('/100');
    expect(content).toContain('Barrio Score');

    // Stressed housing zone alert (Ley 12/2023)
    expect(content).toContain('Zona Tensionada (Ley 12/2023)');
    expect(content).toContain('Alquiler máx. MIVAU');
    expect(content).toContain('14.5 - 17.8 €/m²');

    // Environmental metrics
    expect(content).toContain('54 dBA · Moderado');
    expect(content).toContain('Sin riesgo');

    // Direct link to OpenBarrio Web report
    expect(content).toContain('Ver Auditoría Completa en OpenBarrio Web ↗');
    expect(content).toContain('refcat=9872023VH5797S0001WX');

    // 5-Axis Mini Radar SVG & Horizontal Division Unit Pill
    expect(content).toContain('ob-mini-radar');
    expect(content).toContain('ob-unit-pill');
    expect(content).toContain('🏢 Edificio (16 inmuebles) · Ver unidades');
  });

  it('should render compact 5-axis mini radar SVG graphing the 5 subscores with Civic Precision styling', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const radarSvg = shadow?.querySelector('svg.ob-mini-radar');
    expect(radarSvg).not.toBeNull();
    expect(radarSvg?.getAttribute('width')).toBe('120');
    expect(radarSvg?.getAttribute('height')).toBe('120');
    expect(radarSvg?.getAttribute('viewBox')).toBe('0 0 120 120');

    // Translucent polygon fill and stroke matching Civic Precision theme
    const dataPolygon = radarSvg?.querySelector('polygon[fill="rgba(104, 219, 169, 0.25)"]');
    expect(dataPolygon).not.toBeNull();
    expect(dataPolygon?.getAttribute('stroke')).toBe('#68dba9');
    expect(dataPolygon?.getAttribute('points')).toBeTruthy();

    // Verify 5 vertices rendered in data polygon points
    const pointsAttr = dataPolygon?.getAttribute('points') || '';
    const pointsList = pointsAttr.trim().split(/\s+/);
    expect(pointsList.length).toBe(5);

    // Verify radar container exists
    const container = shadow?.querySelector('.ob-mini-radar-container');
    expect(container).not.toBeNull();
  });

  it('should render unit switcher badge with direct link to Web Dossier when unitsCount > 1', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const unitPill = shadow?.querySelector('.ob-unit-pill');
    expect(unitPill).not.toBeNull();
    expect(unitPill?.textContent?.trim()).toBe('🏢 Edificio (16 inmuebles) · Ver unidades');

    const link = shadow?.querySelector('a.ob-unit-pill-link');
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('http://localhost:3000/map?refcat=9872023VH5797S0001WX&tab=dossier');
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  it('should not render unit pill if unitsCount is 1 or less', () => {
    const singleUnitReport: PropertyAuditReport = {
      ...mockReport,
      property: {
        ...mockReport.property,
        building: {
          ...mockReport.property.building,
          unitsCount: 1,
        },
      },
    };

    const widget = new OpenBarrioWidget();
    widget.showReport(singleUnitReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    expect(shadow?.querySelector('.ob-unit-pill')).toBeNull();
    expect(shadow?.querySelector('svg.ob-mini-radar')).not.toBeNull();
  });

  it('should toggle between expanded card and collapsed pill state', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000');

    let shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('ob-card-main');

    // Collapse
    widget.collapse();
    shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('ob-pill-expand');
    expect(shadow?.innerHTML).toContain('84/100');

    // Expand
    widget.expand();
    shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('ob-card-main');
  });

  it('should render subtle error state gracefully', () => {
    const widget = new OpenBarrioWidget();
    widget.showError('No se pudo georreferenciar', 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('Buscar manualmente en OpenBarrio Web ↗');
  });

  it('should remove itself completely from DOM on destroy', () => {
    const widget = new OpenBarrioWidget();
    expect(dom.window.document.getElementById(WIDGET_ROOT_ID)).not.toBeNull();

    widget.destroy();
    widget.destroy();
    expect(dom.window.document.getElementById(WIDGET_ROOT_ID)).toBeNull();
  });

  it('should render surface discrepancy alert when advertised m2 exceeds cadastral by >15%', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000', {
      builtSurfaceM2: 160,
      priceEur: 450000,
    });

    const shadow = widget.getShadowRoot();
    expect(shadow?.querySelector('.ob-discrepancy-alert')).not.toBeNull();
    expect(shadow?.innerHTML).toContain('Discrepancia de Superficie (+33%)');
    expect(shadow?.innerHTML).toContain('Anunciados 160 m² vs 120 m² en Catastro');
  });

  it('should render instant ITP and IBI estimate when price is provided', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000', {
      builtSurfaceM2: 120,
      priceEur: 500000,
    });

    const shadow = widget.getShadowRoot();
    expect(shadow?.querySelector('.ob-fiscal-box')).not.toBeNull();
    expect(shadow?.innerHTML).toContain('€30.000');
    expect(shadow?.innerHTML).toContain('ITP Estimado (6% Madrid)');
    widget.destroy();
    expect(dom.window.document.getElementById(WIDGET_ROOT_ID)).toBeNull();
  });

  it('should render official and expired CEE chips in companion card', () => {
    const officialReport: PropertyAuditReport = {
      ...mockReport,
      energy: {
        ratingEmissions: 'B',
        ratingConsumption: 'B',
        isEstimated: false,
        isExpired: false,
        dataSource: 'Registro de la Comunidad de Madrid',
        scope: 'building',
      },
    };

    const widget = new OpenBarrioWidget();
    widget.showReport(officialReport, 'http://localhost:3000');

    let shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('⚡ CEE B (Oficial)');

    const expiredReport: PropertyAuditReport = {
      ...mockReport,
      energy: {
        ratingEmissions: 'G',
        ratingConsumption: 'G',
        isEstimated: false,
        isExpired: true,
        validUntil: '2020-01-01',
        scope: 'unit',
      },
    };

    widget.showReport(expiredReport, 'http://localhost:3000');
    shadow = widget.getShadowRoot();
    expect(shadow?.innerHTML).toContain('⚡ CEE G (Caducado ⚠️)');
  });

  it('should render visual warning banner for Presunto local comercial / Infravivienda when typology is COMMERCIAL', () => {
    const commercialReport: PropertyAuditReport = {
      ...mockReport,
      typology: 'COMMERCIAL',
      property: {
        ...mockReport.property,
        building: {
          ...mockReport.property.building,
          primaryUse: 'Comercial',
        },
        unit: {
          cadastralReference: '9872023VH5797S0001WX',
          builtSurfaceM2: 55,
          floor: '00',
          door: '01',
          use: 'Comercial',
        },
      },
    };

    const widget = new OpenBarrioWidget();
    widget.showReport(commercialReport, 'http://localhost:3000', {
      builtSurfaceM2: 55,
      priceEur: 180000,
    });

    const shadow = widget.getShadowRoot();
    const alertEl = shadow?.querySelector('.ob-substandard-alert');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.innerHTML).toContain('Presunto local comercial / Infravivienda');
    expect(alertEl?.innerHTML).toContain('Comercial');
    expect(alertEl?.innerHTML).toContain('cédula de habitabilidad');
    expect(widget.isSubstandardWarningActive()).toBe(true);
  });

  it('should render substandard warning banner when score.keyRisks explicitly mentions local comercial or infravivienda', () => {
    const riskReport: PropertyAuditReport = {
      ...mockReport,
      score: {
        ...mockReport.score,
        keyRisks: ['Alerta: Presunto local comercial / Infravivienda sin cédula de habitabilidad'],
      },
    };

    const widget = new OpenBarrioWidget();
    widget.showReport(riskReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const alertEl = shadow?.querySelector('.ob-substandard-alert');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.innerHTML).toContain('Presunto local comercial / Infravivienda');
    expect(widget.isSubstandardWarningActive()).toBe(true);
  });

  it('should render substandard warning banner when report.substandardHousing indicates HIGH severity', () => {
    const substandardReport: PropertyAuditReport = {
      ...mockReport,
      substandardHousing: {
        severity: 'HIGH',
        isAlert: true,
        detectedUse: 'ALMACÉN',
        floor: 'PB',
        warningMessage: 'High risk of substandard housing / illegal commercial-to-residential fraud (Infravivienda)',
        legalRisks: ['Lack of Cédula de Habitabilidad'],
        isGroundFloorOrBasement: true,
        lacksResidentialSubdivision: true,
        penaltyApplied: 25,
      },
    };

    const widget = new OpenBarrioWidget();
    widget.showReport(substandardReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const alertEl = shadow?.querySelector('.ob-substandard-alert');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.innerHTML).toContain('Presunto local comercial / Infravivienda');
    expect(alertEl?.innerHTML).toContain('ALMACÉN');
    expect(widget.isSubstandardWarningActive()).toBe(true);
  });

  it('should not render substandard warning banner for standard residential home', () => {
    const widget = new OpenBarrioWidget();
    widget.showReport(mockReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    expect(shadow?.querySelector('.ob-substandard-alert')).toBeNull();
    expect(widget.isSubstandardWarningActive()).toBe(false);
  });

  it('renders gray UNCERTAIN banner, unavailable/out_of_coverage labels, stale verified date, and English UI via document lang', () => {
    const uncertainReport: PropertyAuditReport = {
      ...mockReport,
      environment: {},
      neighborhood: undefined,
      connectivity: undefined,
      energy: undefined,
      layers: {
        sica: { status: 'unavailable', sourceName: 'MITECO SICA', reason: 'timeout' },
        snczi: { status: 'out_of_coverage', sourceName: 'MITECO SNCZI', reason: 'no_coverage' },
        ine: {
          status: 'stale',
          sourceName: 'INE ADRH',
          verifiedAt: '2026-10-01T12:00:00.000Z',
          staleDays: 49,
        },
      },
      score: {
        ...mockReport.score,
        overallScore: 62,
        coverage: {
          ok: 1,
          total: 3,
          pillarsWithData: 2,
          pillarsTotal: 5,
          level: 'low',
          missingCriticalLayers: ['sica', 'snczi'],
        },
        trafficLight: 'UNCERTAIN',
      },
    };

    dom.window.document.documentElement.lang = 'en';

    const widget = new OpenBarrioWidget();
    widget.showReport(uncertainReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const card = shadow?.querySelector('#ob-card-main');
    expect(card?.getAttribute('data-status')).toBe('uncertain');
    expect(shadow?.innerHTML).toContain('Barrio Score · Uncertain');
    expect(shadow?.innerHTML).toContain('Critical environmental risk not evaluated');
    expect(shadow?.innerHTML).toContain('Outside official strategic map coverage');
    expect(shadow?.innerHTML).toContain('Verified on');
    expect(shadow?.innerHTML).not.toContain('Sin riesgo');
    expect(shadow?.innerHTML).not.toContain('CAP (~4m)');

    widget.collapse();
    const pill = shadow?.querySelector('#ob-pill-expand');
    expect(pill?.getAttribute('data-status')).toBe('uncertain');
    expect(pill?.innerHTML).toContain('Uncertain');
  });

  it('renders compact URB and ICA pills (with CAMS/pilot tags & HTML escaping) and never displays decontextualized crime rates', () => {
    const deepReport: PropertyAuditReport = {
      ...mockReport,
      environment: {
        ...mockReport.environment,
        airQuality: {
          aqiIndex: 31,
          category: 'FAIR',
          stationName: 'CAMS Cell',
          resolution: 'cams_grid_10km',
          informativeOnly: true,
        },
      },
      urbanPlanning: {
        landClassification: 'URBAN_CONSOLIDATED',
        isProtectedLand: false,
        declaredRenovationsCount: 0,
        lastRenovationYear: null,
        isStressedHousingZone: false,
        pilotRegion: 'MADRID',
        outOfOrdinanceStatus: 'OUT_OF_ORDINANCE',
      },
      security: {
        municipalityCode: '28079',
        municipalityName: 'Madrid',
        granularity: 'municipality',
        populationRef: 3332035,
        periodLabel: '2026-Q2',
        sourceDate: '2026-09-15',
        totalOffensesPer1000Hab: 58.4,
        conventionalOffensesPer1000Hab: 49.1,
        homeBurglariesPer1000Hab: 2.15,
        yoyChangePct: -1.8,
        historicalSeries: [{ period: '2025', totalOffensesPer1000Hab: 58.4 }],
        autonomousCommunityName: 'Comunidad de Madrid',
        autonomousCommunityRatePer1000Hab: 54.0,
        nationalRatePer1000Hab: 47.6,
        informativeOnly: true,
      },
      layers: {
        urbanPlanning: { status: 'ok', sourceName: 'SIGMA Madrid' },
        airQuality: { status: 'ok', sourceName: 'Copernicus CAMS' },
        security: { status: 'ok', sourceName: 'Ministerio del Interior SEC' },
      },
    };

    dom.window.document.documentElement.lang = 'es';
    const widget = new OpenBarrioWidget();
    widget.showReport(deepReport, 'http://localhost:3000');

    const shadow = widget.getShadowRoot();
    const planningPill = shadow?.querySelector('[data-testid="ob-pill-planning"]');
    const airPill = shadow?.querySelector('[data-testid="ob-pill-air"]');
    expect(planningPill?.textContent).toContain('URB: Urbano (MADRID) · Fuera ord.');
    expect(airPill?.textContent).toContain('ICA 31 (Raz. buena) · CAMS 10km (info)');

    // Security crime rates must NEVER appear inside extension mini-widget
    expect(shadow?.innerHTML).not.toContain('58.4');
    expect(shadow?.innerHTML).not.toContain('2.15');
    expect(shadow?.innerHTML).not.toContain('Criminalidad');
  });
});
