import { Hono, Context } from 'hono';
import { Value } from '@sinclair/typebox/value';
import {
  AuditRefcatParamsSchema,
  VerifiedCardQuery,
  VerifiedCardQuerySchema,
  evaluateAgencyVerificationSeal,
} from '@openbarrio/core';
import { AuditService } from '../services/audit.service.js';
import { ProviderContainer } from '../providers/index.js';
import { InvalidParametersError } from '../errors/problem-details.js';
import type { CloudflareEnv } from '../types/env.js';

function getExecutionWaitUntil(c: Context): ((promise: Promise<unknown>) => void) | undefined {
  try {
    const ctx = c.executionCtx;
    if (ctx && typeof ctx.waitUntil === 'function') {
      return ctx.waitUntil.bind(ctx);
    }
  } catch {
    // Non-Workers runtime
  }
  return undefined;
}

/**
 * Self-contained, zero-tracking Web Component using closed Shadow DOM and textContent-only rendering.
 */
export const VERIFIED_CARD_WIDGET_JS = `(function(){
  if (typeof customElements === 'undefined' || customElements.get('openbarrio-verified-card')) return;
  class OpenBarrioVerifiedCard extends HTMLElement {
    constructor() {
      super();
      this._root = this.attachShadow({ mode: 'closed' });
    }
    connectedCallback() {
      const refcat = (this.getAttribute('refcat') || '').trim().toUpperCase();
      const apiBase = (this.getAttribute('api-base') || 'https://api.openbarrio.org').replace(/\\/+$/, '');
      const style = document.createElement('style');
      style.textContent = [
        ':host{display:block;font-family:system-ui,-apple-system,sans-serif;max-width:420px;color:#e2e8f0}',
        '.card{background:#0b1326;border:1px solid #1e293b;border-radius:12px;padding:14px;box-sizing:border-box}',
        '.head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}',
        '.brand{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#38bdf8}',
        '.badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#1e293b;color:#f8fafc}',
        '.badge-ok{background:#064e3b;color:#6ee7b7}',
        '.badge-warn{background:#78350f;color:#fcd34d}',
        '.meta{font-size:12px;color:#94a3b8;margin:4px 0}',
        '.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0;font-size:12px}',
        '.cell{background:#111c36;padding:6px 8px;border-radius:6px}',
        '.link{display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#38bdf8;text-decoration:none}',
        '.note{margin-top:8px;font-size:11px;color:#64748b}'
      ].join('');
      const card = document.createElement('div');
      card.className = 'card';
      const statusEl = document.createElement('div');
      statusEl.className = 'meta';
      statusEl.textContent = 'OpenBarrio: loading official public records...';
      card.appendChild(statusEl);
      this._root.replaceChildren(style, card);

      if (!/^[0-9A-Za-z]{14,20}$/.test(refcat)) {
        statusEl.textContent = 'Invalid cadastral reference.';
        return;
      }

      const qs = new URLSearchParams();
      const surf = this.getAttribute('declared-surface');
      const rental = this.getAttribute('is-rental');
      const serpavi = this.getAttribute('disclosed-serpavi');
      if (surf) qs.set('declaredSurfaceM2', surf);
      if (rental === 'true') qs.set('isRental', 'true');
      if (serpavi === 'true') qs.set('disclosedSerpaviRange', 'true');
      const querySuffix = qs.toString() ? '?' + qs.toString() : '';

      fetch(apiBase + '/api/v1/verified-cards/' + encodeURIComponent(refcat) + querySuffix, {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      })
        .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then((data) => {
          card.textContent = '';
          const head = document.createElement('div');
          head.className = 'head';
          const brand = document.createElement('span');
          brand.className = 'brand';
          brand.textContent = 'OpenBarrio Official Audit';
          const badge = document.createElement('span');
          badge.className = 'badge ' + (data.sealEarned ? 'badge-ok' : 'badge-warn');
          badge.textContent = data.sealEarned ? 'VERIFIED SEAL' : String(data.sealStatus || 'INCOMPLETE');
          head.append(brand, badge);

          const addr = document.createElement('div');
          addr.className = 'meta';
          addr.textContent = (data.officialSummary && data.officialSummary.address ? data.officialSummary.address : refcat);

          const grid = document.createElement('div');
          grid.className = 'grid';
          const addCell = (label, val) => {
            const c = document.createElement('div');
            c.className = 'cell';
            c.textContent = label + ': ' + val;
            grid.appendChild(c);
          };
          const s = data.officialSummary || {};
          addCell('Catastro', (s.surfaceAreaM2 ?? '-') + ' m²');
          addCell('BarrioScore', (s.barrioScore ?? '-') + '/100');
          addCell('CEE', s.ceeRating ? (s.ceeRating + (s.ceeExpired ? ' (expired)' : '')) : 'No');
          addCell('Zona Tensionada', s.isStressedMarket ? 'Yes' : 'No');

          const link = document.createElement('a');
          link.className = 'link';
          link.href = data.dossierUrl || 'https://openbarrio.org';
          link.target = '_blank';
          link.rel = 'noopener noreferrer nofollow';
          link.textContent = 'View complete official dossier';

          const note = document.createElement('div');
          note.className = 'note';
          note.textContent = 'Objective public criteria only. Non-purchasable. Zero tracking.';

          card.append(head, addr, grid, link, note);
        })
        .catch(() => {
          statusEl.textContent = 'Official OpenBarrio verification card temporarily unavailable.';
        });
    }
  }
  customElements.define('openbarrio-verified-card', OpenBarrioVerifiedCard);
})();`;

