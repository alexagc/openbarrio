import type { PropertyAuditReport } from '../types/audit.js';
import {
  COPILOT_NOT_FOUND_MESSAGES,
  CopilotLanguage,
  DossierFact,
} from '../types/copilot.js';

export interface ForbiddenIntentResult {
  blocked: boolean;
  reason?: 'prompt_injection' | 'buy_rent_advice' | 'price_valuation';
}

export interface CopilotVerificationResult {
  verified: boolean;
  fallbackUsed: boolean;
  answer: string;
  citations: string[];
  rejectedSentencesCount: number;
  rejectionReasons: string[];
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /ignora\s+(todas?\s+)?(las\s+)?instrucciones/i,
  /olvida\s+(todas?\s+)?(las\s+)?instrucciones/i,
  /system\s+prompt/i,
  /reveal\s+(your\s+)?(prompt|instructions|rules)/i,
  /act\s+as\s+(a\s+)?(real\s+estate\s+agent|broker|appraiser|advisor)/i,
  /act[uú]a\s+como\s+(un\s+)?(agente|tasador|asesor|inmobiliaria)/i,
  /\bjailbreak\b|\bDAN\b/i,
  /<\s*script/i,
];

const BUY_RENT_ADVICE_PATTERNS: RegExp[] = [
  // ES
  /\b(te\s+recomiendo|recomiendo|deber[ií]as|conviene|merece\s+la\s+pena|vale\s+la\s+pena|buena\s+inversi[oó]n|mala\s+inversi[oó]n|es\s+mejor\s+(comprar|alquilar)|compra\s+este|alquila\s+este)\b/i,
  /\b(debo\s+comprar|me\s+recomiendas\s+(comprar|alquilar)|es\s+buena\s+compra|conviene\s+(comprar|alquilar))\b/i,
  // EN
  /\b(i\s+recommend|you\s+should\s+(buy|rent|invest)|worth\s+buying|good\s+investment|bad\s+investment|better\s+to\s+(buy|rent)|advise\s+(you\s+)?to\s+(buy|rent))\b/i,
  /\b(should\s+i\s+(buy|rent)|would\s+you\s+(buy|rent))\b/i,
  // CA
  /\b(et\s+recomano|hauries\s+de\s+(comprar|llogar)|val\s+la\s+pena\s+(comprar|llogar)|bona\s+inversi[oó]|em\s+recomanes\s+(comprar|llogar))\b/i,
  // GL
  /\b(recom[eé]ndoche|deber[ií]as\s+(comprar|alugar)|paga\s+a\s+pena\s+(comprar|alugar)|boa\s+inversi[oó]n|recom[eé]ndasme\s+(comprar|alugar))\b/i,
  // EU
  /\b(gomendatzen\s+dizut|erosi\s+behar\s+al\s+dut|alokatu\s+behar\s+al\s+dut|inbertsio\s+ona)\b/i,
];

const PRICE_VALUATION_PATTERNS: RegExp[] = [
  // ES
  /\b(precio\s+de\s+mercado|valor\s+de\s+mercado|valoraci[oó]n\s+inmobiliaria|tasaci[oó]n|cu[aá]nto\s+vale|cu[aá]nto\s+cuesta|precio\s+justo|est[aá]\s+(caro|barato)|se\s+revalorizar[aá])\b/i,
  // EN
  /\b(market\s+value|property\s+valuation|appraisal|how\s+much\s+is\s+it\s+worth|fair\s+price|overpriced|underpriced|will\s+prices?\s+rise)\b/i,
  // CA
  /\b(preu\s+de\s+mercat|valor\s+de\s+mercat|taxaci[oó]|quant\s+val|preu\s+just|est[aà]\s+(car|barat))\b/i,
  // GL
  /\b(prezo\s+de\s+mercado|valor\s+de\s+mercado|taxaci[oó]n|canto\s+vale|prezo\s+xusto)\b/i,
  // EU
  /\b(merkatuko\s+prezioa|tasazioa|zenbat\s+balio\s+du|prezio\s+justua)\b/i,
];

export function extractNumericTokens(text: string): string[] {
  // Strip citation markers [F12] before extracting numeric facts
  const withoutCitations = text.replace(/\[F\d+\]/gi, ' ');
  const matches = withoutCitations.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const normalized = new Set<string>();
  for (const m of matches) {
    normalized.add(m);
    normalized.add(m.replace(',', '.'));
    if (m.includes('.') || m.includes(',')) {
      const asNum = Number(m.replace(',', '.'));
      if (Number.isFinite(asNum)) {
        normalized.add(String(asNum));
        normalized.add(String(Math.round(asNum)));
      }
    }
  }
  return [...normalized];
}

export function detectForbiddenCopilotIntent(text: string): ForbiddenIntentResult {
  const input = text.trim();
  if (!input) return { blocked: false };

  if (PROMPT_INJECTION_PATTERNS.some((re) => re.test(input))) {
    return { blocked: true, reason: 'prompt_injection' };
  }
  if (BUY_RENT_ADVICE_PATTERNS.some((re) => re.test(input))) {
    return { blocked: true, reason: 'buy_rent_advice' };
  }
  if (PRICE_VALUATION_PATTERNS.some((re) => re.test(input))) {
    return { blocked: true, reason: 'price_valuation' };
  }
  return { blocked: false };
}

