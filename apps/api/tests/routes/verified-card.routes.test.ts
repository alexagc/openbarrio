import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { buildApp } from '../../src/app.js';
import { createProviders } from '../../src/providers/index.js';
import { resetRateLimiter } from '../../src/middleware/rate-limit.middleware.js';
import { clearEdgeMemoryCache } from '../../src/middleware/cache.middleware.js';

describe('Verified Agency Card & Shadow DOM Widget Routes', () => {
  let app: Hono;

  beforeAll(() => {
    const providers = createProviders({ useMocks: true });
    app = buildApp({ providers }) as any;
  });

  beforeEach(() => {
    resetRateLimiter();
    clearEdgeMemoryCache();
  });

  it('evaluates objective criteria without altering BarrioScore vs standard audit', async () => {
    const refcat = '9872023VH5797S0001WX';
    const auditRes = await app.request(`/api/v1/audit/refcat/${refcat}`);
    expect(auditRes.status).toBe(200);
    const auditReport = await auditRes.json();

    const cardRes = await app.request(`/api/v1/verified-cards/${refcat}?declaredSurfaceM2=999`, {
      headers: { Origin: 'https://third-party-agency.example' },
    });
    expect(cardRes.status).toBe(200);
    expect(cardRes.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(cardRes.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(cardRes.headers.get('Set-Cookie')).toBeNull();

    const card = await cardRes.json();
    expect(card.nonPurchasableNotice).toBe(true);
    expect(card.officialSummary.barrioScore).toBe(auditReport.score.overallScore);
    expect(card.sealEarned).toBe(false);
    expect(card.sealStatus).toBe('DISCREPANCY');
    expect(card.criteria).toHaveLength(5);
  });

  it('serves zero-tracking closed Shadow DOM Web Component bundle with public read-only CORS', async () => {
    const res = await app.request('/api/v1/widget/verified-card.js', {
      headers: { Origin: 'https://portal-inmobiliario.example' },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/javascript');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('Set-Cookie')).toBeNull();

    const js = await res.text();
    expect(js).toContain("attachShadow({ mode: 'closed' })");
    expect(js).toContain("referrerPolicy: 'no-referrer'");
    expect(js).toContain("credentials: 'omit'");
    expect(js).not.toContain('localStorage');
    expect(js).not.toContain('document.cookie');
    expect(js).not.toContain('innerHTML');
  });

  it('keeps strict CORS closed on internal audit routes for untrusted third-party origins', async () => {
    const res = await app.request('/api/v1/audit/refcat/9872023VH5797S0001WX', {
      headers: { Origin: 'https://untrusted-site.example' },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});
