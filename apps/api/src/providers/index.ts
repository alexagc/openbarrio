import {
  ICatastroProvider,
  IINEProvider,
  ISICAProvider,
  ISNCZIProvider,
  ISERPAVIProvider,
  IEnvironmentalProvider,
  ICivicConnectivityProvider,
  IUrbanPlanningProvider,
  IAirQualityProvider,
  ICEEProvider,
  ILongitudinalMarketProvider,
  IRadonProvider,
  IVutProvider,
  IMunicipalityProvider,
  ITransitProvider,
  IBroadbandProvider,
  ISecurityProvider,
  IObservatoryProvider,
  ICopilotProvider,
} from './types.js';
import { D1Database, CloudflareEnv } from '../types/env.js';
import { CircuitBreakerRegistry, SourceSnapshotStore, defaultBreakerRegistry } from '../resilience/index.js';
import { TelemetryStore } from '../telemetry/telemetry-store.js';
import { CatastroProvider } from './catastro.provider.js';
import { MockCatastroProvider } from './catastro.mock.js';
import { NavarraCatastroProvider } from './navarra.provider.js';
import { EuskadiCatastroProvider } from './euskadi.provider.js';
import { CadastralRouterProvider } from './cadastral-router.provider.js';
import { CEEProvider } from './cee.provider.js';
import { MockCEEProvider } from './cee.mock.js';
import { LongitudinalMarketProvider } from './longitudinal-market.provider.js';
import { MockLongitudinalMarketProvider } from './longitudinal-market.mock.js';
import { RadonProvider, MockRadonProvider } from './radon.provider.js';
import { VutProvider, MockVutProvider } from './vut.provider.js';
import { MunicipalityProvider } from './municipality.provider.js';
import { MockMunicipalityProvider } from './municipality.mock.js';
import { INEProvider } from './ine.provider.js';
import { MockINEProvider } from './ine.mock.js';
import { SICAProvider } from './sica.provider.js';
import { MockSICAProvider } from './sica.mock.js';
import { SNCZIProvider } from './snczi.provider.js';
import { MockSNCZIProvider } from './snczi.mock.js';
import { SERPAVIProvider } from './serpavi.provider.js';
import { MockSERPAVIProvider } from './serpavi.mock.js';
import { EnvironmentalProvider } from './environmental.provider.js';
import { MockEnvironmentalProvider } from './environmental.mock.js';
import {
  D1CivicConnectivityProvider,
  MockCivicConnectivityProvider,
} from './connectivity.provider.js';
import {
  UrbanPlanningProvider,
  MockUrbanPlanningProvider,
} from './urban-planning.provider.js';
import {
  AirQualityProvider,
  MockAirQualityProvider,
} from './air-quality.provider.js';
import {
  D1TransitProvider,
  MockTransitProvider,
} from './transit.provider.js';
import {
  D1BroadbandProvider,
  MockBroadbandProvider,
} from './broadband.provider.js';
import {
  D1SecurityProvider,
  MockSecurityProvider,
} from './security.provider.js';
import { D1ObservatoryProvider } from './observatory.provider.js';
import { MockObservatoryProvider } from './observatory.mock.js';
import { WorkersAiCopilotProvider, MockCopilotProvider } from './copilot.provider.js';

export * from './types.js';
export * from './catastro.provider.js';
export * from './catastro.mock.js';
export * from './catastro.parser.js';
export * from './ine.provider.js';
export * from './ine.mock.js';
export * from './sica.provider.js';
export * from './sica.mock.js';
export * from './snczi.provider.js';
export * from './snczi.mock.js';
export * from './serpavi.provider.js';
export * from './serpavi.mock.js';
export * from './environmental.provider.js';
export * from './environmental.mock.js';
export * from './connectivity.provider.js';
export * from './urban-planning.provider.js';
export * from './air-quality.provider.js';
export * from './capex.provider.js';
export * from './cadastral-cache.js';
export * from './navarra.provider.js';
export * from './euskadi.provider.js';
export * from './cadastral-router.provider.js';
export * from './cee.provider.js';
export * from './cee.mock.js';
export * from './longitudinal-market.provider.js';
export * from './longitudinal-market.mock.js';
export * from './radon.provider.js';
export * from './vut.provider.js';
export * from './municipality.provider.js';
export * from './municipality.mock.js';
export * from './transit.provider.js';
export * from './broadband.provider.js';
export * from './security.provider.js';
export * from './observatory.provider.js';
export * from './observatory.mock.js';
export * from './copilot.provider.js';

