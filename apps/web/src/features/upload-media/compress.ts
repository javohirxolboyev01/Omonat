import { isAllowedType } from './validate';

const MAX_SIDE = 1600;
const QUALITY = 0.82;
/** Below this size resizing is not worth the quality loss. */
const SKIP_BELOW_BYTES = 300 * 1024;

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

/** Decodes with createImageBitmap, falling back to <img> (needed for HEIC on some iOS versions). */
async function decode(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // fall through to <img>
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
}

/**
 * Downscales and re-encodes a photo as JPEG in the browser before upload (phone photos are 3–15 MB; the
 * listing only needs ~1600px). Formats the API does not take (HEIC, empty type) are always converted.
 * Any failure falls back to the original file; validation after this step reports what is still wrong.
 */
export async function compressImage(file: File): Promise<File> {
  const mustConvert = !isAllowedType(file.type);
  if (!mustConvert && file.size < SKIP_BELOW_BYTES) return file;
  try {
    const img = await decode(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff'; // PNG/WebP transparency becomes white instead of black in JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img.source, 0, 0, width, height);
    img.release();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob || (!mustConvert && blob.size >= file.size)) return file;
    const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}
