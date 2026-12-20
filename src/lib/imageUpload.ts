import {getDownloadURL, ref, uploadBytes} from 'firebase/storage';
import {storage} from './firebase';

export interface CompressedWebPResult {
  blob: Blob;
  previewUrl: string;
  fileName: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export async function compressImageToWebP(
  file: File,
  options: {maxWidth?: number; quality?: number} = {},
): Promise<CompressedWebPResult> {
  const maxWidth = options.maxWidth ?? 1400;
  const quality = options.quality ?? 0.82;

  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('UNSUPPORTED_IMAGE_TYPE');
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

    const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * ratio));
    const targetHeight = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('WEBP_ENCODE_FAILED'));
        },
        'image/webp',
        quality,
      );
    });

    const baseName = file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9\-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 40) || 'image';

    const previewUrl = URL.createObjectURL(blob);

    return {
      blob,
      previewUrl,
      fileName: `${baseName}.webp`,
      originalSize: file.size,
      compressedSize: blob.size,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadWebPToStorage(
  blob: Blob,
  folder: string,
  fileName: string,
): Promise<string> {
  const safeFolder = folder.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64) || 'projects';
  const safeFile = fileName.replace(/[^a-zA-Z0-9_.\-]/g, '-').slice(0, 64);
  const path = `projects/${safeFolder}/${Date.now()}-${safeFile}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, blob, {
    contentType: 'image/webp',
    cacheControl: 'public, max-age=31536000, immutable',
  });

  return getDownloadURL(storageRef);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
