/**
 * Client-side photo helpers: resize to max edge ~256px JPEG data URL.
 */

const MAX_EDGE = 256;
const JPEG_QUALITY = 0.72;

/** Inline SVG star for missing photos (data URL). */
export const STAR_PLACEHOLDER =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="32" fill="#152036"/>
      <path d="M32 12l4.2 12.8H50l-10.5 7.7 4 12.5L32 37.3 20.5 45l4-12.5L14 24.8h13.8z"
        fill="#e8c87a" stroke="#c9a227" stroke-width="1"/>
    </svg>`
  );

/**
 * Read a File as a compressed JPEG data URL (max edge 256px).
 * @param {File} file
 * @returns {Promise<string>}
 */
export function fileToPhotoDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode that image.'));
      img.onload = () => {
        try {
          resolve(resizeToJpegDataUrl(img, MAX_EDGE, JPEG_QUALITY));
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function resizeToJpegDataUrl(img, maxEdge, quality) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) throw new Error('Image has no dimensions.');
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#152036';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(img, 0, 0, tw, th);
  return canvas.toDataURL('image/jpeg', quality);
}

/** HTML for a circular avatar (photo or star). */
export function avatarHtml(person, className = 'avatar') {
  const src = person?.photo || STAR_PLACEHOLDER;
  const alt = person?.photo ? '' : 'Star placeholder';
  return `<span class="${className}" aria-hidden="true"><img src="${src}" alt="${alt}" /></span>`;
}
