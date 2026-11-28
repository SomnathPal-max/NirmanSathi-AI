import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DEFAULT_PROJECT_LIMITS } from '../../contract/types';
import {
  compressCanvasToJpegDataUrl,
  SAFE_IMAGE_DATA_URL_LIMIT,
  shrinkImageFile
} from './imageShrink';
import type { PlanPageInput } from './planFiles';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfConversionOptions {
  maxDim?: number;
  maxBytesPerPage?: number;
  remainingSlots?: number;
  onProgress?: (page: number, total: number) => void;
}

/** Converts an uploaded PDF or image file into shrunk JPEG PlanPageInput entries in the browser. */
export async function preparePlanUploadPages(
  file: File,
  options: PdfConversionOptions = {}
): Promise<PlanPageInput[]> {
  const maxDim = options.maxDim ?? 2000;
  const maxBytes = options.maxBytesPerPage ?? SAFE_IMAGE_DATA_URL_LIMIT;
  const remainingSlots = options.remainingSlots ?? DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject;

  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    if (remainingSlots < 1) {
      throw new Error(`PAGE_LIMIT_EXCEEDED:${DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject}`);
    }
    options.onProgress?.(1, 1);
    const shrunk = await shrinkImageFile(file, maxDim, maxBytes);
    return [
      {
        pageNumber: 1,
        mimeType: shrunk.mimeType,
        originalBytes: shrunk.originalBytes,
        shrunkBytes: shrunk.base64Bytes,
        widthPx: shrunk.width,
        heightPx: shrunk.height,
        dataUrl: shrunk.dataUrl
      }
    ];
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  try {
    if (pdf.numPages > remainingSlots) {
      throw new Error(`PDF_TOO_MANY_PAGES:${pdf.numPages}:${remainingSlots}`);
    }

    const pages: PlanPageInput[] = [];
    const perPageOriginalShare = Math.round(file.size / Math.max(1, pdf.numPages));

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      options.onProgress?.(pageNum, pdf.numPages);
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const longest = Math.max(baseViewport.width, baseViewport.height);
      const scale = Math.min(2.5, maxDim / Math.max(1, longest));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D canvas for PDF rendering.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      page.cleanup();
      const compressed = compressCanvasToJpegDataUrl(canvas, maxBytes);

      pages.push({
        pageNumber: pageNum,
        mimeType: compressed.mimeType,
        originalBytes: perPageOriginalShare,
        shrunkBytes: compressed.base64Bytes,
        widthPx: canvas.width,
        heightPx: canvas.height,
        dataUrl: compressed.dataUrl
      });
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
