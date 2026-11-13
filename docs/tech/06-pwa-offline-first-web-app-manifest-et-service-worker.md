# Fiche Culture Tech 06 : PWA Offline-First, Web App Manifest & Service Worker 📱🌐

## 🎯 Contexte et Enjeu Métier
Pour une application comme **StageCleared**, qui fait le pari du **Local-First** et de la souveraineté des données, l'expérience applicative mobile doit être indiscernable d'une application native iOS ou Android :
1. **Installation sans store d'application :** L'utilisateur peut ajouter l'application à son écran d'accueil en 1 clic sans passer par l'App Store ou Google Play Store.
2. **Fonctionnement Offline-First :** L'interface, les polices, les feuilles de style et l'ensemble de la ludothèque locale (IndexedDB) doivent être consultables et modifiables même dans le métro, en avion ou en cas de coupure réseau complète.
3. **Accès rapide via raccourcis d'icône (PWA Shortcuts) :** Un appui prolongé sur l'icône de l'application sur smartphone permet d'accéder directement à sa Ludothèque, au Radar de sorties ou aux Game Awards.
4. **Mise à jour fluide sans piège de cache :** Le Service Worker doit se mettre à jour instantanément lorsque de nouvelles fonctionnalités sont déployées sur Vercel, sans bloquer l'utilisateur sur une version obsolète (*Stale Service Worker trap*).

---

## 🏛️ Les 4 Piliers d'Architecture Mis en Œuvre

### 1. Web App Manifest Moderne & Raccourcis Applicatifs (`vite.config.ts`)
Le plugin `vite-plugin-pwa` génère automatiquement le fichier standard `manifest.webmanifest` avec toutes les métadonnées requises par le W3C et les moteurs Chromium / WebKit :

- **Identité visuelle :** `name`, `short_name`, `theme_color: "#0a0a0c"`, `background_color: "#0a0a0c"`, `display: "standalone"`.
- **Orientation & Scope :** `orientation: "portrait-primary"`, `start_url: "/"`, `scope: "/"`.
- **PWA Shortcuts :** Déclaration de raccourcis d'accès direct utilisables depuis le menu contextuel de l'icône sur Android et Windows :
  - *Ma Ludothèque* (`/?view=library`)
  - *Radar de Sorties* (`/?view=radar`)
  - *The Game Awards* (`/?view=tga`)
  - *Bilan Annuel* (`/?view=wrapped`)

Dans `src/App.tsx`, l'application lit dynamiquement le paramètre d'URL au démarrage (`new URLSearchParams(window.location.search).get('view')`) et active immédiatement la vue demandée, avec fallback élégant sur la préférence enregistrée en base.

```ts
// src/App.tsx
const initialViewParam = typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('view')
  : null;
const isInitialViewValid = (v: string | null): v is ActiveView =>
  v === 'library' || v === 'radar' || v === 'tga' || v === 'wrapped' || v === 'settings';

const [activeView, setActiveView] = useState<ActiveView>(
  isInitialViewValid(initialViewParam) ? initialViewParam : (settings?.defaultView ?? 'library')
);
```

### 2. Spécification des Icônes : Standard, Apple Touch & Maskable
Pour garantir un affichage parfait sur toutes les plateformes (iOS, Android, Windows, macOS), 4 formats d'icônes ont été générés et configurés :

- `pwa-192x192.png` : Icône standard pour les listes de tâches et launchers Android.
- `pwa-512x512.png` : Icône haute résolution pour les splash screens et installateurs PWA.
- `pwa-maskable-512x512.png` : Icône adaptative avec zone de sécurité (*safe zone* centrale de 80%), permettant à Android de découper l'icône en cercle, squircle ou larme sans tronquer le logo.
- `apple-touch-icon.png` (180x180) : Icône dédiée à Safari iOS pour l'écran d'accueil iPhone et iPad, déclarée via `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` dans `index.html`.

### 3. Stratégie de Caching Workbox (Precache & Runtime Stale-While-Revalidate)
La configuration de Workbox dans `vite.config.ts` distingue deux types de ressources :

