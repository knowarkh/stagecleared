# 05 — Moteur d’Export Visuel HD Côté Client & Bilan Game Wrapped

## 1. Principes & Contraintes d’Architecture

L’un des moteurs de partage de **StageCleared** est la génération de cartes visuelles haute résolution (**Game Wrapped**, **Grille TGA**, **Podium Top 3 GOTY**, **Hall of Fame**) :
- **100 % côté client :** aucun serveur Chromium headless (Puppeteer / Playwright), coût d’infrastructure nul et respect strict du modèle Local-First.
- **Résolution Retina :** rendu net via `pixelRatio: 2` (soit `1080 × 1920` pour une base `540 × 960` et `1080 × 1080` pour une base `540 × 540`).
- **CORS IGDB :** `https://images.igdb.com/igdb/image/upload/...` expose `Access-Control-Allow-Origin: *`, permettant le rendu dans un `<canvas>` sans erreur *tainted canvas*.

## 2. Compromis (*Trade-offs*)

| Solution | Avantages | Inconvénients | Choix |
| :--- | :--- | :--- | :---: |
| **Headless Chromium serveur** | Rendu fidèle au navigateur desktop. | Coût RAM/CPU élevé, latence réseau, contredit Local-First. | ❌ Rejeté |
| **Canvas 2D impératif pur** | Contrôle pixel par pixel. | Très verbeux, pas de Flexbox ni de Tailwind CSS. | ❌ Rejeté |
| **Capture DOM (`html-to-image`)** | Réutilise directement les composants React + Tailwind CSS, zéro serveur. | Exige une attente des polices web et un dimensionnement fixe contre le rognage mobile. | ✅ **Retenu** |

## 3. Pipeline de capture (`src/lib/export-image.ts`)

