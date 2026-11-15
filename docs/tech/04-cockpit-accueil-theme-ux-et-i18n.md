# 04 — Cockpit d’Accueil, Thèmes, Ergonomie Mobile & i18n

## 1. Cockpit d’Accueil (`HomeView`)

[`HomeView`](../../src/components/home/home-view.tsx) sert de point d’entrée orienté action rapide :
- **Jeux en cours (`playing`) :** incrémentation rapide `+1h` en un clic et bouton de complétion express ouvrant [`QuickCompleteModal`](../../src/components/home/quick-complete-modal.tsx) (saisie date de fin, note sur 100, heures, avis et présélection GOTY).
- **Sorties Wishlist imminentes :** aperçu trié des jeux attendus avec compte à rebours.
- **Bilan express annuel & raccourcis :** compteurs de l’année en cours et accès direct aux modules Radar, Game Wrapped et The Game Awards.
- **Vue au démarrage configurable :** choix entre *Cockpit Accueil* (`home`) et *Ludothèque* (`library`) via `AppSettings.defaultStartView`.

## 2. Moteur de Thèmes & Design Tokens (`src/lib/theme.ts`, `src/index.css`)

Le système de thèmes ([`src/lib/theme.ts`](../../src/lib/theme.ts)) dissocie :
1. **L’ambiance d’affichage (`ThemeMode`) :** `dark` (Sombre OLED), `light` (Clair), ou `system` (écoute dynamique de `prefers-color-scheme`).
2. **La couleur d’accentuation (`PrimaryColor`) :** 6 palettes (*Indigo RPG*, *Cyber Matrix*, *Cobalt PlayStation*, *Ruby Arcade*, *Trophy Hunter*, *Synthwave Neon*) injectées via l’attribut `data-primary` sur `<html>` et des variables CSS (`--brand`, `--brand-gradient`, `--brand-shadow`).

## 3. Ergonomie Mobile-First, Micro-Interactions & Skeletons

- **Navigation duale & Action à une main :** barre d’onglets desktop en en-tête ([`App.tsx`](../../src/App.tsx)) avec gestion `env(safe-area-inset-top)`, et dock flottant inférieur sur mobile ([`BottomDock`](../../src/components/layout/bottom-dock.tsx)) respectant `env(safe-area-inset-bottom)`.
- **Modales Bottom-Sheet & Confort tactile iOS/Android :**
  - [`DialogContent`](../../src/components/ui/dialog.tsx) supporte l’option `mobileSheet` (ancrage en bas en `dvh` avec `overscroll-contain` sur `< sm:` tout en restant centré sur desktop), une croix de fermeture dégagée (`pr-12` sur les en-têtes), et des sélecteurs [`CustomSelect`](../../src/components/ui/select.tsx) à alignement auto-ajusté selon le bord d’écran.
  - Champs de saisie en `text-base sm:text-sm` ([`Input`](../../src/components/ui/input.tsx), [`GameDetailDialog`](../../src/components/game/game-detail-dialog.tsx)) + `inputMode="numeric"` pour neutraliser le zoom automatique iOS Safari ; focus clavier auto restreint à desktop (`pointer: fine`) dans [`GameSearchDialog`](../../src/components/game/game-search-dialog.tsx).
  - Barre [`GameSortFilterBar`](../../src/components/game/game-sort-filter-bar.tsx) repliable sur mobile (*Tri & Filtres* avec compteur actif), jauges [`GameRatingGauge`](../../src/components/game/game-rating-gauge.tsx) avec pas fins `-5 / -1 / +1 / +5` et mode 100 % tactile dans [`Top3GotyModal`](../../src/components/tga/top3-goty-modal.tsx).
  - Utilitaires CSS `.no-scrollbar` et `touch-action: manipulation` dans [`src/index.css`](../../src/index.css) ; animations `:hover` d’élévation restreintes à `md:+`.
- **Raccourci clavier global :** `⌘K` / `Ctrl+K` ouvre instantanément la recherche IGDB ([`GameSearchDialog`](../../src/components/game/game-search-dialog.tsx)).
- **Aide rapide & Onboarding Local-First (`HelpDialog`) :** bouton `?` discret dans l’en-tête ouvrant [`HelpDialog`](../../src/components/layout/help-dialog.tsx) (`Dialog` shadcn/Base UI) pour rappeler le modèle sans compte, le raccourci vers l’onglet *Données* des réglages (`initialTab="data"`), la boucle en 3 étapes, le barème colorimétrique (`/100` + $\Delta$) et l’installation PWA.
- **Retours haptiques (`src/lib/haptics.ts`) :** encapsulation sécurisée de `navigator.vibrate` vérifiant systématiquement `AppSettings.enableHaptics` (lecture `localStorage` + synchronisation mémoire instantanée via `setHapticsEnabled` et `navigator.vibrate(0)` à la désactivation), réservée aux actions clés délibérées (notation centésimale, votes TGA, ajout/modification/suppression, exports HD) et retirée de la navigation, des menus, des onglets et des filtres.
- **Toasts & Skeletons :** notifications découplées (`src/lib/toast.ts` + `src/components/ui/toast.tsx`) et états de chargement `Skeleton` ([`src/components/ui/skeleton.tsx`](../../src/components/ui/skeleton.tsx)) évitant le *Flash of Empty State* pendant la résolution asynchrone d’IndexedDB ou d’IGDB.

## 4. Internationalisation Bilingue FR / EN (`src/lib/i18n/`)

L’application intègre un système i18n zéro-dépendance et strictement typé ([`src/lib/i18n/index.ts`](../../src/lib/i18n/index.ts)) :
- **Contrat strict (`TranslationSchema` dans [`types.ts`](../../src/lib/i18n/types.ts)) :** toute clé manquante entre [`fr.ts`](../../src/lib/i18n/locales/fr.ts) et [`en.ts`](../../src/lib/i18n/locales/en.ts) bloque la compilation TypeScript (`tsc -b`).
- **Résolution automatique (`system` / `fr` / `en`) :** détection via `window.navigator.language`, synchronisation de `<html lang="...">` et helpers `formatDate` / `formatNumber` basés sur `Intl`.

