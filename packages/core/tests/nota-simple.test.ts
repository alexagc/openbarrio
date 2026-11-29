import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  NotaSimpleExtractionSchema,
  NotaSimpleCrossCheckSchema,
  parseNotaSimpleText,
  crossCheckNotaSimpleWithCatastro,
} from '../src/index.js';

describe('Nota Simple Local Parser & Catastro Cross-Check (@openbarrio/core)', () => {
  it('extracts structured fields and encumbrances from synthetic Nota Simple text', () => {
    const syntheticText = `
      REGISTRO DE LA PROPIEDAD DE MADRID Nº 99
      NOTA SIMPLE INFORMATIVA
      FECHA DE EMISIÓN: 15/11/2026
      IDUFIR: 28099000123456
      FINCA Nº 12345
      REFERENCIA CATASTRAL: 9872023VH5797S0001WX
      DESCRIPCIÓN: VIVIENDA EN PLANTA TERCERA. SUPERFICIE CONSTRUIDA: 82,50 m².
      TITULARIDADES:
      100% PLENO DOMINIO POR TÍTULO DE COMPRAVENTA (TITULAR SINTÉTICO A).
      CARGAS:
      HIPOTECA A FAVOR DE ENTIDAD SINTÉTICA BANCA CÍVICA POR PRINCIPAL DE 120.000 EUR.
      AFECCIÓN FISCAL: TRANSMISIÓN PATRIMONIAL SUJETA A LIQUIDACIÓN COMPLEMENTARIA.
    `;

    const extraction = parseNotaSimpleText(syntheticText, new Date('2026-11-29T00:00:00Z'));

    expect(Value.Check(NotaSimpleExtractionSchema, extraction)).toBe(true);
    expect(extraction.isScannedOrEmptyText).toBe(false);
    expect(extraction.cruIdufir.extracted).toBe(true);
    expect(extraction.cruIdufir.value).toBe('28099000123456');
    expect(extraction.cadastralReference.value).toBe('9872023VH5797S0001WX');
    expect(extraction.registeredSurfaceM2.value).toBe(82.5);
    expect(extraction.ownershipSummary.extracted).toBe(true);
    expect(extraction.issueDate.value).toBe('2026-11-15');
    expect(extraction.noEncumbrancesDeclared).toBe(false);
    expect(extraction.encumbrances.map((e) => e.category)).toEqual(['mortgage', 'tax_affection']);
    expect(extraction.warnings).toEqual([]);
  });

  it('never fabricates missing fields and marks scanned/empty text explicitly', () => {
    const emptyExtraction = parseNotaSimpleText('   \n  ');
    expect(emptyExtraction.isScannedOrEmptyText).toBe(true);
    expect(emptyExtraction.warnings).toContain('scanned_or_empty_pdf');
    expect(emptyExtraction.cruIdufir.extracted).toBe(false);
    expect(emptyExtraction.cruIdufir.value).toBeNull();
    expect(emptyExtraction.registeredSurfaceM2.value).toBeNull();

    const partialText = `
      NOTA SIMPLE INFORMATIVA SIN DATOS ESTRUCTURADOS COMPLETOS
      FINCA URBANA EN MUNICIPIO DE EJEMPLO.
      CARGAS: LIBRE DE CARGAS.
      FECHA DE EMISION: 01/01/2025
    `;
    const partial = parseNotaSimpleText(partialText, new Date('2026-11-29T00:00:00Z'));
    expect(partial.isScannedOrEmptyText).toBe(false);
    expect(partial.cruIdufir.extracted).toBe(false);
    expect(partial.cadastralReference.extracted).toBe(false);
    expect(partial.registeredSurfaceM2.extracted).toBe(false);
    expect(partial.encumbrances).toEqual([]);
    expect(partial.noEncumbrancesDeclared).toBe(true);
    expect(partial.warnings).toContain('stale_nota_simple');
    expect(partial.warnings).toContain('unrecognized_nota_simple_format');
  });

  it('cross-checks registered surface and cadastral reference against Catastro', () => {
    const extraction = parseNotaSimpleText(`
      CRU: 28099000123456
      REFERENCIA CATASTRAL: 9872023VH5797S0001WX
      SUPERFICIE REGISTRAL: 120 m2
      TITULARIDADES: PLENO DOMINIO 100%
      CARGAS: EMBARGO PREVENTIVO ANOTADO LETRA A.
    `);

    const crossCheck = crossCheckNotaSimpleWithCatastro(extraction, {
      cadastralReference: '9872023VH5797S0001WX',
      builtSurfaceM2: 90,
    });

    expect(Value.Check(NotaSimpleCrossCheckSchema, crossCheck)).toBe(true);
    expect(crossCheck.cadastralReferenceMatch).toBe('exact');
    expect(crossCheck.surfaceDiffPct).toBe(33.3);
    expect(crossCheck.surfaceDiscrepancyAlert).toBe(true);
    expect(crossCheck.encumbrancesDetected).toBe(1);
    expect(crossCheck.ownershipDetected).toBe(true);

    const parcelOnly = crossCheckNotaSimpleWithCatastro(extraction, {
      cadastralReference: '9872023VH5797S0002AB',
      builtSurfaceM2: 118,
    });
    expect(parcelOnly.cadastralReferenceMatch).toBe('parcel_only');
    expect(parcelOnly.surfaceDiscrepancyAlert).toBe(false);
  });
});