export interface ProviderContainer {
  catastro: ICatastroProvider;
  ine: IINEProvider;
  sica: ISICAProvider;
  snczi: ISNCZIProvider;
  serpavi: ISERPAVIProvider;
  environmental: IEnvironmentalProvider;
  connectivity: ICivicConnectivityProvider;
  urbanPlanning: IUrbanPlanningProvider;
  airQuality: IAirQualityProvider;
  cee: ICEEProvider;
  marketTrends: ILongitudinalMarketProvider;
  radon: IRadonProvider;
  vut: IVutProvider;
  municipality: IMunicipalityProvider;
  transit: ITransitProvider;
  broadband: IBroadbandProvider;
  security: ISecurityProvider;
  observatory?: IObservatoryProvider;
  copilot?: ICopilotProvider;
  snapshotStore?: SourceSnapshotStore;
  telemetryStore?: TelemetryStore;
  breaker?: CircuitBreakerRegistry;
  db?: D1Database;
}

export function createMockProviders(overrides?: Partial<ProviderContainer>): ProviderContainer {
  const catastro = new MockCatastroProvider();
  const ine = new MockINEProvider();
  const sica = new MockSICAProvider();
  const snczi = new MockSNCZIProvider();
  const serpavi = new MockSERPAVIProvider();
  const connectivity = new MockCivicConnectivityProvider();
  const urbanPlanning = new MockUrbanPlanningProvider();
  const airQuality = new MockAirQualityProvider();
  const cee = new MockCEEProvider();
  const marketTrends = new MockLongitudinalMarketProvider();
  const radon = new MockRadonProvider();
  const vut = new MockVutProvider();
  const municipality = new MockMunicipalityProvider();
  const transit = new MockTransitProvider();
  const broadband = new MockBroadbandProvider();
  const security = new MockSecurityProvider();
  const observatory = new MockObservatoryProvider();
  const copilot = new MockCopilotProvider();

  const effectiveSica = overrides?.sica || sica;
  const effectiveSnczi = overrides?.snczi || snczi;
  const effectiveAirQuality = overrides?.airQuality || airQuality;

  const environmental =
    overrides?.environmental ||
    new MockEnvironmentalProvider({
      sica: effectiveSica,
      snczi: effectiveSnczi,
      airQuality: effectiveAirQuality,
    });

  return {
    catastro: overrides?.catastro || catastro,
    ine: overrides?.ine || ine,
    sica: effectiveSica,
    snczi: effectiveSnczi,
    serpavi: overrides?.serpavi || serpavi,
    environmental,
    connectivity: overrides?.connectivity || connectivity,
    urbanPlanning: overrides?.urbanPlanning || urbanPlanning,
    airQuality: effectiveAirQuality,
    cee: overrides?.cee || cee,
    marketTrends: overrides?.marketTrends || marketTrends,
    radon: overrides?.radon || radon,
    vut: overrides?.vut || vut,
    municipality: overrides?.municipality || municipality,
    transit: overrides?.transit || transit,
    broadband: overrides?.broadband || broadband,
    security: overrides?.security || security,
    observatory: overrides?.observatory || observatory,
    copilot: overrides?.copilot || copilot,
    snapshotStore: overrides?.snapshotStore,
    telemetryStore: overrides?.telemetryStore || new TelemetryStore({ db: overrides?.db }),
    breaker: overrides?.breaker || defaultBreakerRegistry,
    db: overrides?.db,
  };
}

