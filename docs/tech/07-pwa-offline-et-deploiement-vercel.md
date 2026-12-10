# 07 — PWA Offline-First, Manifest & Déploiement Vercel

## 1. Configuration PWA (`vite.config.ts`)

StageCleared utilise `vite-plugin-pwa` (`registerType: "prompt"`) dans [`vite.config.ts`](../../vite.config.ts) pour offrir une installation native sur iOS, Android et Desktop sans interrompre une saisie en cours :
- **Web App Manifest :**
  - `display: "standalone"`, `orientation: "portrait-primary"`, `theme_color: "#0a0a0a"`, `background_color: "#0a0a0a"`.
  - **Raccourcis applicatifs (`shortcuts`) :** accès direct via appui long sur l’icône à *Ma Ludothèque* (`/?view=library`), *Radar de Sorties* (`/?view=radar`), *The Game Awards* (`/?view=tga`) et *Game Wrapped* (`/?view=wrapped`), gérés au démarrage dans [`src/App.tsx`](../../src/App.tsx).
- **Icônes de marque :**
  - Générées via Sharp dans [`scripts/generate-brand-icons.mjs`](../../scripts/generate-brand-icons.mjs) (SVG vectoriel `public/favicon.svg`, `apple-touch-icon.png` 180×180, PNG `192×192`, `512×512` et `maskable` 512×512 avec chemins cache-bustés `*-v2.png`).

## 2. Stratégie de cache Workbox

Le Service Worker généré (`sw.js`, avec `cleanupOutdatedCaches: true`) combine :
1. **Precache statique (`globPatterns`):** `**/*.{js,css,html,svg,png,woff2}` (polices `@fontsource-variable/geist` incluses localement dans le bundle pour un rendu 100 % hors-ligne).
2. **Runtime Caching (`StaleWhileRevalidate`) :** mise en cache locale des jaquettes `https://images.igdb.com/igdb/image/upload/.*` (`igdb-images-cache`, 120 entrées max, TTL 30 jours, statuts `[0, 200]`).
3. **Détection & Notification de mise à jour (`PwaUpdatePrompt` & `/version.json`) :** [`vite.config.ts`](../../vite.config.ts) émet un manifeste léger `/version.json` (`{ "version": __APP_VERSION__ }`, servi sans cache via `vercel.json`) et laisse `registerType: "prompt"` sans `clientsClaim` ni doublons d’icônes dans Workbox. [`PwaUpdatePrompt`](../../src/components/layout/pwa-update-prompt.tsx) vérifie `/version.json` avant tout affichage : un redéploiement technique sans montée de `__APP_VERSION__` (ex. synchronisation TGA ou rebuild Vercel) ne déclenche plus de faux bandeau et s’applique silencieusement au prochain démarrage. En parallèle, [`sync-tga.ts`](../../scripts/sync-tga.ts) conserve le cache IGDB des titres exacts déjà résolus (jeux live-service type *Fortnite* / *Dota 2*) afin d’éviter des commits quotidiens superflus.

## 3. Routage & En-têtes Vercel (`vercel.json`)

Le fichier [`vercel.json`](../../vercel.json) sécurise le déploiement SPA + Serverless :
- **Rewrites :**
  - `/api/games` (Serverless Function Vercel native servie depuis `api/games.ts`).
  - `/api/igdb` → `/api/games` (alias de rétro-compatibilité).
  - `/((?!api/|_vercel/|robots\.txt|sitemap\.xml).*)` → `/index.html` (fallback SPA sans intercepter l’API, les scripts `/_vercel/*` ni les fichiers SEO statiques, `/_vercel/` étant également exclu de Workbox via `navigateFallbackDenylist`).
- **Télémétrie sans cookies (Vercel Web Analytics & Speed Insights) :**
  - Intégration de `<Analytics />` (`@vercel/analytics/react`) et `<SpeedInsights />` (`@vercel/speed-insights/react`) dans [`src/App.tsx`](../../src/App.tsx) : mesure anonyme de fréquentation et de Web Vitals 100 % sans cookies tiers ni stockage de données ludiques.
- **Politiques de cache critiques :**
  - `/sw.js` : `no-cache, no-store, must-revalidate` + `Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self' https:;`.
  - `/registerSW.js`, `/index.html`, `/manifest.webmanifest` et `/version.json` : `public, max-age=0, must-revalidate`.
  - `/assets/(.*)` et `/workbox-(.*).js` : `public, max-age=31536000, immutable`.
- **En-têtes de sécurité HTTP globaux :** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **SEO & Partage Social :** [`index.html`](../../index.html) embarque `<link rel="canonical">`, les balises OpenGraph / Twitter Card absolues (`https://stagecleared.arkhworks.com/og-image.png`) et un bloc JSON-LD `WebApplication`, complétés par [`public/robots.txt`](../../public/robots.txt) et [`public/sitemap.xml`](../../public/sitemap.xml).

## 4. Migration de domaine Local-First (Same-Origin Policy)

StageCleared stockant 100 % des données utilisateur dans `IndexedDB` et `localStorage`, tout changement de domaine (ex. passage de `*.vercel.app` vers un sous-domaine personnalisé HTTPS) crée une origine navigateur vierge.

Pour éviter toute perte de données pendant la transition :
- **Activation pilotée par environnement (`VITE_APP_URL`) :** [`src/lib/domain-migration.ts`](../../src/lib/domain-migration.ts) valide que `VITE_APP_URL` pointe vers une origine HTTPS personnalisée (hors `localhost` et `*.vercel.app`). Tant que la variable n’est pas configurée, le dispositif reste totalement dormant.
- **Bandeau adaptatif sur l’ancienne origine :** [`src/components/layout/domain-migration-banner.tsx`](../../src/components/layout/domain-migration-banner.tsx) s’affiche uniquement sur `*.vercel.app` (ou en dev via `?previewMigration=1`), adapte son message via `useLiveQuery` selon la présence de données locales, et propose un parcours en 2 étapes : export direct (`downloadBackupFile()`) puis ouverture du nouveau domaine avec `?migrate=import`.
- **Atterrissage guidé (`?migrate=import`) :** [`src/App.tsx`](../../src/App.tsx) ouvre directement **Paramètres → Données**, nettoie le paramètre d’URL (`history.replaceState`) et met en surbrillance la carte d’import JSON dans [`src/components/settings/settings-view.tsx`](../../src/components/settings/settings-view.tsx).
- **Règle d’or Vercel :** attacher le nouveau domaine en parallèle sur `main` **sans** redirection HTTP `301`/`308` depuis `*.vercel.app` pendant la période de transition, afin que les utilisateurs puissent toujours ouvrir l’ancienne origine pour exporter leur sauvegarde.