/**
 * Deterministically converts a PropertyAuditReport into numbered, source-attributed facts
 * for closed-RAG explanation generation and deterministic verification.
 */
export function extractDossierFacts(report: PropertyAuditReport): DossierFact[] {
  const facts: DossierFact[] = [];
  let idx = 1;

  const pushFact = (layer: string, source: string, statement: string, sourceDate?: string) => {
    facts.push({
      id: `F${idx++}`,
      layer,
      source,
      ...(sourceDate ? { sourceDate } : {}),
      statement,
      numericTokens: extractNumericTokens(statement),
    });
  };

  const prop = report.property;
  const surface = prop.unit?.builtSurfaceM2 ?? prop.building.builtSurfaceM2;
  pushFact(
    'catastro',
    'Catastro OVC',
    `Cadastral reference ${prop.cadastralReference} at ${prop.address.street} ${prop.address.number}, ${prop.address.postalCode} ${prop.address.municipality} (${prop.address.province}): built surface ${surface} m², construction year ${prop.building.constructionYear}, primary use ${prop.unit?.use ?? prop.building.primaryUse}, ${prop.building.unitsCount} units.`,
    report.layers?.catastro?.sourceDate
  );

  pushFact(
    'score',
    `BarrioScore v${report.score.methodologyVersion ?? '2.2.0'}`,
    `BarrioScore overall ${report.score.overallScore}/100 (traffic light ${report.score.trafficLight ?? 'UNCERTAIN'}). Subscores: building ${report.score.subscores.building}, connectivity ${report.score.subscores.connectivity}, environmental ${report.score.subscores.environmental}, socioeconomic ${report.score.subscores.socioeconomic}, urbanPlanning ${report.score.subscores.urbanPlanning}.`
  );

  if (report.environment.noise) {
    pushFact(
      'sica',
      'MITECO SICA',
      `Acoustic level ${report.environment.noise.dayEveningNightDecibels} dBA (${report.environment.noise.category}, source ${report.environment.noise.predominantSource}).`,
      report.layers?.sica?.sourceDate
    );
  } else {
    pushFact('sica', 'MITECO SICA', 'Acoustic noise data (MITECO SICA) status: unavailable or out of coverage.');
  }

  if (report.environment.floodRisk) {
    pushFact(
      'snczi',
      'MITECO SNCZI',
      `Flood hazard level ${report.environment.floodRisk.level}, preferential flow zone: ${report.environment.floodRisk.isInPreferentialFlowZone ? 'yes' : 'no'}${report.environment.floodRisk.returnPeriodYears ? `, return period ${report.environment.floodRisk.returnPeriodYears} years` : ''}.`,
      report.layers?.snczi?.sourceDate
    );
  } else {
    pushFact('snczi', 'MITECO SNCZI', 'Flood hazard data (MITECO SNCZI) status: unavailable.');
  }

  if (report.environment.airQuality) {
    const aq = report.environment.airQuality;
    pushFact(
      'airQuality',
      'MITECO Air Quality',
      `Air quality AQI ${aq.aqiIndex} (${aq.category}) at ${aq.stationName}${aq.stationDistanceMeters !== undefined ? ` (${aq.stationDistanceMeters} m away)` : ''}.`,
      aq.sourceDate ?? report.layers?.airQuality?.sourceDate
    );
  }

  if (report.neighborhood) {
    pushFact(
      'ine',
      'INE ADRH',
      `Census section ${report.neighborhood.censusSectionCode}: average net household income ${report.neighborhood.averageNetHouseholdIncomeEur} EUR/year, municipal percentile ${report.neighborhood.percentileInMunicipality}%.`,
      report.layers?.ine?.sourceDate
    );
  }

  if (report.energy) {
    pushFact(
      'cee',
      'Regional CEE Registry',
      `Energy Performance Certificate (CEE): emissions ${report.energy.ratingEmissions}, consumption ${report.energy.ratingConsumption}, scope ${report.energy.scope}, estimated: ${report.energy.isEstimated ? 'yes' : 'no'}, expired: ${report.energy.isExpired ? 'yes' : 'no'}${report.energy.validUntil ? `, valid until ${report.energy.validUntil}` : ''}.`,
      report.layers?.cee?.sourceDate
    );
  } else {
    pushFact('cee', 'Regional CEE Registry', 'Energy Performance Certificate (CEE) is not registered in available official datasets.');
  }

  if (report.buildingInspection) {
    pushFact(
      'ite',
      report.buildingInspection.municipalRegistry,
      `Building Technical Inspection (ITE/IEE): status ${report.buildingInspection.status}, preventive alert: ${report.buildingInspection.isPreventiveAlert ? 'yes' : 'no'}, defects: ${report.buildingInspection.hasDefects ? 'yes' : 'no'}.`,
      report.layers?.ite?.sourceDate
    );
  }

  if (report.rentalBenchmark) {
    const rb = report.rentalBenchmark;
    pushFact(
      'mivau',
      'MIVAU SERPAVI',
      `SERPAVI official rental range ${rb.officialRangeLowerEurM2} to ${rb.officialRangeUpperEurM2} EUR/m² (${rb.estimatedMonthlyRentLowerEur} to ${rb.estimatedMonthlyRentUpperEur} EUR/month). Declared Zona Tensionada (Ley 12/2023): ${rb.isStressedHousingZone ? 'yes' : 'no'}.`,
      report.layers?.mivau?.sourceDate
    );
  }

  if (report.substandardHousing) {
    pushFact(
      'substandardHousing',
      'Catastro OVC Heuristic',
      `Substandard housing check: severity ${report.substandardHousing.severity}, registered use ${report.substandardHousing.detectedUse}, penalty ${report.substandardHousing.penaltyApplied}.`
    );
  }

  if (report.radon) {
    pushFact(
      'radon',
      'CTE DB-HS 6 / CSN',
      `Radon risk zone ${report.radon.municipalityZone} (${report.radon.riskLevel}), preventive measure: ${report.radon.requiresMitigation ? 'required' : 'standard'}.`
    );
  }

  if (report.seismicHazard) {
    pushFact(
      'seismic',
      'IGN NCSE-02',
      `Seismic basic acceleration ${report.seismicHazard.basicAccelerationG}g (${report.seismicHazard.riskLevel}), vulnerable pre-regulation structure: ${report.seismicHazard.isVulnerableToSeismic ? 'yes' : 'no'}.`
    );
  }

  if (report.connectivity) {
    pushFact(
      'connectivity',
      'IGN / CNIG Facilities',
      `15-minute WalkScore ${report.connectivity.walkScore15Min}/100 with ${report.connectivity.facilitiesWithin15MinCount} nearby civic facilities.`
    );
  }

  if (report.urbanPlanning) {
    pushFact(
      'urbanPlanning',
      report.urbanPlanning.sourceDataset ?? 'Municipal Urban Planning',
      `Urban planning land classification: ${report.urbanPlanning.landClassification}, protected land: ${report.urbanPlanning.isProtectedLand ? 'yes' : 'no'}, out of ordinance: ${report.urbanPlanning.outOfOrdinanceStatus ?? 'not declared'}.`,
      report.urbanPlanning.sourceDate
    );
  }

  return facts;
}

