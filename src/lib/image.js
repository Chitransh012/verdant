import { Renderer } from './renderer.js';

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

/** Decode a file into an ImageBitmap (EXIF orientation applied). */
export async function loadPhoto(file) {
  if (!file) throw new Error('No file selected.');
  const byExt = /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!ACCEPTED_TYPES.includes(file.type) && !byExt) {
    throw new Error(`“${file.name}” isn’t a supported image. Use a JPG, PNG or WebP file.`);
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`“${file.name}” couldn’t be opened. The file may be damaged; try another photo.`);
  }
  return { bitmap, name: file.name, width: bitmap.width, height: bitmap.height };
}

/** Draw `source` into a canvas whose long edge is at most `maxEdge`. */
export function scaleTo(source, maxEdge) {
  const s = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * s));
  const h = Math.max(1, Math.round(source.height * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return c;
}

let maxTex = 0;
function maxTextureSize() {
  if (!maxTex) {
    const gl = document.createElement('canvas').getContext('webgl');
    maxTex = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return maxTex;
}

/** Output size for an export at `scale`, limited by the GPU's texture size. */
export function exportSize(photo, scale) {
  const limit = maxTextureSize();
  let w = Math.round(photo.width * scale);
  let h = Math.round(photo.height * scale);
  const over = Math.max(w, h) / limit;
  if (over > 1) {
    w = Math.floor(w / over);
    h = Math.floor(h / over);
  }
  return { w, h, limited: over > 1 };
}

/** Render `edits` on the full-resolution photo and encode it. */
export async function exportPhoto(photo, edits, { type, quality, scale }) {
  const { w, h } = exportSize(photo, scale);
  const source = w === photo.width && h === photo.height ? photo.bitmap : scaleTo(photo.bitmap, Math.max(w, h));

  const glCanvas = document.createElement('canvas');
  glCanvas.width = w;
  glCanvas.height = h;
  const r = new Renderer(glCanvas, { preserve: true });
  try {
    r.setImage(source);
    r.render(edits);

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(glCanvas, 0, 0);
    const blob = await new Promise((res) => out.toBlob(res, type, quality));
    if (!blob) throw new Error('The browser could not encode this image.');
    return blob;
  } finally {
    r.dispose();
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
