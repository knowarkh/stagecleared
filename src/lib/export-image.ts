import { toPng } from 'html-to-image';

export interface ExportImageOptions {
  fileName?: string;
  pixelRatio?: number;
  quality?: number;
  backgroundColor?: string;
  width?: number;
  height?: number;
}

export type ShareOrCopyOutcome = 'shared' | 'copied' | 'downloaded' | 'cancelled';

/**
 * Convertit un dataUrl PNG en Blob sans requête réseau (compatible hors-ligne et mobile Safari/PWA).
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64Data] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const binary = window.atob(base64Data || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * S'assure que les balises <img> visibles dans la zone capturée ont bien terminé leur chargement
 * avant la conversion Canvas (évite les captures incomplètes sur grille mobile).
 */
async function waitForElementImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll('img'));
  if (images.length === 0) return;

  await Promise.all(
    images.map(async (img) => {
      if (img.loading === 'lazy') {
        img.loading = 'eager';
      }
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 4000);
          const done = () => {
            window.clearTimeout(timer);
            resolve();
          };
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => undefined);
      }
    })
  );
}

const COVER_PLACEHOLDER_DATA_URL =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><rect width="90" height="120" rx="8" fill="#171717"/><text x="45" y="64" text-anchor="middle" font-size="24" fill="#525252">🎮</text></svg>'
  );

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

function withCorsBypassQuery(url: string): string {
  try {
    const parsed = new URL(url, window.location.href);
    if (parsed.hostname === 'images.igdb.com') {
      parsed.searchParams.set('sc_cors', '1');
      return parsed.toString();
    }
  } catch {
    // URL relative ou non standard : on conserve telle quelle
  }
  return url;
}

async function fetchExternalImageAsDataUrl(url: string): Promise<string> {
  const candidates = [withCorsBypassQuery(url)];
  if (candidates[0] !== url) {
    candidates.push(url);
  }

  for (const candidateUrl of candidates) {
    try {
      const res = await fetch(candidateUrl, {
        mode: 'cors',
        credentials: 'omit',
      });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (blob.size === 0) continue;
      return await blobToDataUrl(blob);
    } catch {
      // Essai du candidat suivant
    }
  }

  return COVER_PLACEHOLDER_DATA_URL;
}

/**
 * Pré-convertit les images distantes en data URLs avant la capture html-to-image.
 * Évite le bug de cache opaque Workbox / HTTP sans Vary: Origin sur mobile et empêche
 * html-to-image de mettre en cache une chaîne vide en cas d'échec CORS.
 */
async function inlineElementImagesTemporarily(
  element: HTMLElement
): Promise<() => void> {
  const images = Array.from(element.querySelectorAll('img'));
  const backups: Array<{
    img: HTMLImageElement;
    src: string;
    srcset: string;
    crossOrigin: string | null;
  }> = [];

  await Promise.all(
    images.map(async (img) => {
      const currentSrc = img.currentSrc || img.getAttribute('src') || '';
      if (!currentSrc || currentSrc.startsWith('data:') || currentSrc.startsWith('blob:')) {
        return;
      }

      backups.push({
        img,
        src: img.getAttribute('src') ?? '',
        srcset: img.getAttribute('srcset') ?? '',
        crossOrigin: img.getAttribute('crossorigin'),
      });

      const inlinedDataUrl = await fetchExternalImageAsDataUrl(currentSrc);
      img.removeAttribute('crossorigin');
      if (img.srcset) {
        img.srcset = '';
      }
      img.src = inlinedDataUrl;
    })
  );

  return () => {
    for (const item of backups) {
      if (item.crossOrigin !== null) {
        item.img.setAttribute('crossorigin', item.crossOrigin);
      } else {
        item.img.removeAttribute('crossorigin');
      }
      if (item.srcset) {
        item.img.setAttribute('srcset', item.srcset);
      }
      item.img.setAttribute('src', item.src);
    }
  };
}

/**
 * Capture un élément DOM et génère une chaîne dataUrl au format PNG haute résolution
 * Fonctionne à 100% côté client sans serveur ni Chromium headless (règle d'or StageCleared)
 */
