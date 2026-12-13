/**
 * Cloudflare Workers Runtime Environment & Bindings.
 */

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta?: unknown }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
  exec(query: string): Promise<unknown>;
}

export interface R2ObjectBody {
  body: ReadableStream;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
  blob(): Promise<Blob>;
  httpEtag?: string;
  size: number;
}

export interface R2Bucket {
  get(key: string, options?: { range?: { offset?: number; length?: number; suffix?: number } } | unknown): Promise<R2ObjectBody | null>;
  put(key: string, value: unknown, options?: unknown): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
}

export interface WorkersAiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface CloudflareEnv {
  DB?: D1Database;
  TILES_BUCKET?: R2Bucket;
  AI?: WorkersAiBinding;
  ENVIRONMENT?: string;
  ALLOWED_ORIGINS?: string;
  COPILOT_ENABLED?: string;
  COPILOT_MODEL?: string;
  COPILOT_LOCAL_LLM_URL?: string;
}

export interface ScheduledController {
  readonly scheduledTime: number;
  readonly cron: string;
  noRetry(): void;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export type AppBindings = CloudflareEnv;
