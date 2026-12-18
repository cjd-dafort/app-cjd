import { InjectionToken } from '@angular/core';

/** Un justificatif de la série parcourue par la visionneuse (SPEC 013.2, FR-002). */
export interface ReceiptViewerItem {
  id: string;
  contentType: string;
  /** Adresse de lecture (inline). */
  src: string;
  /** Adresse de téléchargement (pièce jointe). */
  downloadSrc: string;
}

/** Opération liée, affichée à côté du fichier sur ordinateur (BO-PC-Justificatif, FR-006). */
export interface ReceiptViewerOperation {
  label: string;
  account: string;
  /** Montant signé en MRU (négatif pour une dépense). */
  signedAmount: number;
  author: string | null;
  /** Date déjà mise en forme. */
  date: string;
  status: string;
}

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 1.25;

/** Une page de PDF, telle que la visionneuse la dessine (sous-ensemble de pdf.js). */
export interface PdfPageLike {
  getViewport(options: { scale: number; rotation?: number }): { width: number; height: number };
  render(options: {
    canvas: HTMLCanvasElement;
    canvasContext: CanvasRenderingContext2D;
    viewport: unknown;
  }): {
    promise: Promise<unknown>;
  };
}

export interface PdfDocumentLike {
  numPages: number;
  getPage(n: number): Promise<PdfPageLike>;
  destroy(): Promise<void>;
}

/** Moteur PDF chargé à la demande : `pdfjs-dist` en production, une doublure dans les tests. */
export type PdfEngine = () => Promise<{
  open(url: string): Promise<PdfDocumentLike>;
}>;

export const RECEIPT_PDF_ENGINE = new InjectionToken<PdfEngine>('RECEIPT_PDF_ENGINE', {
  providedIn: 'root',
  factory: () => async () => {
    // Chargé seulement à l'ouverture d'un PDF (chunk différé). La CSP interdit eval et blob: : worker de même origine,
    // sans WebAssembly ni eval (research R-02, essai T012b).
    const pdfjs = await import('pdfjs-dist');
    const base = new URL('assets/pdfjs/', document.baseURI).toString();
    pdfjs.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
    return {
      open: (url: string) =>
        pdfjs.getDocument({
          url,
          withCredentials: true,
          useWasm: false,
          wasmUrl: `${base}wasm/`,
          cMapUrl: `${base}cmaps/`,
          cMapPacked: true,
          iccUrl: `${base}iccs/`,
          standardFontDataUrl: `${base}standard_fonts/`,
        }).promise as unknown as Promise<PdfDocumentLike>,
    };
  },
});
