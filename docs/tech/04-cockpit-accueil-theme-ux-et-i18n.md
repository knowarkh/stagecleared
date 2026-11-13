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

- **Navigation duale :** barre d’onglets desktop en en-tête ([`App.tsx`](../../src/App.tsx)) et dock flottant inférieur sur mobile ([`BottomDock`](../../src/components/layout/bottom-dock.tsx)) respectant `env(safe-area-inset-bottom)` pour une prise en main à une main.
- **Raccourci clavier global :** `⌘K` / `Ctrl+K` ouvre instantanément la recherche IGDB ([`GameSearchDialog`](../../src/components/game/game-search-dialog.tsx)).
- **Aide rapide & Onboarding Local-First (`HelpDialog`) :** bouton `?` discret dans l’en-tête ouvrant [`HelpDialog`](../../src/components/layout/help-dialog.tsx) (`Dialog` shadcn/Base UI) pour rappeler le modèle sans compte, le raccourci vers l’onglet *Données* des réglages (`initialTab="data"`), la boucle en 3 étapes, le barème colorimétrique (`/100` + $\Delta$) et l’installation PWA.
- **Retours haptiques (`src/lib/haptics.ts`) :** encapsulation sécurisée de `navigator.vibrate` avec profils dédiés (`selection`, `slider`, `toggle`, `vote`, `success`, `warning`), activable/désactivable dans les Préférences.
- **Toasts & Skeletons :** notifications découplées (`src/lib/toast.ts` + `src/components/ui/toast.tsx`) et états de chargement `Skeleton` ([`src/components/ui/skeleton.tsx`](../../src/components/ui/skeleton.tsx)) évitant le *Flash of Empty State* pendant la résolution asynchrone d’IndexedDB ou d’IGDB.

## 4. Internationalisation Bilingue FR / EN (`src/lib/i18n/`)

L’application intègre un système i18n zéro-dépendance et strictement typé ([`src/lib/i18n/index.ts`](../../src/lib/i18n/index.ts)) :
- **Contrat strict (`TranslationSchema` dans [`types.ts`](../../src/lib/i18n/types.ts)) :** toute clé manquante entre [`fr.ts`](../../src/lib/i18n/locales/fr.ts) et [`en.ts`](../../src/lib/i18n/locales/en.ts) bloque la compilation TypeScript (`tsc -b`).
- **Résolution automatique (`system` / `fr` / `en`) :** détection via `window.navigator.language`, synchronisation de `<html lang="...">` et helpers `formatDate` / `formatNumber` basés sur `Intl`.

