import { Type, Static } from '@sinclair/typebox';

export const CopilotLanguageSchema = Type.Union([
  Type.Literal('es'),
  Type.Literal('en'),
  Type.Literal('ca'),
  Type.Literal('gl'),
  Type.Literal('eu'),
]);

export type CopilotLanguage = Static<typeof CopilotLanguageSchema>;

export const DossierFactSchema = Type.Object({
  id: Type.String({ pattern: '^F[0-9]+$' }),
  layer: Type.String(),
  source: Type.String(),
  sourceDate: Type.Optional(Type.String()),
  statement: Type.String(),
  numericTokens: Type.Array(Type.String()),
});

export type DossierFact = Static<typeof DossierFactSchema>;

export const CopilotExplainRequestSchema = Type.Object(
  {
    refcat: Type.String({ pattern: '^[0-9A-Za-z]{14,20}$' }),
    question: Type.String({ minLength: 3, maxLength: 400 }),
    lang: Type.Optional(CopilotLanguageSchema),
  },
  { additionalProperties: false }
);

export type CopilotExplainRequest = Static<typeof CopilotExplainRequestSchema>;

export const CopilotExplainResponseSchema = Type.Object({
  refcat: Type.String(),
  lang: CopilotLanguageSchema,
  answer: Type.String(),
  citations: Type.Array(Type.String()),
  factsUsed: Type.Array(DossierFactSchema),
  verified: Type.Boolean(),
  fallbackUsed: Type.Boolean(),
  rejectedSentencesCount: Type.Integer({ minimum: 0 }),
  cached: Type.Boolean(),
  model: Type.String(),
  methodologyVersion: Type.String(),
  disclaimerKey: Type.String(),
});

export type CopilotExplainResponse = Static<typeof CopilotExplainResponseSchema>;

export const COPILOT_NOT_FOUND_MESSAGES: Record<CopilotLanguage, string> = {
  es: 'No consta en los registros oficiales consultados para esta propiedad.',
  en: 'Not recorded in the official public registries consulted for this property.',
  ca: 'No consta als registres oficials consultats per a aquesta propietat.',
  gl: 'Non consta nos rexistros oficiais consultados para esta propiedade.',
  eu: 'Ez da ageri jabetza honetarako kontsultatutako erregistro ofizialetan.',
};

export const COPILOT_OUT_OF_SCOPE_MESSAGES: Record<CopilotLanguage, string> = {
  es: 'No consta: este asistente solo explica datos oficiales del dossier y no realiza valoraciones económicas ni recomendaciones de compra o alquiler.',
  en: 'Not applicable: this assistant only explains official dossier records and never provides price valuations or buy/rent advice.',
  ca: 'No consta: aquest assistent només explica dades oficials del dossier i no fa valoracions econòmiques ni recomanacions de compra o lloguer.',
  gl: 'Non consta: este asistente só explica datos oficiais do dossier e non realiza valoracións económicas nin recomendacións de compra ou aluguer.',
  eu: 'Ez dagokio: laguntzaile honek dosierreko datu ofizialak soilik azaltzen ditu, eta ez du prezio-baloraziorik edo erosteko/alokatzeko gomendiorik ematen.',
};
