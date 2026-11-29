import { Type, type Static, type TSchema } from '@sinclair/typebox';
import { isCadastralReference } from './catastro.js';

export const NotaSimpleConfidenceSchema = Type.Union([
  Type.Literal('high'),
  Type.Literal('medium'),
  Type.Literal('none'),
]);

export type NotaSimpleConfidence = Static<typeof NotaSimpleConfidenceSchema>;

export const NotaSimpleEncumbranceCategorySchema = Type.Union([
  Type.Literal('mortgage'),
  Type.Literal('embargo'),
  Type.Literal('easement'),
  Type.Literal('usufruct'),
  Type.Literal('tax_affection'),
  Type.Literal('resolutory_condition'),
  Type.Literal('other'),
]);

export type NotaSimpleEncumbranceCategory = Static<typeof NotaSimpleEncumbranceCategorySchema>;

export const NotaSimpleEncumbranceSchema = Type.Object(
  {
    category: NotaSimpleEncumbranceCategorySchema,
    label: Type.String(),
    excerpt: Type.String(),
  },
  { additionalProperties: false }
);

export type NotaSimpleEncumbrance = Static<typeof NotaSimpleEncumbranceSchema>;

function createNullableFieldSchema<T extends TSchema>(valueSchema: T) {
  return Type.Object(
    {
      value: Type.Union([valueSchema, Type.Null()]),
      extracted: Type.Boolean(),
      confidence: NotaSimpleConfidenceSchema,
      rawSnippet: Type.Optional(Type.String()),
    },
    { additionalProperties: false }
  );
}

export const NotaSimpleStringFieldSchema = createNullableFieldSchema(Type.String());
export const NotaSimpleNumberFieldSchema = createNullableFieldSchema(Type.Number());

export interface NotaSimpleField<T> {
  value: T | null;
  extracted: boolean;
  confidence: NotaSimpleConfidence;
  rawSnippet?: string;
}

export const NotaSimpleExtractionSchema = Type.Object(
  {
    cruIdufir: NotaSimpleStringFieldSchema,
    cadastralReference: NotaSimpleStringFieldSchema,
    registeredSurfaceM2: NotaSimpleNumberFieldSchema,
    ownershipSummary: NotaSimpleStringFieldSchema,
    issueDate: NotaSimpleStringFieldSchema,
    encumbrances: Type.Array(NotaSimpleEncumbranceSchema),
    noEncumbrancesDeclared: Type.Boolean(),
    isScannedOrEmptyText: Type.Boolean(),
    warnings: Type.Array(Type.String()),
  },
  { additionalProperties: false }
);

export type NotaSimpleExtraction = Static<typeof NotaSimpleExtractionSchema>;

export const NotaSimpleCadastralMatchSchema = Type.Union([
  Type.Literal('exact'),
  Type.Literal('parcel_only'),
  Type.Literal('mismatch'),
  Type.Literal('unavailable'),
]);

export type NotaSimpleCadastralMatch = Static<typeof NotaSimpleCadastralMatchSchema>;

export const NotaSimpleCrossCheckSchema = Type.Object(
  {
    cadastralReferenceMatch: NotaSimpleCadastralMatchSchema,
    registeredSurfaceM2: Type.Union([Type.Number(), Type.Null()]),
    cadastralSurfaceM2: Type.Union([Type.Number(), Type.Null()]),
    surfaceDiffPct: Type.Union([Type.Number(), Type.Null()]),
    surfaceDiscrepancyAlert: Type.Boolean(),
    encumbrancesDetected: Type.Number({ minimum: 0 }),
    ownershipDetected: Type.Boolean(),
  },
  { additionalProperties: false }
);

export type NotaSimpleCrossCheck = Static<typeof NotaSimpleCrossCheckSchema>;

export const NOTA_SIMPLE_STALE_DAYS = 90;
export const NOTA_SIMPLE_SURFACE_ALERT_PCT = 15;

const MIN_EXTRACTABLE_TEXT_LENGTH = 40;

function unextractedField<T>(): NotaSimpleField<T> {
  return { value: null, extracted: false, confidence: 'none' };
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseLocalizedDecimal(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let normalized = trimmed;
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(trimmed)) {
    normalized = trimmed.replace(/\./g, '').replace(',', '.');
  } else if (trimmed.includes(',') && !trimmed.includes('.')) {
    normalized = trimmed.replace(',', '.');
  }
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null;
}