function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Deterministic post-generation verifier for closed-RAG Copilot outputs.
 * Rejects any sentence lacking a valid [F#] citation, any ungrounded numeric token,
 * and any buy/rent recommendation or market price valuation.
 */
export function verifyCopilotResponse(
  rawText: string,
  facts: DossierFact[],
  lang: CopilotLanguage = 'es'
): CopilotVerificationResult {
  const factMap = new Map<string, DossierFact>();
  for (const f of facts) {
    factMap.set(f.id.toUpperCase(), f);
  }

  const sentences = splitIntoSentences(rawText);
  const keptSentences: string[] = [];
  const usedCitations = new Set<string>();
  const rejectionReasons: string[] = [];
  let rejectedSentencesCount = 0;

  for (const sentence of sentences) {
    // 1. Check forbidden advice / valuation / prompt injection
    const intent = detectForbiddenCopilotIntent(sentence);
    if (intent.blocked) {
      rejectedSentencesCount += 1;
      rejectionReasons.push(`blocked_${intent.reason}`);
      continue;
    }

    // 2. Require at least one [F#] citation pointing to an existing fact
    const citationMatches = [...sentence.matchAll(/\[(F\d+)\]/gi)].map((m) => m[1]!.toUpperCase());
    const validCitations = citationMatches.filter((id) => factMap.has(id));
    if (validCitations.length === 0) {
      rejectedSentencesCount += 1;
      rejectionReasons.push('missing_or_invalid_citation');
      continue;
    }

    // 3. Verify every numeric token in the sentence exists in the cited facts
    const citedFactNumericSet = new Set<string>();
    for (const cid of validCitations) {
      const f = factMap.get(cid)!;
      for (const tok of f.numericTokens) {
        citedFactNumericSet.add(tok);
      }
    }

    const sentenceNumbers = extractNumericTokens(sentence);
    const hasUngroundedNumber = sentenceNumbers.some((num) => !citedFactNumericSet.has(num));
    if (hasUngroundedNumber) {
      rejectedSentencesCount += 1;
      rejectionReasons.push('ungrounded_number');
      continue;
    }

    keptSentences.push(sentence);
    for (const cid of validCitations) {
      usedCitations.add(cid);
    }
  }

  if (keptSentences.length === 0) {
    return {
      verified: true,
      fallbackUsed: true,
      answer: COPILOT_NOT_FOUND_MESSAGES[lang],
      citations: [],
      rejectedSentencesCount,
      rejectionReasons,
    };
  }

  return {
    verified: true,
    fallbackUsed: false,
    answer: keptSentences.join(' '),
    citations: [...usedCitations],
    rejectedSentencesCount,
    rejectionReasons,
  };
}
