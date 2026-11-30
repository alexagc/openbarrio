import { Type, type Static } from '@sinclair/typebox';

export const SecurityGranularitySchema = Type.Union([
  Type.Literal('municipality'),
  Type.Literal('provincial_rural_remainder'),
]);

export const SecurityTimePointSchema = Type.Object({
  period: Type.String({ minLength: 1 }),
  totalOffensesPer1000Hab: Type.Number({ minimum: 0 }),
  conventionalPer1000Hab: Type.Optional(Type.Number({ minimum: 0 })),
  homeBurglariesPer1000Hab: Type.Optional(Type.Number({ minimum: 0 })),
});

/**
 * Informative citizen security statistical context from Ministerio del Interior (SEC).
 * Always carries zero weight in BarrioScore and explicitly declares municipal or
 * provincial-rural-remainder granularity limits.
 */
export const MunicipalSecurityDataSchema = Type.Object({
  municipalityCode: Type.String({ minLength: 1 }),
  municipalityName: Type.String({ minLength: 1 }),
  provinceCode: Type.Optional(Type.String()),
  provinceName: Type.Optional(Type.String()),
  granularity: SecurityGranularitySchema,
  populationRef: Type.Number({ minimum: 1 }),
  periodLabel: Type.String({ minLength: 1 }),
  sourceDate: Type.String({ minLength: 1 }),
  totalOffensesPer1000Hab: Type.Number({ minimum: 0 }),
  conventionalOffensesPer1000Hab: Type.Number({ minimum: 0 }),
  homeBurglariesPer1000Hab: Type.Number({ minimum: 0 }),
  yoyChangePct: Type.Number(),
  historicalSeries: Type.Array(SecurityTimePointSchema),
  autonomousCommunityName: Type.String({ minLength: 1 }),
  autonomousCommunityRatePer1000Hab: Type.Number({ minimum: 0 }),
  nationalRatePer1000Hab: Type.Number({ minimum: 0 }),
  informativeOnly: Type.Literal(true),
});

export type SecurityGranularity = Static<typeof SecurityGranularitySchema>;
export type SecurityTimePoint = Static<typeof SecurityTimePointSchema>;
export type MunicipalSecurityData = Static<typeof MunicipalSecurityDataSchema>;