1. **Precache Applicatif (Cache-First) :** L'intégralité du bundle Vite (HTML, JS, CSS, polices Geist `.woff2`, SVG, icônes) est précachée dès l'installation du Service Worker. L'application démarre ainsi instantanément en 0 ms réseau.
2. **Runtime Caching des Médias Externes (Stale-While-Revalidate) :**
   Les jaquettes et captures d'écran issues de l'API IGDB (`https://images.igdb.com/**`) sont mises en cache à la volée avec une stratégie **Stale-While-Revalidate** :
   - Si l'image est déjà en cache local, elle s'affiche immédiatement.
   - En tâche de fond, le Service Worker interroge le réseau pour rafraîchir l'image si nécessaire.
   - Limite de rétention : 500 entrées maximum, expiration automatique après 30 jours.

```ts
// vite.config.ts (Workbox runtimeCaching)
runtimeCaching: [
  {
    urlPattern: /^https:\/\/images\.igdb\.com\/.*/i,
    handler: 'StaleWhileRevalidate',
    options: {
      cacheName: 'igdb-images-cache',
      expiration: {
        maxEntries: 500,
        maxAgeSeconds: 60 * 60 * 24 * 30, // 30 jours
      },
      cacheableResponse: {
        statuses: [0, 200],
      },
    },
  },
]
```

### 4. Configuration Déploiement Vercel & Évitement du "Stale Service Worker" (`vercel.json`)
L'un des plus grands pièges des PWA en production est la mise en cache abusive du fichier `sw.js` par les CDN ou les navigateurs : si `sw.js` est servi avec un en-tête `Cache-Control` à longue durée, le navigateur ne viendra jamais chercher la nouvelle version du Service Worker, bloquant l'utilisateur sur une version obsolète du site indéfiniment.

Le fichier `vercel.json` applique les meilleures pratiques de mise en cache HTTP et de sécurité :

1. **`sw.js` & `manifest.webmanifest` :**
   `Cache-Control: public, max-age=0, must-revalidate`
   → Le navigateur vérifie systématiquement auprès du serveur si un nouveau worker existe (revalidation ETag/304).
2. **Assets immuables Vite (`/assets/**`) :**
   `Cache-Control: public, max-age=31536000, immutable`
   → Les fichiers hachés (`index-B1VEIPHG.js`) sont mis en cache 1 an sans risque de collision.
3. **Sécurité DevSecOps (En-têtes HTTP) :**
   - `X-Frame-Options: DENY` (protection contre le clickjacking).
   - `X-Content-Type-Options: nosniff` (protection contre le MIME-sniffing).
   - `Referrer-Policy: strict-origin-when-cross-origin`.
4. **Routage SPA & Serverless Function :**
   - Redirection de `/api/games` vers la Serverless Function Vercel.
   - Rewriting universel de toutes les routes clientes vers `/index.html`.

---

## ⚖️ Compromis Techniques (*Trade-Offs*)

| Option Envisagée | Avantages | Inconvénients | Choix Retenu & Justification |
| :--- | :--- | :--- | :--- |
| **A. Site web classique sans Service Worker** | Zéro complexité de cache, mises à jour immédiates | Inutilisable hors-ligne, aucune installation mobile, temps de chargement réseau dépendant | ❌ Rejeté car viole l'engagement Local-First et l'expérience mobile-first |
| **B. Service Worker manuel (Vanilla JS)** | Contrôle absolu sur les événements `fetch` et `install` | Code verbeux, maintenance lourde, risques élevés de bugs de cache et d'invalidation | ❌ Rejeté : Réinventer Workbox apporte peu de valeur et beaucoup de risques |
| **C. `vite-plugin-pwa` avec Workbox automatique + `vercel.json` optimisé** | Intégration parfaite dans la chaîne de build Vite, génération de manifest type-safe, gestion fine du cycle de vie `autoUpdate`, gestion Stale-While-Revalidate des jaquettes IGDB | Nécessite de bien configurer les en-têtes HTTP de non-cache sur `sw.js` | ✅ **Retenu** : Solution industrielle robuste, garantissant un fonctionnement offline instantané et des mises à jour transparentes |

---

## 🔍 Validation & Vérifications Effectuées

1. **Compilation & Typage Strict :**
   - `npm run lint` validé avec **0 erreur et 0 warning**.
   - `npm run build` exécuté avec succès : production des bundles optimisés, de `dist/manifest.webmanifest`, `dist/sw.js` (22 entrées pré-cachées, 1.26 Mo) et `dist/workbox-*.js`.
2. **Conformité DevSecOps :**
   - En-têtes HTTP stricts déclarés dans `vercel.json`.
   - Zéro fuite de secret : les identifiants Twitch / IGDB restent strictement confinés dans la Serverless Function `/api/games`.

