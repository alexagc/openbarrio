import { Hono, Context } from 'hono';
import { Value } from '@sinclair/typebox/value';
import {
  COPILOT_OUT_OF_SCOPE_MESSAGES,
  CopilotExplainRequest,
  CopilotExplainRequestSchema,
  CopilotExplainResponse,
  CopilotLanguage,
  METHODOLOGY_VERSION,
  detectForbiddenCopilotIntent,
  extractDossierFacts,
  utf8ByteLength,
  verifyCopilotResponse,
} from '@openbarrio/core';
import { AuditService } from '../services/audit.service.js';
import { ProviderContainer } from '../providers/index.js';
import { DEFAULT_COPILOT_MODEL } from '../providers/copilot.provider.js';
import {
  CopilotDisabledError,
  InvalidParametersError,
  RateLimitExceededError,
  UnsupportedMediaTypeError,
} from '../errors/problem-details.js';
import type { CloudflareEnv, D1Database } from '../types/env.js';

export const COPILOT_RATE_LIMIT_PER_MIN = 5;
export const COPILOT_RATE_LIMIT_PER_DAY = 20;
const COPILOT_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COPILOT_MAX_BODY_BYTES = 4096;

interface CounterBucket {
  count: number;
  resetAt: number;
}

export class CopilotIpRateLimiter {
  private readonly minBuckets = new Map<string, CounterBucket>();
  private readonly dayBuckets = new Map<string, CounterBucket>();

  consume(ip: string, now = Date.now()): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
    const cleanIp = ip || '127.0.0.1';

    let minEntry = this.minBuckets.get(cleanIp);
    if (!minEntry || now >= minEntry.resetAt) {
      minEntry = { count: 1, resetAt: now + 60_000 };
      this.minBuckets.set(cleanIp, minEntry);
    } else {
      minEntry.count += 1;
    }

    let dayEntry = this.dayBuckets.get(cleanIp);
    if (!dayEntry || now >= dayEntry.resetAt) {
      dayEntry = { count: 1, resetAt: now + 86_400_000 };
      this.dayBuckets.set(cleanIp, dayEntry);
    } else {
      dayEntry.count += 1;
    }

    if (minEntry.count > COPILOT_RATE_LIMIT_PER_MIN) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((minEntry.resetAt - now) / 1000)),
      };
    }

    if (dayEntry.count > COPILOT_RATE_LIMIT_PER_DAY) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((dayEntry.resetAt - now) / 1000)),
      };
    }

    return { allowed: true };
  }

  reset(): void {
    this.minBuckets.clear();
    this.dayBuckets.clear();
  }
}

export const defaultCopilotRateLimiter = new CopilotIpRateLimiter();
const copilotMemoryCache = new Map<string, { payload: CopilotExplainResponse; expiresAt: number }>();

export function resetCopilotRuntime(): void {
  defaultCopilotRateLimiter.reset();
  copilotMemoryCache.clear();
}

