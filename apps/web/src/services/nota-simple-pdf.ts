import { parseNotaSimpleText, type NotaSimpleExtraction } from '@openbarrio/core';

export const NOTA_SIMPLE_MAX_FILE_BYTES = 15 * 1024 * 1024;

export interface NotaSimplePdfAnalysisResult {
  extraction: NotaSimpleExtraction;
  pageCount: number;
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

/**
 * Extracts text from a Nota Simple PDF 100% locally in the browser using lazy-loaded pdfjs-dist.
 * Never transmits the file, extracted text, or metadata over the network.
 */
export async function analyzeNotaSimplePdfFile(
  file: File
): Promise<NotaSimplePdfAnalysisResult> {
  if (file.size <= 0 || file.size > NOTA_SIMPLE_MAX_FILE_BYTES) {
    throw new Error('INVALID_FILE_SIZE');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!hasPdfMagicHeader(bytes)) {
    throw new Error('INVALID_PDF_HEADER');
  }

  // Guard ES2025 Promise.try for older runtimes / Node 22 JSDOM
  const promiseConstructor = Promise as unknown as {
    try?: <T>(fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) => Promise<T>;
  };
  if (typeof promiseConstructor.try !== 'function') {
    promiseConstructor.try = <T>(fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) =>
      new Promise<T>((resolve) => resolve(fn(...args)));
  }

  // Strictly lazy dynamic import: adds 0 KB to initial app bundle
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

  if (typeof Worker === 'undefined') {
    // Node / Vitest JSDOM: register in-process worker so zero network fetch() occurs
    const workerMod = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    (globalThis as Record<string, unknown>).pdfjsWorker = workerMod;
  } else if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    try {
      const workerUrlMod = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
    } catch {
      const workerMod = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      (globalThis as Record<string, unknown>).pdfjsWorker = workerMod;
    }
  }

  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    disableAutoFetch: true,
    disableStream: true,
    disableFontFace: true,
    useSystemFonts: true,
    useWorkerFetch: false,
    isEvalSupported: false,
    verbosity: 0,
  });

  const doc = await loadingTask.promise;
  try {
    const pagesText: string[] = [];
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';

      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const textItem = item as { str: string; hasEOL?: boolean };
        currentLine += textItem.str;
        if (textItem.hasEOL) {
          lines.push(currentLine.trim());
          currentLine = '';
        } else {
          currentLine += ' ';
        }
      }
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }
      pagesText.push(lines.join('\n'));
    }

    const fullText = pagesText.join('\n\n');
    const extraction = parseNotaSimpleText(fullText);
    return {
      extraction,
      pageCount: doc.numPages,
    };
  } finally {
    if (typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy();
    }
  }
}
