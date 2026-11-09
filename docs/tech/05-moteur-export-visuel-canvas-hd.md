# Fiche Tech 05 : Moteur d'Export Visuel HD Côté Client (9:16 & 1:1) sans Serveur 📸🎨

## 🎯 Problématique Métier & Technique
L'un des vecteurs clés d'acquisition organique de StageCleared (identifié dans le Benchmark Concurrentiel) repose sur la viralité des bilans de fin d'année (**Game Wrapped**) et des grilles de pronostics **The Game Awards**.

Pour que l'utilisateur partage fièrement ses accomplissements sur Instagram, TikTok, Twitter/X ou Discord, le visuel doit être :
1. **Instantané & sans latence réseau serveur :** Généré en une fraction de seconde directement dans le navigateur.
2. **Net & haute résolution (Retina) :** Pas de pixel flou ou d'artefact de compression sur écran OLED 120Hz ou 4K.
3. **Multi-formats natifs :** Ratio vertical **9:16 (Story/Reels)** et ratio carré **1:1 (Post/Feed)**.
4. **Zéro coût d'infrastructure :** Pas de batterie de serveurs Chromium headless (Puppeteer / Playwright) coûteux et vulnérables aux attaques DDoS ou SSRF.

---

## ⚖️ Analyse des Alternatives & Compromis (Trade-offs)

| Solution | Avantages | Inconvénients | Verdict |
| :--- | :--- | :--- | :---: |
| **A. Serveur Headless Chromium (Puppeteer/Playwright)** | Rendu 100% fidèle identique à Chrome de bureau. | Coût élevé (RAM/CPU), latence de plusieurs secondes par rendu, risque de crash sous charge virale, contredit l'invariant Local-First. | ❌ Rejeté |
| **B. Moteur Canvas impératif pur (`ctx.fillText`, `ctx.drawImage`)** | Contrôle pixel par pixel, très rapide. | Très verbeux, code d'UI difficile à maintenir, pas de flexbox ni de word-wrap natif sans bibliothèque tierce complexe. | ❌ Rejeté |
| **C. Synthèse DOM-to-Canvas (`html-to-image`)** | Composants React réutilisés directement avec Tailwind CSS, rendu vectoriel Retina (`pixelRatio: 2`), 100% client-side, 0 € de coût serveur. | Nécessite que les images distantes supportent CORS (`Access-Control-Allow-Origin: *`) et que les web fonts soient prêtes. | ✅ **Solution Retenue** |

---

## 🛠️ Implémentation & Architecture Technique

### 1. Prise en charge des En-têtes CORS (Cross-Origin Resource Sharing)
L'API d'images d'IGDB (`https://images.igdb.com/igdb/image/upload/...`) envoie l'en-tête :
```http
Access-Control-Allow-Origin: *
```
Cela permet au navigateur d'accéder aux données binaires des pixels sans que le Canvas ne devienne « tainted » (corrompu pour des raisons de sécurité de la politique de même origine).

### 2. Le Pipeline de Capture Haute Définition (`src/lib/export-image.ts`)
```typescript
import { toPng } from 'html-to-image';

export async function captureElementToPng(
  element: HTMLElement,
  options: { pixelRatio?: number } = {}
): Promise<string> {
  const { pixelRatio = 2 } = options;

  // 1. Attente active de la complétude du chargement des polices web
  if (document.fonts) {
    await document.fonts.ready;
  }

  // 2. Synthèse SVG/Canvas vers Data URL PNG
  return await toPng(element, {
    pixelRatio,
    cacheBust: false,
    filter: (node) => {
      // Exclusion des contrôles interactifs tagués data-export-ignore
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  });
}
```

### 3. Ratios d'Aspect Adaptatifs
Grâce aux utilitaires Tailwind CSS :
- **Story (9:16) :** `aspect-[9/16] w-full max-w-md` (parfait pour Instagram Stories, Snapchat, TikTok).
- **Post (1:1) :** `aspect-square w-full max-w-xl` (optimisé pour les publications Twitter/X, Threads, Discord).

### 4. Partage Natif & Clipboard API
L'application propose deux méthodes de récupération :
1. **Téléchargement direct (`<a>` invisible avec attribut `download`)**
2. **Copie dans le presse-papier (`navigator.clipboard.write([new ClipboardItem(...)])`)** pour coller immédiatement dans une conversation Discord ou un message sans encombrer le dossier de téléchargements.

