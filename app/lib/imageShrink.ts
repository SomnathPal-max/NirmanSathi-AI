export const FIRESTORE_DOC_LIMIT_BYTES = 1_048_576;
export const SAFE_IMAGE_DATA_URL_LIMIT = 720_000;

export interface ShrunkImageResult {
  dataUrl: string;
  originalBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  base64Bytes: number;
  mimeType: string;
}

/** Scales width and height proportionally so the longest side never exceeds maxDim. */
export function computeScaledDimensions(
  width: number,
  height: number,
  maxDim: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || maxDim <= 0) {
    throw new Error('Image dimensions and maxDim must be positive numbers.');
  }
  const longest = Math.max(width, height);
  if (longest <= maxDim) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDim / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

/** Measures UTF-8 byte length of a data URL string as stored in Firestore. */
export function estimateDataUrlBytes(dataUrl: string): number {
  return new TextEncoder().encode(dataUrl).length;
}

/** Shrinks an image file in the browser using an offscreen canvas until within Firestore limits. */
export async function shrinkImageFile(
  file: File,
  maxDim = 1024,
  maxBytes = SAFE_IMAGE_DATA_URL_LIMIT
): Promise<ShrunkImageResult> {
  const bitmap = await createImageBitmap(file);
  try {
    const target = computeScaledDimensions(bitmap.width, bitmap.height, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);

    const qualities = [0.82, 0.7, 0.56, 0.42];
    let bestDataUrl = '';
    for (const q of qualities) {
      bestDataUrl = canvas.toDataURL('image/jpeg', q);
      if (estimateDataUrlBytes(bestDataUrl) <= maxBytes) {
        break;
      }
    }

    return {
      dataUrl: bestDataUrl,
      originalBytes: file.size,
      originalWidth: bitmap.width,
      originalHeight: bitmap.height,
      width: target.width,
      height: target.height,
      base64Bytes: estimateDataUrlBytes(bestDataUrl),
      mimeType: 'image/jpeg'
    };
  } finally {
    bitmap.close();
  }
}
