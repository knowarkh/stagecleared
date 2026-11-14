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
    images.map((img) => {
      if (img.loading === 'lazy') {
        img.loading = 'eager';
      }
      if (img.complete) return Promise.resolve();

      return new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 4000);
        const done = () => {
          window.clearTimeout(timer);
          resolve();
        };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    })
  );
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

  const baseOptions = {
    pixelRatio,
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
  };

  try {
    return await toPng(element, {
      ...baseOptions,
      cacheBust: false,
    });
  } catch (firstErr) {
    // Repli automatique avec cacheBust: true si une image IGDB avait été mise en cache sans CORS
    if (typeof navigator === 'undefined' || navigator.onLine) {
      return await toPng(element, {
        ...baseOptions,
        cacheBust: true,
      });
    }
    throw firstErr;
  }
}

/**
 * Déclenche le téléchargement du fichier image dans le navigateur via Blob ObjectURL
 * (évite le blocage silencieux des longs data: URL sur iOS Safari et Android PWA)
 */
export function downloadDataUrl(dataUrl: string, fileName: string): void {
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
