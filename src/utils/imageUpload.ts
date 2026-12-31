import { MAX_IMAGE_UPLOAD_BYTES, validateImageMagicBytes } from './security';

const MAX_PIXEL_DIMENSION = 8000;

export async function fileToCompressedDataUrl(
  file: File,
  maxDimension = 560,
  quality = 0.78
): Promise<string> {
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Image file is too large. Please select an image under 10 MB.');
  }

  const headerSlice = await file.slice(0, 64).arrayBuffer();
  const magicCheck = validateImageMagicBytes(new Uint8Array(headerSlice), file.name, file.size);
  if (!magicCheck.ok) {
    throw new Error(magicCheck.error || 'Please choose a valid JPG, PNG, WebP, or GIF image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not process this image format.'));
    image.src = rawDataUrl;
  });

  if (
    !img.width ||
    !img.height ||
    img.width > MAX_PIXEL_DIMENSION ||
    img.height > MAX_PIXEL_DIMENSION
  ) {
    throw new Error('Image dimensions are invalid or exceed safe limits (8000×8000 max).');
  }

  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/jpeg', quality);
  if (compressed.length > 210_000) {
    compressed = canvas.toDataURL('image/jpeg', 0.56);
  }
  if (compressed.length > 240_000) {
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(width * 0.65));
    smallCanvas.height = Math.max(1, Math.round(height * 0.65));
    const smallCtx = smallCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#FFFFFF';
      smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      compressed = smallCanvas.toDataURL('image/jpeg', 0.55);
    }
  }
  return compressed;
}