function extractCruIdufir(text: string): NotaSimpleField<string> {
  const labeled = /(?:IDUFIR|CRU|C[ÓO]DIGO\s+REGISTRAL\s+[ÚU]NICO)\s*(?:N[º°.:-]|\s|:)*(\d{14})\b/i.exec(text);
  if (labeled?.[1]) {
    return {
      value: labeled[1],
      extracted: true,
      confidence: 'high',
      rawSnippet: labeled[0].trim().slice(0, 120),
    };
  }
  return unextractedField<string>();
}

function extractCadastralRef(text: string): NotaSimpleField<string> {
  const labeled = /(?:REFERENCIA\s+CATASTRAL|REF\.?\s*CATASTRAL)\s*[:.-]?\s*([0-9A-Z\s-]{14,26})/i.exec(text);
  if (labeled?.[1]) {
    const candidate = labeled[1].split(/[\s\n,;]+/)[0]?.replace(/[-_.]/g, '').toUpperCase() ?? '';
    if (isCadastralReference(candidate)) {
      return {
        value: candidate,
        extracted: true,
        confidence: 'high',
        rawSnippet: labeled[0].trim().slice(0, 120),
      };
    }
    const mergedCandidate = labeled[1].replace(/[\s\-_.]/g, '').toUpperCase().slice(0, 20);
    if (isCadastralReference(mergedCandidate)) {
      return {
        value: mergedCandidate,
        extracted: true,
        confidence: 'medium',
        rawSnippet: labeled[0].trim().slice(0, 120),
      };
    }
  }

  const standaloneMatches = text.match(/\b[0-9A-Z]{7}[A-Z]{2}[0-9]{4}[A-Z](?:[0-9]{4}[A-Z]{2})?\b/gi) ?? [];
  for (const match of standaloneMatches) {
    const clean = match.toUpperCase();
    if (isCadastralReference(clean)) {
      return {
        value: clean,
        extracted: true,
        confidence: 'medium',
        rawSnippet: clean,
      };
    }
  }

  return unextractedField<string>();
}

function extractRegisteredSurface(text: string): NotaSimpleField<number> {
  const patterns: Array<{ regex: RegExp; confidence: NotaSimpleConfidence }> = [
    {
      regex:
        /SUPERFICIE\s+(?:CONSTRUIDA|REGISTRAL|TOTAL|EDIFICADA|ÚTIL|UTIL)\s*(?:DE|:|-)?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m2|m²|metros?\s+cuadrados?)/i,
      confidence: 'high',
    },
    {
      regex:
        /(?:TIENE\s+UNA\s+SUPERFICIE|CON\s+UNA\s+SUPERFICIE|MIDE)\s*(?:DE|:)?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m2|m²|metros?\s+cuadrados?)/i,
      confidence: 'medium',
    },
  ];

  for (const { regex, confidence } of patterns) {
    const match = regex.exec(text);
    if (match?.[1]) {
      const value = parseLocalizedDecimal(match[1]);
      if (value !== null) {
        return {
          value,
          extracted: true,
          confidence,
          rawSnippet: match[0].trim().slice(0, 120),
        };
      }
    }
  }

  return unextractedField<number>();
}

function extractOwnershipSummary(text: string): NotaSimpleField<string> {
  const sectionMatch =
    /(?:TITULARIDADES?|TITULAR(?:ES)?(?:\s+ACTUAL(?:ES)?)?)\s*[:.-]?\s*\n?([\s\S]{10,420}?)(?=\n\s*(?:CARGAS|DESCRIPCI[ÓO]N|ASIENTOS|OBSERVACIONES|FECHA\s+DE\s+EMISI[ÓO]N|$))/i.exec(
      text
    );
  if (sectionMatch?.[1]) {
    const cleaned = sectionMatch[1].replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleaned.length >= 6) {
      return {
        value: cleaned.slice(0, 240),
        extracted: true,
        confidence: 'high',
        rawSnippet: cleaned.slice(0, 140),
      };
    }
  }

  const inlineMatch =
    /((?:PLENO\s+DOMINIO|USUFRUCTO|NUDA\s+PROPIEDAD|MITAD\s+INDIVISA|GANANCIAL)\b[^\n]{0,180})/i.exec(text);
  if (inlineMatch?.[1]) {
    const cleaned = inlineMatch[1].replace(/\s+/g, ' ').trim();
    return {
      value: cleaned.slice(0, 200),
      extracted: true,
      confidence: 'medium',
      rawSnippet: cleaned.slice(0, 140),
    };
  }

  return unextractedField<string>();
}

