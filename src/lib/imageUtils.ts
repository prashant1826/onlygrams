export interface CompressedImage {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  previewUrl: string;
}

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1400;

export async function prepareLabelImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, or WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Photo is larger than 15 MB. Please select a smaller image.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image format.'));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            if (width >= height) {
              height = Math.round((height * MAX_DIMENSION) / width);
              width = MAX_DIMENSION;
            } else {
              width = Math.round((width * MAX_DIMENSION) / height);
              height = MAX_DIMENSION;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Browser image processing is unavailable.'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const outMime: CompressedImage['mimeType'] =
            ALLOWED.has(file.type) && file.type === 'image/png' && file.size < 2 * 1024 * 1024
              ? 'image/png'
              : 'image/jpeg';
          const outUrl = canvas.toDataURL(outMime, 0.85);
          const base64 = outUrl.split(',')[1] ?? '';
          resolve({ base64, mimeType: outMime, previewUrl: outUrl });
        } catch {
          reject(new Error('Failed to prepare the image for scanning.'));
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
