import { isAllowedType } from './validate';

/** Telegram's own photo size: sharp on any phone screen, a few hundred KB at most. */
const MAX_SIDE = 1280;
const QUALITY = 0.8;
/** Smaller files go as they are: re-encoding them would not make the upload noticeably faster. */
const SEND_AS_IS_BYTES = 200 * 1024;
/** Never let a slow or stuck decoder keep the upload spinning: give up and send the original. */
const COMPRESS_TIMEOUT_MS = 8000;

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
 * Shrinks photos to at most 1280 px JPEG before upload: phone uplinks to the API can be a few KB/s,
 * so a 3 MB original would take minutes. Small files in a format the API takes go as they are.
 * Any failure or timeout falls back to the original file; validation after this step reports what is
 * still wrong.
 */
export async function compressImage(file: File): Promise<File> {
  const mustConvert = !isAllowedType(file.type);
  if (!mustConvert && file.size <= SEND_AS_IS_BYTES) return file;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<File>((resolve) => {
    timer = setTimeout(() => resolve(file), COMPRESS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([reencode(file, mustConvert), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function reencode(file: File, mustConvert: boolean): Promise<File> {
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