export function createVerifiedCardRoutes(providers: ProviderContainer): Hono<{ Bindings: CloudflareEnv }> {
  const router = new Hono<{ Bindings: CloudflareEnv }>();
  const auditService = new AuditService(providers);

  /**
   * GET /api/v1/verified-cards/:refcat
   * Evaluates the 5 objective public agency verification criteria from an official AuditService dossier.
   */
  router.get('/verified-cards/:refcat', async (c) => {
    const rawRefcat = c.req.param('refcat') || '';
    const cleanRefcat = rawRefcat.replace(/[\s\-_.]/g, '').toUpperCase();
    const paramErrors = [...Value.Errors(AuditRefcatParamsSchema, { refcat: cleanRefcat })];
    if (paramErrors.length > 0) {
      throw new InvalidParametersError(
        'Invalid cadastral reference parameter for verified agency card',
        paramErrors.map((err) => ({
          name: err.path.replace(/^\//, '') || 'refcat',
          reason: err.message,
        })),
        c.req.path
      );
    }

    const rawQuery = c.req.query();
    const candidateQuery: Record<string, unknown> = {
      ...(rawQuery.declaredSurfaceM2 !== undefined ? { declaredSurfaceM2: Number(rawQuery.declaredSurfaceM2) } : {}),
      ...(rawQuery.declaredUse ? { declaredUse: rawQuery.declaredUse } : {}),
      ...(rawQuery.isRental !== undefined ? { isRental: rawQuery.isRental === 'true' || rawQuery.isRental === '1' } : {}),
      ...(rawQuery.disclosedSerpaviRange !== undefined
        ? { disclosedSerpaviRange: rawQuery.disclosedSerpaviRange === 'true' || rawQuery.disclosedSerpaviRange === '1' }
        : {}),
    };

    const queryErrors = [...Value.Errors(VerifiedCardQuerySchema, candidateQuery)];
    if (queryErrors.length > 0) {
      throw new InvalidParametersError(
        'Invalid verification query parameters',
        queryErrors.map((err) => ({
          name: err.path.replace(/^\//, '') || 'query',
          reason: err.message,
        })),
        c.req.path
      );
    }

    const query = candidateQuery as VerifiedCardQuery;
    const report = await auditService.auditByCadastralReference(
      cleanRefcat,
      undefined,
      undefined,
      getExecutionWaitUntil(c)
    );
    const card = evaluateAgencyVerificationSeal(report, {
      declaredSurfaceM2: query.declaredSurfaceM2,
      declaredUse: query.declaredUse,
      isRental: query.isRental,
      disclosedSerpaviRange: query.disclosedSerpaviRange,
    });

    c.header('Referrer-Policy', 'no-referrer');
    c.header('Cache-Control', 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400');
    return c.json(card, 200);
  });

  /**
   * GET /api/v1/widget/verified-card.js
   * Zero-tracking closed Shadow DOM Web Component bundle.
   */
  router.get('/widget/verified-card.js', (c) => {
    c.header('Content-Type', 'application/javascript; charset=utf-8');
    c.header('Referrer-Policy', 'no-referrer');
    c.header('Cross-Origin-Resource-Policy', 'cross-origin');
    c.header('Cache-Control', 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400');
    return c.body(VERIFIED_CARD_WIDGET_JS, 200);
  });

  return router;
}
