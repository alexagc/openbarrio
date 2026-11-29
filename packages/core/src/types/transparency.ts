import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';

export const InfrastructureCostItemSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    provider: Type.String({ minLength: 1 }),
    service: Type.String({ minLength: 1 }),
    billingCycle: Type.Union([Type.Literal('monthly'), Type.Literal('annual')]),
    amountEur: Type.Union([Type.Number({ minimum: 0 }), Type.Null()]),
    isPlaceholder: Type.Boolean(),
    notesKey: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false }
);

export type InfrastructureCostItem = Static<typeof InfrastructureCostItemSchema>;

export const FundingLinkSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    platform: Type.String({ minLength: 1 }),
    url: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    isPlaceholder: Type.Boolean(),
  },
  { additionalProperties: false }
);

export type FundingLink = Static<typeof FundingLinkSchema>;

export const TransparencyConfigSchema = Type.Object(
  {
    lastUpdated: Type.Union([Type.String({ minLength: 4 }), Type.Null()]),
    isPlaceholder: Type.Boolean(),
    currency: Type.Literal('EUR'),
    costs: Type.Array(InfrastructureCostItemSchema),
    fundingLinks: Type.Array(FundingLinkSchema),
  },
  { additionalProperties: false }
);

export type TransparencyConfig = Static<typeof TransparencyConfigSchema>;

/**
 * Default placeholder transparency configuration.
 * Never fabricates euro amounts or external donation URLs.
 */
export const DEFAULT_TRANSPARENCY_CONFIG: TransparencyConfig = {
  lastUpdated: null,
  isPlaceholder: true,
  currency: 'EUR',
  costs: [
    {
      id: 'cloudflare-workers-pages',
      provider: 'Cloudflare',
      service: 'Workers & Pages Edge Hosting',
      billingCycle: 'monthly',
      amountEur: null,
      isPlaceholder: true,
      notesKey: 'publicTransparency.costNoteWorkers',
    },
    {
      id: 'cloudflare-d1',
      provider: 'Cloudflare',
      service: 'D1 Relational SQLite Database',
      billingCycle: 'monthly',
      amountEur: null,
      isPlaceholder: true,
      notesKey: 'publicTransparency.costNoteD1',
    },
    {
      id: 'cloudflare-r2',
      provider: 'Cloudflare',
      service: 'R2 Object Storage (PMTiles & Parquet)',
      billingCycle: 'monthly',
      amountEur: null,
      isPlaceholder: true,
      notesKey: 'publicTransparency.costNoteR2',
    },
    {
      id: 'domain-dns',
      provider: 'Registrar / DNS',
      service: 'openbarrio.org Domain & DNS',
      billingCycle: 'annual',
      amountEur: null,
      isPlaceholder: true,
      notesKey: 'publicTransparency.costNoteDomain',
    },
  ],
  fundingLinks: [
    {
      id: 'github-sponsors',
      platform: 'GitHub Sponsors',
      url: null,
      isPlaceholder: true,
    },
    {
      id: 'open-collective',
      platform: 'Open Collective',
      url: null,
      isPlaceholder: true,
    },
  ],
};

/**
 * Validates optional JSON overrides (e.g. from VITE_TRANSPARENCY_CONFIG_JSON),
 * safely falling back to placeholder defaults when unset or malformed.
 */
export function parseTransparencyConfig(rawJson?: string | null): TransparencyConfig {
  if (!rawJson || !rawJson.trim()) {
    return DEFAULT_TRANSPARENCY_CONFIG;
  }

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (Value.Check(TransparencyConfigSchema, parsed)) {
      return parsed;
    }
  } catch {
    // Fall back safely to default placeholder config
  }

  return DEFAULT_TRANSPARENCY_CONFIG;
}

export interface TransparencyCostSummary {
  monthlyTotalEur: number | null;
  annualTotalEur: number | null;
  hasPlaceholders: boolean;
}

/**
 * Computes monthly and annual infrastructure cost totals from verified non-placeholder entries.
 * Returns null totals when no real figures have been published yet.
 */
export function summarizeTransparencyCosts(config: TransparencyConfig): TransparencyCostSummary {
  const hasPlaceholders =
    config.isPlaceholder ||
    config.costs.some((item) => item.isPlaceholder || item.amountEur === null);

  const verifiedItems = config.costs.filter(
    (item) => !item.isPlaceholder && item.amountEur !== null
  );

  if (verifiedItems.length === 0) {
    return {
      monthlyTotalEur: null,
      annualTotalEur: null,
      hasPlaceholders,
    };
  }

  let monthly = 0;
  let annual = 0;
  for (const item of verifiedItems) {
    const amount = item.amountEur ?? 0;
    if (item.billingCycle === 'monthly') {
      monthly += amount;
      annual += amount * 12;
    } else {
      monthly += amount / 12;
      annual += amount;
    }
  }

  return {
    monthlyTotalEur: Math.round(monthly * 100) / 100,
    annualTotalEur: Math.round(annual * 100) / 100,
    hasPlaceholders,
  };
}