[`src/lib/export-image.ts`](../../src/lib/export-image.ts) expose quatre primitives :
1. `captureElementToPng(element, options)` :
   - Attend `await document.fonts.ready` et `waitForElementImages(element)`.
   - Pré-convertit temporairement les `<img>` distantes en `data:` URLs (`fetch(..., { mode: 'cors' })` avec paramètre `?sc_cors=1` sur `images.igdb.com`) avant d'appeler `toPng`, puis restaure les `src` d'origine dans un bloc `finally`.
   - **Pourquoi éviter `crossOrigin="anonymous"` sur les `<img>` visibles + séparer le cache SW :** `images.igdb.com` expose `Access-Control-Allow-Origin: *` sans en-tête `Vary: Origin`. Si une jaquette est déjà mise en cache en `no-cors` (cache HTTP navigateur ou cache Workbox `igdb-images-cache` en statut opaque `0`), un `<img crossOrigin="anonymous">` ou `fetch` CORS ultérieur échoue sur mobile. Dans [`vite.config.ts`](../../vite.config.ts), les requêtes `?sc_cors=1` disposent donc d'un cache dédié `igdb-images-cors-v1` (`statuses: [200]` uniquement), tandis qu'une capture échouant à `pixelRatio: 2` (plafond mémoire Canvas iOS) bascule automatiquement sur `pixelRatio: 1` (puis `skipFonts: true` et un SVG placeholder en cas d'image hors-ligne).
   - Filtre les contrôles marqués `data-export-ignore="true"` afin d’exclure les boutons d’action du visuel exporté.
2. `downloadDataUrl(dataUrl, fileName)` : téléchargement PNG direct via `Blob` `ObjectURL` (avec garde contre les URLs vides).
3. `copyImageToClipboard(dataUrl)` : copie via `ClipboardItem({ 'image/png': blob })`.
4. `shareOrCopyImage(dataUrl, fileName, shareTitle)` : feuille de partage native (`navigator.share` avec `File`) sur mobile tactile, puis copie presse-papier ou téléchargement `Blob`.

## 4. Gabarits & Règles du Game Wrapped (`src/components/wrapped/wrapped-view.tsx`)

Dans [`WrappedView`](../../src/components/wrapped/wrapped-view.tsx) :
- **Dimensions intrinsèques fixes + Scale Wrapper sans rognage :**
  - **Story 9:16 :** base `540 × 960 px` (`BASE_STORY_WIDTH` × `BASE_STORY_HEIGHT`), affichant un **Top 5 centré** (`my-auto`).
  - **Post 1:1 :** base `540 × 540 px` (`BASE_POST_SIZE`), limité au **Top 3** pour éviter tout tassement vertical.
  - Sur smartphone, un `ResizeObserver` mesure le conteneur parent dès le chargement asynchrone des données Dexie (`completedGames?.length`) et enveloppe la carte mise à l’échelle (`transformOrigin: 'top left'`) dans une boîte aux dimensions exactes (`scaledWidth × scaledHeight`) — évitant tout rognage du bas ou du filigrane lié aux marges négatives dans Flexbox.
- **Années dynamiques sans effet redondant :** les années disponibles sont dérivées par `useMemo` à partir des jeux `completed` / `mastered` de `useUserGames()` (zéro `useEffect` déclenchant un `setState`).
- **Protection anti-rognage Totem & Désillusion :** lorsque le *Jeu Totem* ($\Delta > 0$) et la *Désillusion* ($\Delta < -5$) coexistent, ils basculent en grille 2 colonnes compacte.
- **Personnalisation (`AppSettings`) :**
  - Ambiance **Midnight OLED** (`dark`), **Couleur Thème** (`brand`) avec halo cinématique flouté issu de la jaquette #1, ou skin secret **16-Bit Arcade** (`retro16bit`, style RPG/Arcade néon avec double cadre et scanlines CSS compatibles `html-to-image` hors-ligne).
  - **Déblocage Konami Code ([`KonamiEasterEgg`](../../src/components/easter-egg/konami-easter-egg.tsx)) :** exclusivement dans **Paramètres → À propos**, via la séquence clavier `↑ ↑ ↓ ↓ ← → ← → B A` (avec mini manette HUD temps réel) ou sur smartphone par 7 appuis rapides sur le numéro de version (ouvrant la manette tactile Super NES). Débloque `unlockedRetroSkin` dans `AppSettings`, lance des confettis pixels 8-bit, la bannière `STAGE CLEARED !` et une fanfare chiptune 4 notes 100 % Web Audio API ([`src/lib/chiptune.ts`](../../src/lib/chiptune.ts)).
  - Toggles pour masquer/afficher le temps de jeu (`wrappedShowHours`), la plateforme reine (`wrappedShowPlatform`), les divergences critiques (`wrappedShowDelta`), l’archétype & top genre (`wrappedShowArchetype`), Mon GOTY (`wrappedShowGoty`) et les jeux en cours (`wrappedShowPlaying`).
- **Enrichissements analytiques & Mode Stories façon Spotify Wrapped ([`src/lib/wrapped-analytics.ts`](../../src/lib/wrapped-analytics.ts), [`WrappedStoriesModal`](../../src/components/wrapped/wrapped-stories-modal.tsx)) :**
  - **10 Archétypes Gamer déterministes 100 % locaux** évalués par priorité (*Chasseur de Platine*, *Gardien du Rétro*, *Marathonien RPG*, *Explorateur Indé*, *Critique Exigeant*, *Fan Inconditionnel*, *Finisseur Compulsif*, *Spécialiste d’Action*, *Aventurier Narratif*, fallback *Joueur Éclectique*) + **Top 3 Genres** et **Mois record**.
  - **Intégration GOTY & Jeux en cours :** résout automatiquement le GOTY annuel depuis le Podium TGA (#1) ou le vote `game-of-the-year` si `enableTgaModule` est actif (fallback sur `isGotyCandidate`), et intègre les jeux `playing` pour l’année courante.
  - **Mode Stories plein-écran :** séquence interactive tappable (barres de progression animées, pause/lecture, navigation clavier/tactile, CTA directs PNG HD / Partage).

