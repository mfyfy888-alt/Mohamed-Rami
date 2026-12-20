export interface CompressedReceiptResult {
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

const MAX_DATA_URL_LENGTH = 200_000;

/**
 * Resizes and compresses a transfer receipt screenshot to a lightweight WebP/JPEG data URL
 * strictly bounded under 200 KB characters so it saves reliably inside admin-only Firestore docs
 * without requiring separate Firebase Storage activation.
 */
export async function compressReceiptScreenshot(file: File): Promise<CompressedReceiptResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
      el.src = objectUrl;
    });

    const attempts: {maxDim: number; quality: number; mime: 'image/webp' | 'image/jpeg'}[] = [
      {maxDim: 900, quality: 0.72, mime: 'image/webp'},
      {maxDim: 780, quality: 0.6, mime: 'image/webp'},
      {maxDim: 680, quality: 0.5, mime: 'image/webp'},
      {maxDim: 580, quality: 0.42, mime: 'image/webp'},
      {maxDim: 680, quality: 0.55, mime: 'image/jpeg'},
      {maxDim: 520, quality: 0.42, mime: 'image/jpeg'},
    ];

    for (const attempt of attempts) {
      const longest = Math.max(img.width, img.height);
      const scale = longest > attempt.maxDim ? attempt.maxDim / longest : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('CANVAS_UNAVAILABLE');
      }
      ctx.drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (
        (dataUrl.startsWith('data:image/webp;base64,') ||
          dataUrl.startsWith('data:image/jpeg;base64,')) &&
        dataUrl.length <= MAX_DATA_URL_LENGTH
      ) {
        return {
          dataUrl,
          sizeBytes: Math.round((dataUrl.length * 3) / 4),
          width: w,
          height: h,
        };
      }
    }

    throw new Error('COMPRESSION_TOO_LARGE');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