function parseIssueDateIso(day: number, month: number, year: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractIssueDate(text: string): NotaSimpleField<string> {
  const labeledSlash =
    /(?:FECHA\s+(?:DE\s+)?(?:EMISI[ÓO]N|EXPEDICI[ÓO]N)|EXPEDIDA\s+EL)\s*[:.-]?\s*(\d{1,2})[/-](\d{1,2})[/-](\d{4})/i.exec(
      text
    );
  if (labeledSlash) {
    const iso = parseIssueDateIso(
      Number(labeledSlash[1]),
      Number(labeledSlash[2]),
      Number(labeledSlash[3])
    );
    if (iso) {
      return {
        value: iso,
        extracted: true,
        confidence: 'high',
        rawSnippet: labeledSlash[0].trim(),
      };
    }
  }

  const labeledIso =
    /(?:FECHA\s+(?:DE\s+)?(?:EMISI[ÓO]N|EXPEDICI[ÓO]N)|EXPEDIDA\s+EL)\s*[:.-]?\s*(\d{4})-(\d{2})-(\d{2})/i.exec(
      text
    );
  if (labeledIso) {
    const iso = parseIssueDateIso(
      Number(labeledIso[3]),
      Number(labeledIso[2]),
      Number(labeledIso[1])
    );
    if (iso) {
      return {
        value: iso,
        extracted: true,
        confidence: 'high',
        rawSnippet: labeledIso[0].trim(),
      };
    }
  }

  return unextractedField<string>();
}

const ENCUMBRANCE_RULES: Array<{
  category: NotaSimpleEncumbranceCategory;
  label: string;
  pattern: RegExp;
}> = [
  {
    category: 'mortgage',
    label: 'Mortgage / Loan Charge',
    pattern: /\bHIPOTECA\b/i,
  },
  {
    category: 'embargo',
    label: 'Embargo / Judicial Seizure',
    pattern: /\b(?:EMBARGO|ANOTACI[ÓO]N\s+PREVENTIVA\s+DE\s+EMBARGO)\b/i,
  },
  {
    category: 'easement',
    label: 'Easement / Right of Way',
    pattern: /\bSERVIDUMBRE\b/i,
  },
  {
    category: 'usufruct',
    label: 'Usufruct / Life Estate',
    pattern: /\bUSUFRUCTO\b/i,
  },
  {
    category: 'tax_affection',
    label: 'Fiscal / Tax Affection',
    pattern: /\bAFECCI[ÓO]N\s+FISCAL\b|\bAFECTA\s+AL\s+PAGO\s+DE\s+IMPUESTOS\b/i,
  },
  {
    category: 'resolutory_condition',
    label: 'Resolutory Condition / Limitation',
    pattern: /\bCONDICI[ÓO]N\s+RESOLUTORIA\b|\bPROHIBICI[ÓO]N\s+DE\s+DISPONER\b/i,
  },
];

function extractEncumbrances(text: string): {
  encumbrances: NotaSimpleEncumbrance[];
  noEncumbrancesDeclared: boolean;
} {
  const chargesSectionMatch =
    /\bCARGAS\b\s*[:.-]?\s*\n?([\s\S]{0,1600}?)(?=\n\s*(?:OBSERVACIONES|ASIENTOS\s+PENDIENTES|ADVERTENCIAS|FECHA\s+DE\s+EMISI[ÓO]N|$))/i.exec(
      text
    );
  const scanTarget = chargesSectionMatch?.[1] ?? text;

  const explicitlyFree =
    /\b(?:SIN\s+CARGAS|LIBRE\s+DE\s+CARGAS|NO\s+CONSTA[N]?\s+CARGAS|CARECE\s+DE\s+CARGAS)\b/i.test(
      scanTarget
    );

  const lines = scanTarget
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const encumbrances: NotaSimpleEncumbrance[] = [];
  const seenExcerpts = new Set<string>();

  for (const line of lines) {
    if (/\b(?:SIN\s+CARGAS|LIBRE\s+DE\s+CARGAS|CARECE\s+DE\s+CARGAS)\b/i.test(line)) {
      continue;
    }
    for (const rule of ENCUMBRANCE_RULES) {
      if (rule.pattern.test(line)) {
        const excerpt = line.slice(0, 220);
        const dedupeKey = `${rule.category}:${excerpt.toLowerCase()}`;
        if (!seenExcerpts.has(dedupeKey)) {
          seenExcerpts.add(dedupeKey);
          encumbrances.push({
            category: rule.category,
            label: rule.label,
            excerpt,
          });
        }
        break;
      }
    }
  }

  return {
    encumbrances,
    noEncumbrancesDeclared: explicitlyFree && encumbrances.length === 0,
  };
}

/**
 * Pure deterministic parser for Spanish Nota Simple Informativa text extracted in-browser.
 * Never fabricates missing values: unparsed fields always return `{ value: null, extracted: false, confidence: 'none' }`.
 */
export function parseNotaSimpleText(rawText: string, now: Date = new Date()): NotaSimpleExtraction {
  const text = normalizeWhitespace(rawText);
  const warnings: string[] = [];

  if (text.length < MIN_EXTRACTABLE_TEXT_LENGTH) {
    return {
      cruIdufir: unextractedField<string>(),
      cadastralReference: unextractedField<string>(),
      registeredSurfaceM2: unextractedField<number>(),
      ownershipSummary: unextractedField<string>(),
      issueDate: unextractedField<string>(),
      encumbrances: [],
      noEncumbrancesDeclared: false,
      isScannedOrEmptyText: true,
      warnings: ['scanned_or_empty_pdf'],
    };
  }

  const cruIdufir = extractCruIdufir(text);
  const cadastralReference = extractCadastralRef(text);
  const registeredSurfaceM2 = extractRegisteredSurface(text);
  const ownershipSummary = extractOwnershipSummary(text);
  const issueDate = extractIssueDate(text);
  const { encumbrances, noEncumbrancesDeclared } = extractEncumbrances(text);

  if (issueDate.extracted && issueDate.value) {
    const parsedMs = Date.parse(`${issueDate.value}T00:00:00Z`);
    if (Number.isFinite(parsedMs)) {
      const ageDays = Math.floor((now.getTime() - parsedMs) / 86_400_000);
      if (ageDays > NOTA_SIMPLE_STALE_DAYS) {
        warnings.push('stale_nota_simple');
      }
    }
  }

  if (
    !cruIdufir.extracted &&
    !cadastralReference.extracted &&
    !registeredSurfaceM2.extracted &&
    !ownershipSummary.extracted
  ) {
    warnings.push('unrecognized_nota_simple_format');
  }

  return {
    cruIdufir,
    cadastralReference,
    registeredSurfaceM2,
    ownershipSummary,
    issueDate,
    encumbrances,
    noEncumbrancesDeclared,
    isScannedOrEmptyText: false,
    warnings,
  };
}

/**
 * Cross-checks in-memory Nota Simple fields against official Catastro data.
 */
export function crossCheckNotaSimpleWithCatastro(
  extraction: NotaSimpleExtraction,
  catastroInput: {
    cadastralReference?: string | null;
    builtSurfaceM2?: number | null;
  }
): NotaSimpleCrossCheck {
  const regRef = extraction.cadastralReference.value?.trim().toUpperCase() ?? null;
  const catRef = catastroInput.cadastralReference?.trim().toUpperCase() ?? null;

  let cadastralReferenceMatch: NotaSimpleCadastralMatch = 'unavailable';
  if (regRef && catRef) {
    if (regRef === catRef) {
      cadastralReferenceMatch = 'exact';
    } else if (regRef.slice(0, 14) === catRef.slice(0, 14)) {
      cadastralReferenceMatch = 'parcel_only';
    } else {
      cadastralReferenceMatch = 'mismatch';
    }
  }

  const regSurface = extraction.registeredSurfaceM2.value;
  const catSurface =
    typeof catastroInput.builtSurfaceM2 === 'number' && catastroInput.builtSurfaceM2 > 0
      ? catastroInput.builtSurfaceM2
      : null;

  let surfaceDiffPct: number | null = null;
  let surfaceDiscrepancyAlert = false;
  if (regSurface !== null && catSurface !== null) {
    surfaceDiffPct = Math.round((Math.abs(regSurface - catSurface) / catSurface) * 1000) / 10;
    surfaceDiscrepancyAlert = surfaceDiffPct > NOTA_SIMPLE_SURFACE_ALERT_PCT;
  }

  return {
    cadastralReferenceMatch,
    registeredSurfaceM2: regSurface,
    cadastralSurfaceM2: catSurface,
    surfaceDiffPct,
    surfaceDiscrepancyAlert,
    encumbrancesDetected: extraction.encumbrances.length,
    ownershipDetected: extraction.ownershipSummary.extracted,
  };
}
