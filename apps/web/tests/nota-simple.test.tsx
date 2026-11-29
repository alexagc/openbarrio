import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { NotaSimpleCard } from '../src/components/dossier/NotaSimpleCard';

/**
 * Generates a minimal valid synthetic PDF binary in memory with plain Helvetica text lines.
 * Used strictly for local client-side parser tests — never real registry documents.
 */
function buildSyntheticPdfBytes(lines: string[]): Uint8Array {
  const escapedLines = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );

  const streamCommands =
    lines.length > 0
      ? [
          'BT',
          '/F1 10 Tf',
          '50 750 Td',
          ...escapedLines.map((l, idx) => (idx === 0 ? `(${l}) Tj` : `0 -14 Td (${l}) Tj`)),
          'ET',
        ].join('\n')
      : 'q Q';

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamCommands.length} >>\nstream\n${streamCommands}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}

function createSyntheticPdfFile(name: string, lines: string[]): File {
  const bytes = buildSyntheticPdfBytes(lines);
  const file = new File([bytes], name, { type: 'application/pdf' });
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
  }
  return file;
}

describe('Nota Simple Local PDF Analyzer (100% Client-Side)', () => {
  const originalFetch = globalThis.fetch;
  const originalXhrOpen = window.XMLHttpRequest.prototype.open;
  const originalSendBeacon = navigator.sendBeacon;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.XMLHttpRequest.prototype.open = originalXhrOpen;
    if (originalSendBeacon) {
      Object.defineProperty(navigator, 'sendBeacon', {
        configurable: true,
        value: originalSendBeacon,
      });
    }
    vi.restoreAllMocks();
  });

  it('analyzes synthetic Nota Simple PDF locally with zero network requests and zero storage persistence', async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new Error('NETWORK_FORBIDDEN'));
    globalThis.fetch = fetchSpy;
    const xhrOpenSpy = vi.fn(() => {
      throw new Error('XHR_FORBIDDEN');
    });
    window.XMLHttpRequest.prototype.open = xhrOpenSpy as unknown as typeof window.XMLHttpRequest.prototype.open;
    const beaconSpy = vi.fn(() => false);
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: beaconSpy,
    });

    const sentinelOwner = 'SYNTHETIC-OWNER-TOKEN-9988';
    const sentinelMortgage = 'SYNTHETIC-MORTGAGE-TOKEN-7766';

    render(
      <LanguageProvider>
        <NotaSimpleCard cadastralReference="9872023VH5797S0001WX" cadastralSurfaceM2={80} />
      </LanguageProvider>
    );

    expect(screen.getByTestId('nota-simple-legal-disclaimer')).toBeTruthy();

    const file = createSyntheticPdfFile('nota-simple-sintetica.pdf', [
      'NOTA SIMPLE INFORMATIVA SINTETICA',
      'FECHA DE EMISION: 20/11/2026',
      'IDUFIR: 28099000123456',
      'REFERENCIA CATASTRAL: 9872023VH5797S0001WX',
      'SUPERFICIE CONSTRUIDA: 110 m2',
      `TITULARIDADES: 100% PLENO DOMINIO ${sentinelOwner}`,
      'CARGAS:',
      `HIPOTECA VOLUNTARIA ${sentinelMortgage} POR 100000 EUR`,
    ]);

    const input = screen.getByTestId('nota-simple-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('nota-simple-results')).toBeTruthy();
    });

    expect(screen.getByText('28099000123456')).toBeTruthy();
    expect(screen.getByText('9872023VH5797S0001WX')).toBeTruthy();
    expect(screen.getByText('110 m²')).toBeTruthy();
    expect(screen.getByTestId('nota-simple-encumbrances').textContent).toContain(sentinelMortgage);
    expect(screen.getByTestId('nota-simple-crosscheck').textContent).toContain('37.5%');

    // Critical privacy assertion: zero network requests emitted during PDF upload, parse, and render
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpenSpy).not.toHaveBeenCalled();
    expect(beaconSpy).not.toHaveBeenCalled();

    // Critical privacy assertion: no PDF content persisted to browser storage
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    // Clear from memory removes extracted sensitive content from DOM
    fireEvent.click(screen.getByTestId('nota-simple-clear-btn'));
    expect(screen.queryByTestId('nota-simple-results')).toBeNull();
  });

  it('flags scanned/image-only PDFs cleanly without inventing data', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    render(
      <LanguageProvider>
        <NotaSimpleCard />
      </LanguageProvider>
    );

    const emptyPdf = createSyntheticPdfFile('escaneado-sintetico.pdf', []);
    fireEvent.change(screen.getByTestId('nota-simple-file-input'), {
      target: { files: [emptyPdf] },
    });

    await waitFor(() => {
      expect(screen.getByTestId('nota-simple-scanned-warning')).toBeTruthy();
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