### 5. Personnalisation Réactive & Ambiance Thème (`WrappedTheme`)
Le moteur de personnalisation de la carte Wrapped permet à l'utilisateur d'adapter le rendu avant l'exportation :
- **Ambiance Sombre Obsidian (`dark`) :** Arrière-plan minimaliste sombre (`#050508`) accentuant le contraste des jaquettes de jeux et des médailles.
- **Ambiance Teintée Couleur Thème (`brand`) :** Dégradé radial dynamique basé sur la couleur d'accent active du thème (`rgba(var(--brand-primary), 0.38)`). Deux orbes lumineuses en flou gaussien (`blur-3xl`) viennent draper la carte aux couleurs du thème sans affecter la lisibilité.
- **Filtres de Confidentialité & Épure :** Toggles réactifs permettant de masquer le total d'heures (pour ceux ne souhaitant pas exposer leur temps d'écran) ou le bloc Totem/Désillusion (pour un visuel épuré centré sur le podium). Le DOM capturé par `exportCardRef` réagit instantanément via `dexie-react-hooks` / `useAppSettings`.

### 6. Gestion du Budget Vertical en Ratio Carré (1:1) & Palmarès Adaptatif (Top 3, 5, 10)
En format carré 1:1 (`aspect-square`), la hauteur disponible est strictement contrainte par la largeur ($H = W$). Pour éviter tout rognage du contenu inférieur :
- **Statistiques clés condensées sur 1 ligne :** En 1:1, les 4 métriques sont disposées en `grid-cols-4` (ou `grid-cols-3` si les heures sont masquées) au lieu de 2 lignes superposées, économisant immédiatement $\approx 80\text{ px}$.
- **Divergences critiques en côte-à-côte :** Si le Jeu Totem et la Désillusion sont tous deux actifs, ils basculent en `grid-cols-2` en 1:1 au lieu d'une pile verticale, économisant $\approx 50\text{ px}$.
- **Top 10 en grille 2 colonnes :** En format carré, un Top 10 s'affiche sur 2 colonnes (#1 à #5 à gauche, #6 à #10 à droite), occupant la même hauteur qu'un Top 5 standard tout en restant parfaitement net et lisible.
- **Médailles Podium Top 3 :** Les 3 premiers bénéficient d'icônes médailles (🥇, 🥈, 🥉) pour valoriser le podium annuel.

### 7. Résolution Fixe de Base & Mise à l'Échelle Réactive Mobile (Scale Wrapper)
Sur smartphone (largeur d'écran de 360 à 390 px), une carte carrée 1:1 restreinte à `w-full` se contracte à seulement $\approx 330\text{ px}$ de hauteur. Malgré toutes les optimisations d'espacement, un bilan complet (4 statistiques + 5 jeux avec jaquettes + bloc totem + filigrane) nécessite un budget vertical incompressible d'environ $420\text{ px}$, entraînant un rognage systématique du bas de la carte par `overflow-hidden`.

**La solution architecturale mise en place :**
1. **Dimensions de base fixes (Base Canvas) :**
   - Format 1:1 Post : $540\text{ px} \times 540\text{ px}$
   - Format 9:16 Story : $420\text{ px} \times 746\text{ px}$
2. **Conteneur parent avec mise à l'échelle CSS (`transform: scale`) :**
   - Sur mobile, un conteneur responsive calcule dynamiquement l'échelle $\text{scale} = \frac{\text{largeur écran} - 8}{\text{largeur base}}$ ($\approx 0.62$).
   - Le wrapper compense la hauteur visuelle via une marge négative dynamique (`marginBottom: -(1 - scale) * height`).
   - L'utilisateur mobile bénéficie d'une prévisualisation complète, intégrale et sans aucun débordement horizontal.
3. **Exportation 100% fidèle en 1080×1080 HD :**
   - Lors de l'exportation, `html-to-image` clone directement le nœud `exportCardRef` qui possède ses dimensions intrinsèques de $540\text{ px}$.
   - Avec `pixelRatio: 2`, l'image exportée atteint exactement **$1080\text{ px} \times 1080\text{ px}$** (le standard absolu pour Instagram et Twitter), nette et sans aucun rognage.

---

## 💡 Leçons Apprises & Pièges Évités
- **Piège du texte flou :** Un canvas rendu à l'échelle CSS 1:1 paraît flou sur un smartphone Retina. Forcer `pixelRatio: 2` (ou 3) garantit une netteté cristalline.
- **Piège du bouton d'action capturé :** L'attribut `data-export-ignore="true"` combiné au filtre `html-to-image` masque automatiquement les boutons de vote ou de partage du visuel final.
- **Piège du rognage mobile en aspect-square :** Sur mobile, `aspect-square` comprime la hauteur au format de l'écran étroit. Découpler la taille intrinsèque de capture ($540\text{ px}$) de l'affichage écran via un conteneur scalé résout définitivement tout rognage.
