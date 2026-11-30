import { Type, Static } from '@sinclair/typebox';

export const LandClassificationSchema = Type.Union([
  Type.Literal('URBAN_CONSOLIDATED'),
  Type.Literal('URBAN_UNCONSOLIDATED'),
  Type.Literal('DEVELOPABLE'),
  Type.Literal('RUSTIC_PROTECTED'),
  Type.Literal('RUSTIC_COMMON'),
  Type.Literal('UNKNOWN'),
]);

export const PilotRegionSchema = Type.Union([
  Type.Literal('MADRID'),
  Type.Literal('EUSKADI'),
]);

export const OutOfOrdinanceStatusSchema = Type.Union([
  Type.Literal('CONFORMING'),
  Type.Literal('OUT_OF_ORDINANCE'),
  Type.Literal('PARTIAL'),
]);

export const UrbanPlanningDataSchema = Type.Object({
  landClassification: LandClassificationSchema,
  zoningCode: Type.Optional(Type.String({ description: 'Municipal zoning code e.g. NZ-3, RU-1' })),
  isProtectedLand: Type.Boolean({ description: 'Flagged if parcel intersects environmental or cultural protection' }),
  declaredRenovationsCount: Type.Number({ minimum: 0, description: 'Official alterations recorded in Catastro DNPHP' }),
  lastRenovationYear: Type.Union([Type.Number(), Type.Null()], { description: 'Year of last major structural renovation' }),
  isStressedHousingZone: Type.Boolean({ description: 'Declared stressed housing market subject to statutory rent caps' }),
  pilotRegion: Type.Optional(PilotRegionSchema),
  rawClassificationLabel: Type.Optional(Type.String({ description: 'Original regional/municipal classification label' })),
  ordinanceLabel: Type.Optional(Type.String({ description: 'Original municipal zoning ordinance description' })),
  outOfOrdinanceStatus: Type.Optional(
    Type.Union([OutOfOrdinanceStatusSchema, Type.Null()], {
      description: 'Official out-of-ordinance (fuera de ordenación) status, surfaced only if explicitly present in source',
    })
  ),
  sourceDataset: Type.Optional(Type.String()),
  sourceDate: Type.Optional(Type.String()),
  municipalityOfficialNotice: Type.Optional(
    Type.Boolean({ description: 'Indicates mandatory disclaimer that official binding planning rests with the municipality' })
  ),
});

export type LandClassification = Static<typeof LandClassificationSchema>;
export type PilotRegion = Static<typeof PilotRegionSchema>;
export type OutOfOrdinanceStatus = Static<typeof OutOfOrdinanceStatusSchema>;
export type UrbanPlanningData = Static<typeof UrbanPlanningDataSchema>;