export async function captureElementToPng(
  element: HTMLElement,
  options: ExportImageOptions = {}
): Promise<string> {
  const { pixelRatio = 2, backgroundColor, width, height } = options;

  // Attendre que les polices web et jaquettes soient prêtes dans le DOM
  if (document.fonts) {
    await document.fonts.ready;
  }
  await waitForElementImages(element);

  const restoreImages = await inlineElementImagesTemporarily(element);
  try {
    await waitForElementImages(element);

    const buildRenderOptions = (ratio: number, skipFonts = false) => ({
      pixelRatio: ratio,
      cacheBust: false,
      imagePlaceholder: COVER_PLACEHOLDER_DATA_URL,
      ...(skipFonts ? { skipFonts: true } : {}),
      ...(width ? { width, canvasWidth: width } : {}),
      ...(height ? { height, canvasHeight: height } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      filter: (node: HTMLElement) => {
        // Exclure les éléments marqués avec data-export-ignore (ex: boutons de partage)
        if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
          return false;
        }
        return true;
      },
    });

    const attempts: Array<{ ratio: number; skipFonts: boolean }> = [
      { ratio: pixelRatio, skipFonts: false },
      ...(pixelRatio > 1 ? [{ ratio: 1, skipFonts: false }] : []),
      { ratio: 1, skipFonts: true },
    ];

    let lastError: unknown;
    let warmedUp = false;
    for (const attempt of attempts) {
      try {
        // Passe de préchauffage légère : force WebKit / Safari mobile à décoder les images
        // intégrées dans <foreignObject> dès le premier export (évite les jaquettes blanches).
        if (!warmedUp) {
          warmedUp = true;
          await toPng(element, buildRenderOptions(1, attempt.skipFonts)).catch(() => undefined);
          await new Promise<void>((resolve) => {
            window.requestAnimationFrame(() => window.setTimeout(resolve, 40));
          });
        }

        const result = await toPng(
          element,
          buildRenderOptions(attempt.ratio, attempt.skipFonts)
        );
        if (result && result !== 'data:,') {
          return result;
        }
        lastError = new Error('Generated canvas PNG is empty');
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to capture element to PNG');
  } finally {
    restoreImages();
  }
}

/**
 * Déclenche le téléchargement du fichier image dans le navigateur via Blob ObjectURL
 * (évite le blocage silencieux des longs data: URL sur iOS Safari et Android PWA)
 */
export function downloadDataUrl(dataUrl: string, fileName: string): void {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    throw new Error('Invalid image data URL');
  }

  const normalizedName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  const link = document.createElement('a');
  link.download = normalizedName;

  let objectUrl: string | null = null;
  try {
    const blob = dataUrlToBlob(dataUrl);
    objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
  } catch {
    link.href = dataUrl;
  }

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (objectUrl) {
    const urlToRevoke = objectUrl;
    window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 10_000);
  }
}

/**
 * Tente de copier l'image dans le presse-papier du système d'exploitation
 */
export async function copyImageToClipboard(dataUrl: string): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    return false;
  }

  try {
    const blob = dataUrlToBlob(dataUrl);
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': blob,
      }),
    ]);
    return true;
  } catch (err) {
    console.warn('[Export Image] Échec de la copie dans le presse-papier:', err);
    return false;
  }
}

/**
 * Partage l'image via la feuille de partage native sur mobile (si disponible),
 * sinon copie dans le presse-papier ou télécharge en PNG via Blob ObjectURL.
 */
export async function shareOrCopyImage(
  dataUrl: string,
  fileName: string,
  shareTitle?: string
): Promise<ShareOrCopyOutcome> {
  const normalizedName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  const isCoarsePointer =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  if (isCoarsePointer && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = dataUrlToBlob(dataUrl);
      const file = new File([blob], normalizedName, { type: 'image/png' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: shareTitle,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Si l'activation utilisateur a expiré après le rendu Canvas (NotAllowedError),
      // on continue vers le presse-papier ou le téléchargement Blob.
    }
  }

  const copied = await copyImageToClipboard(dataUrl);
  if (copied) {
    return 'copied';
  }

  downloadDataUrl(dataUrl, normalizedName);
  return 'downloaded';
}
