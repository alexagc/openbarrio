import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  DEFAULT_TRANSPARENCY_CONFIG,
  TransparencyConfigSchema,
  parseTransparencyConfig,
  summarizeTransparencyCosts,
} from '../src/index.js';

describe('Transparency Config Contracts (@openbarrio/core)', () => {
  it('ships default placeholder config without fabricated infrastructure costs', () => {
    expect(Value.Check(TransparencyConfigSchema, DEFAULT_TRANSPARENCY_CONFIG)).toBe(true);
    expect(DEFAULT_TRANSPARENCY_CONFIG.isPlaceholder).toBe(true);
    expect(DEFAULT_TRANSPARENCY_CONFIG.lastUpdated).toBeNull();
    for (const item of DEFAULT_TRANSPARENCY_CONFIG.costs) {
      expect(item.isPlaceholder).toBe(true);
      expect(item.amountEur).toBeNull();
    }
    for (const link of DEFAULT_TRANSPARENCY_CONFIG.fundingLinks) {
      expect(link.isPlaceholder).toBe(true);
      expect(link.url).toBeNull();
    }
  });

  it('parses valid configured transparency JSON and falls back cleanly on invalid input', () => {
    const custom = {
      lastUpdated: '2026-11-29',
      isPlaceholder: false,
      currency: 'EUR' as const,
      costs: [
        {
          id: 'domain-dns',
          provider: 'Registrar',
          service: 'openbarrio.org Domain',
          billingCycle: 'annual' as const,
          amountEur: 12.5,
          isPlaceholder: false,
          notesKey: 'publicTransparency.costNoteDomain',
        },
      ],
      fundingLinks: [
        {
          id: 'open-collective',
          platform: 'Open Collective',
          url: 'https://opencollective.com/openbarrio',
          isPlaceholder: false,
        },
      ],
    };

    expect(parseTransparencyConfig(JSON.stringify(custom))).toEqual(custom);
    expect(parseTransparencyConfig('{invalid')).toEqual(DEFAULT_TRANSPARENCY_CONFIG);
    expect(parseTransparencyConfig(undefined)).toEqual(DEFAULT_TRANSPARENCY_CONFIG);

    expect(summarizeTransparencyCosts(DEFAULT_TRANSPARENCY_CONFIG)).toEqual({
      monthlyTotalEur: null,
      annualTotalEur: null,
      hasPlaceholders: true,
    });
    expect(summarizeTransparencyCosts(custom)).toEqual({
      monthlyTotalEur: 1.04,
      annualTotalEur: 12.5,
      hasPlaceholders: false,
    });
  });
});
