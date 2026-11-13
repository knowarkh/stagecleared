import { toPng } from 'html-to-image';

export interface ExportImageOptions {
  fileName?: string;
  pixelRatio?: number;
  quality?: number;
  backgroundColor?: string;
  width?: number;
  height?: number;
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

  // Attendre que les polices web soient totalement chargées dans le DOM
  if (document.fonts) {
    await document.fonts.ready;
  }

  return await toPng(element, {
    pixelRatio,
    cacheBust: false,
    ...(width ? { width, canvasWidth: width } : {}),
    ...(height ? { height, canvasHeight: height } : {}),
    ...(backgroundColor ? { backgroundColor } : {}),
    filter: (node) => {
      // Exclure les éléments marqués avec data-export-ignore (ex: boutons de partage)
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  });
}

/**
 * Déclenche le téléchargement du fichier image dans le navigateur
 */
export function downloadDataUrl(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Tente de copier l'image dans le presse-papier du système d'exploitation
 */
export async function copyImageToClipboard(dataUrl: string): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    return false;
  }

  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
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