export function createProviders(
  optionsOrEnv?:
    | {
        useMocks?: boolean;
        db?: D1Database;
        overrides?: Partial<ProviderContainer>;
      }
    | CloudflareEnv
): ProviderContainer {
  const db: D1Database | undefined =
    (optionsOrEnv as any)?.db || (optionsOrEnv as any)?.DB;
  const overrides: Partial<ProviderContainer> | undefined = (optionsOrEnv as any)?.overrides;

  const isTest = process.env.NODE_ENV === 'test' || typeof (globalThis as any).it === 'function';
  const useMocks =
    (optionsOrEnv as any)?.useMocks ??
    (isTest
      ? process.env.USE_MOCKS !== 'false'
      : process.env.USE_MOCKS === 'true');

  if (useMocks) {
    return createMockProviders(overrides);
  }

  const breaker = overrides?.breaker || defaultBreakerRegistry;
  const snapshotStore = new SourceSnapshotStore({ db });
  const telemetryStore = overrides?.telemetryStore || new TelemetryStore({ db });
  const defaultCatastro = new CadastralRouterProvider({
    dgc: new CatastroProvider({ db, breaker }),
    navarra: new NavarraCatastroProvider(),
    euskadi: new EuskadiCatastroProvider(),
    db,
  });
  const defaultINE = new INEProvider({ db, breaker });
  const defaultSICA = new SICAProvider({ db, breaker, snapshotStore });
  const defaultSNCZI = new SNCZIProvider({ db, breaker, snapshotStore });
  const defaultSERPAVI = new SERPAVIProvider({ db });
  const defaultAirQuality = new AirQualityProvider({ db });
  const defaultConnectivity = new D1CivicConnectivityProvider({ db });
  const defaultUrbanPlanning = new UrbanPlanningProvider({ db });
  const defaultCEE = new CEEProvider({ db });
  const defaultMarket = new LongitudinalMarketProvider({ db });
  const defaultRadon = new RadonProvider(db);
  const defaultVut = new VutProvider(db, { breaker });
  const defaultMunicipality = new MunicipalityProvider({ db });
  const defaultTransit = new D1TransitProvider({ db });
  const defaultBroadband = new D1BroadbandProvider({ db });
  const defaultSecurity = new D1SecurityProvider({ db });
  const defaultObservatory = new D1ObservatoryProvider({ db });
  const defaultCopilot = new WorkersAiCopilotProvider();

  const effectiveSica = overrides?.sica || defaultSICA;
  const effectiveSnczi = overrides?.snczi || defaultSNCZI;
  const effectiveAirQuality = overrides?.airQuality || defaultAirQuality;

  const defaultEnvironmental =
    overrides?.environmental ||
    new EnvironmentalProvider({
      sica: effectiveSica,
      snczi: effectiveSnczi,
      airQuality: effectiveAirQuality,
    });

  return {
    catastro: overrides?.catastro || defaultCatastro,
    ine: overrides?.ine || defaultINE,
    sica: effectiveSica,
    snczi: effectiveSnczi,
    serpavi: overrides?.serpavi || defaultSERPAVI,
    environmental: defaultEnvironmental,
    connectivity: overrides?.connectivity || defaultConnectivity,
    urbanPlanning: overrides?.urbanPlanning || defaultUrbanPlanning,
    airQuality: effectiveAirQuality,
    cee: overrides?.cee || defaultCEE,
    marketTrends: overrides?.marketTrends || defaultMarket,
    radon: overrides?.radon || defaultRadon,
    vut: overrides?.vut || defaultVut,
    municipality: overrides?.municipality || defaultMunicipality,
    transit: overrides?.transit || defaultTransit,
    broadband: overrides?.broadband || defaultBroadband,
    security: overrides?.security || defaultSecurity,
    observatory: overrides?.observatory || defaultObservatory,
    copilot: overrides?.copilot || defaultCopilot,
    snapshotStore: overrides?.snapshotStore || snapshotStore,
    telemetryStore,
    breaker,
    db: overrides?.db || db,
  };
}

export function injectDatabase(providers: ProviderContainer, db: D1Database): void {
  providers.db = db;
  if (providers.snapshotStore) {
    providers.snapshotStore.setDatabase(db);
  } else {
    providers.snapshotStore = new SourceSnapshotStore({ db });
  }
  if (providers.telemetryStore) {
    providers.telemetryStore.setDatabase(db);
  } else {
    providers.telemetryStore = new TelemetryStore({ db });
  }
  for (const provider of Object.values(providers)) {
    if (provider && typeof (provider as any).setDatabase === 'function') {
      (provider as any).setDatabase(db);
    }
  }
}
