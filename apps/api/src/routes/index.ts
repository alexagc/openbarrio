import { Hono } from 'hono';
import { createAuditRoutes } from './audit.routes.js';
import { createTilesRoutes } from './tiles.routes.js';
import { createMunicipalitiesRoutes } from './municipalities.routes.js';
import { createOgRoutes } from './og.routes.js';
import { createSitemapRoutes } from './sitemap.routes.js';
import { createStatusRoutes } from './status.routes.js';
import { createListingRoutes } from './listing.routes.js';
import { createExtensionConfigRoutes } from './extension-config.routes.js';
import { createTelemetryRoutes } from './telemetry.routes.js';
import { createObservatoryRoutes } from './observatory.routes.js';
import { createVerifiedCardRoutes } from './verified-card.routes.js';
import { createCopilotRoutes } from './copilot.routes.js';
import { TelemetryStore } from '../telemetry/telemetry-store.js';
import { MockObservatoryProvider } from '../providers/observatory.mock.js';
import { ProviderContainer } from '../providers/index.js';
import type { CloudflareEnv } from '../types/env.js';

export function createV1Routes(providers: ProviderContainer): Hono<{ Bindings: CloudflareEnv }> {
  const v1 = new Hono<{ Bindings: CloudflareEnv }>();
  v1.route('/audit', createAuditRoutes(providers) as any);
  v1.route('/tiles', createTilesRoutes());
  v1.route('/municipalities', createMunicipalitiesRoutes(providers.municipality));
  v1.route('/observatory', createObservatoryRoutes(providers.observatory || new MockObservatoryProvider()));
  v1.route('/', createVerifiedCardRoutes(providers));
  v1.route('/copilot', createCopilotRoutes(providers));
  v1.route('/og', createOgRoutes(providers.municipality));
  v1.route('/sitemap', createSitemapRoutes(providers.municipality));
  v1.route('/status', createStatusRoutes(providers));
  v1.route('/listing', createListingRoutes());
  v1.route('/extension', createExtensionConfigRoutes());
  v1.route('/telemetry', createTelemetryRoutes(providers.telemetryStore || new TelemetryStore({ db: providers.db })));
  return v1;
}