function resolveIp(reqHeaders: { header: (name: string) => string | undefined }): string {
  const cfIp = reqHeaders.header('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const realIp = reqHeaders.header('x-real-ip');
  if (realIp) return realIp.trim();
  const forwarded = reqHeaders.header('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return '127.0.0.1';
}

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

async function computeSha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function isCopilotEnabled(env?: CloudflareEnv, db?: D1Database): Promise<boolean> {
  const envEnabled = (env?.COPILOT_ENABLED ?? process.env.COPILOT_ENABLED) === 'true';
  if (!envEnabled) {
    return false;
  }

  if (db) {
    try {
      const flag = await db
        .prepare("SELECT enabled FROM runtime_feature_flags WHERE flag_key = 'copilot_enabled' LIMIT 1")
        .first<{ enabled: number }>();
      if (flag && Number(flag.enabled) === 0) {
        return false;
      }
    } catch {
      // Table may not exist yet during unit tests without full migrations; env flag governs
    }
  }

  return true;
}

async function getCachedExplanation(
  cacheKey: string,
  db?: D1Database,
  now = Date.now()
): Promise<CopilotExplainResponse | null> {
  const mem = copilotMemoryCache.get(cacheKey);
  if (mem && mem.expiresAt > now) {
    return mem.payload;
  }

  if (db) {
    try {
      const row = await db
        .prepare('SELECT response_json, expires_at FROM copilot_explanation_cache WHERE cache_key = ? LIMIT 1')
        .bind(cacheKey)
        .first<{ response_json: string; expires_at: string }>();
      if (row && Date.parse(row.expires_at) > now) {
        const parsed = JSON.parse(row.response_json) as CopilotExplainResponse;
        copilotMemoryCache.set(cacheKey, { payload: parsed, expiresAt: Date.parse(row.expires_at) });
        return parsed;
      }
    } catch {
      // Fallback safely on cache read failure
    }
  }

  return null;
}

async function storeCachedExplanation(
  cacheKey: string,
  payload: CopilotExplainResponse,
  db?: D1Database,
  now = Date.now()
): Promise<void> {
  const expiresAtMs = now + COPILOT_CACHE_TTL_MS;
  copilotMemoryCache.set(cacheKey, { payload, expiresAt: expiresAtMs });

  if (db) {
    try {
      await db
        .prepare(
          `INSERT INTO copilot_explanation_cache (cache_key, refcat, lang, methodology_version, response_json, expires_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET response_json = excluded.response_json, expires_at = excluded.expires_at`
        )
        .bind(
          cacheKey,
          payload.refcat,
          payload.lang,
          payload.methodologyVersion,
          JSON.stringify(payload),
          new Date(expiresAtMs).toISOString()
        )
        .run();
    } catch {
      // Non-fatal cache write failure
    }
  }
}

export function createCopilotRoutes(
  providers: ProviderContainer,
  rateLimiter: CopilotIpRateLimiter = defaultCopilotRateLimiter
): Hono<{ Bindings: CloudflareEnv }> {
  const router = new Hono<{ Bindings: CloudflareEnv }>();
  const auditService = new AuditService(providers);

  /**
   * POST /api/v1/copilot/explain
   * Closed-RAG explanation assistant grounded strictly on official dossier facts [F1]..[Fn].
   */
  router.post('/explain', async (c) => {
    const db = c.env?.DB || providers.db;
    const enabled = await isCopilotEnabled(c.env, db);
    if (!enabled) {
      throw new CopilotDisabledError(c.req.path);
    }

    const rate = rateLimiter.consume(resolveIp(c.req));
    if (!rate.allowed) {
      c.header('Retry-After', String(rate.retryAfterSeconds));
      throw new RateLimitExceededError(rate.retryAfterSeconds, c.req.path);
    }

    const contentType = (c.req.header('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      throw new UnsupportedMediaTypeError('application/json', c.req.path);
    }

    const rawBody = await c.req.text();
    if (utf8ByteLength(rawBody) > COPILOT_MAX_BODY_BYTES) {
      throw new InvalidParametersError(
        'Copilot request payload exceeds maximum allowed size',
        [{ name: 'body', reason: `Maximum ${COPILOT_MAX_BODY_BYTES} bytes` }],
        c.req.path
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      throw new InvalidParametersError('Malformed JSON payload', undefined, c.req.path);
    }

    const body = Value.Convert(CopilotExplainRequestSchema, parsedBody) as CopilotExplainRequest;
    const errors = [...Value.Errors(CopilotExplainRequestSchema, body)];
    if (errors.length > 0) {
      throw new InvalidParametersError(
        'Invalid copilot explanation request',
        errors.map((err) => ({
          name: err.path.replace(/^\//, '') || 'body',
          reason: err.message,
        })),
        c.req.path
      );
    }

    const cleanRefcat = body.refcat.replace(/[\s\-_.]/g, '').toUpperCase();
    const lang: CopilotLanguage = body.lang ?? 'es';
    const normalizedQuestion = body.question.trim().replace(/\s+/g, ' ');

    // 1. Pre-check forbidden intent BEFORE calling Workers AI (0 Neurons spent on adversarial prompts)
    const intent = detectForbiddenCopilotIntent(normalizedQuestion);
    if (intent.blocked) {
      const refusal: CopilotExplainResponse = {
        refcat: cleanRefcat,
        lang,
        answer: COPILOT_OUT_OF_SCOPE_MESSAGES[lang],
        citations: [],
        factsUsed: [],
        verified: true,
        fallbackUsed: true,
        rejectedSentencesCount: 0,
        cached: false,
        model: 'deterministic-policy-guard',
        methodologyVersion: METHODOLOGY_VERSION,
        disclaimerKey: 'copilot.disclaimer',
      };
      c.header('Cache-Control', 'no-store');
      return c.json(refusal, 200);
    }

    // 2. Check verified response cache keyed by (refcat, lang, normalizedQuestionHash, methodologyVersion)
    const cacheKey = await computeSha256Hex(
      `${cleanRefcat}|${lang}|${normalizedQuestion.toLowerCase()}|${METHODOLOGY_VERSION}`
    );
    const cached = await getCachedExplanation(cacheKey, db);
    if (cached) {
      c.header('Cache-Control', 'no-store');
      c.header('X-OpenBarrio-Copilot-Cache', 'HIT');
      return c.json({ ...cached, cached: true }, 200);
    }

    // 3. Load official dossier and extract deterministic numbered facts
    const report = await auditService.auditByCadastralReference(
      cleanRefcat,
      undefined,
      undefined,
      getExecutionWaitUntil(c)
    );
    const facts = extractDossierFacts(report);

    // 4. Generate closed-RAG explanation via ICopilotProvider
    if (!providers.copilot) {
      throw new CopilotDisabledError(c.req.path);
    }

    const { rawText, model } = await providers.copilot.generateExplanation({
      question: normalizedQuestion,
      facts,
      lang,
      env: c.env,
    });

    // 5. Deterministic post-verification gate
    const verification = verifyCopilotResponse(rawText, facts, lang);
    const citedSet = new Set(verification.citations);
    const factsUsed = facts.filter((f) => citedSet.has(f.id));

    const responsePayload: CopilotExplainResponse = {
      refcat: cleanRefcat,
      lang,
      answer: verification.answer,
      citations: verification.citations,
      factsUsed,
      verified: verification.verified,
      fallbackUsed: verification.fallbackUsed,
      rejectedSentencesCount: verification.rejectedSentencesCount,
      cached: false,
      model: model || c.env?.COPILOT_MODEL || DEFAULT_COPILOT_MODEL,
      methodologyVersion: report.score.methodologyVersion ?? METHODOLOGY_VERSION,
      disclaimerKey: 'copilot.disclaimer',
    };

    await storeCachedExplanation(cacheKey, responsePayload, db);
    c.header('Cache-Control', 'no-store');
    c.header('X-OpenBarrio-Copilot-Cache', 'MISS');
    return c.json(responsePayload, 200);
  });

  return router;
}
