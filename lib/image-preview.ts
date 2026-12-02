'use client';

/** Keep below the firestore.rules previewDataUrl cap (160,000 chars). */
export const PREVIEW_MAX_CHARS = 150_000;

const PREVIEW_ATTEMPTS: ReadonlyArray<{ edge: number; quality: number }> = [
  { edge: 640, quality: 0.72 },
  { edge: 480, quality: 0.6 },
  { edge: 320, quality: 0.5 },
];

/**
 * Creates a small JPEG data URL preview for an image Blob so the Firestore feed can render
 * thumbnails without downloading the full chunked file. Returns null when the browser cannot
 * decode the image (e.g. HEIC) or the preview cannot fit under PREVIEW_MAX_CHARS.
 */
export async function createImagePreviewDataUrl(file: Blob): Promise<string | null> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return null;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }

  try {
    const { width, height } = bitmap;
    if (!width || !height) return null;

    for (const { edge, quality } of PREVIEW_ATTEMPTS) {
      const scale = Math.min(1, edge / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      // JPEG has no alpha channel: paint a neutral background under transparent PNGs
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= PREVIEW_MAX_CHARS) {
        return dataUrl;
      }
    }
    return null;
  } finally {
    bitmap.close();
  }
}

const VIDEO_PREVIEW_TIMEOUT_MS = 4000;

/**
 * Captures a single JPEG poster frame from a video Blob so the feed can show a YouTube-style
 * thumbnail without downloading cloud chunks upfront. Returns null when the browser cannot
 * decode the video or the frame cannot fit under PREVIEW_MAX_CHARS.
 */
export async function createVideoPreviewDataUrl(file: Blob): Promise<string | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  try {
    const loaded = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        video.onloadeddata = null;
        video.onseeked = null;
        video.onerror = null;
        resolve(ok);
      };

      const timer = setTimeout(() => finish(false), VIDEO_PREVIEW_TIMEOUT_MS);

      video.onerror = () => finish(false);
      video.onloadeddata = () => {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const targetTime = duration > 0.2 ? Math.min(1, duration * 0.1) : 0;
        if (targetTime > 0) {
          video.onseeked = () => finish(true);
          try {
            video.currentTime = targetTime;
          } catch {
            finish(true);
          }
        } else {
          finish(true);
        }
      };

      video.src = objectUrl;
      video.load();
    });

    if (!loaded || !video.videoWidth || !video.videoHeight) return null;

    const { videoWidth: width, videoHeight: height } = video;
    for (const { edge, quality } of PREVIEW_ATTEMPTS) {
      const scale = Math.min(1, edge / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= PREVIEW_MAX_CHARS) {
        return dataUrl;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
