# 04 — Cockpit d’Accueil, Thèmes, Ergonomie Mobile & i18n

## 1. Cockpit d’Accueil (`HomeView`)

[`HomeView`](../../src/components/home/home-view.tsx) sert de point d’entrée orienté action rapide :
- **Cockpit 6 KPIs interactifs :** grille responsive (`grid-cols-2 sm:grid-cols-3 xl:grid-cols-6`) affichant *Total collection*, *En cours*, *Finis en {année}* (avec heures de l’année), *Backlog* (filtre direct vers la ludothèque), *Terminés (total)* (dont Platine) et *Temps de jeu*.
- **Jeux en cours (`playing`) :** incrémentation rapide `+1h` en un clic et bouton de complétion express ouvrant [`QuickCompleteModal`](../../src/components/home/quick-complete-modal.tsx) (saisie date de fin, note sur 100, heures, avis et présélection GOTY).
- **Édition chronologique de fiche ([`GameDetailDialog`](../../src/components/game/game-detail-dialog.tsx)) :** le mode édition suit le flux naturel du joueur (*Suivi & Contexte* : Statut → Plateforme → Temps de jeu → Date de fin mise en avant si terminé, puis *Verdict* : Note centésimale 0–100 → Candidat GOTY → Micro-critique), aligné sur mobile et desktop.
- **Sorties Wishlist imminentes :** aperçu trié des jeux attendus avec compte à rebours.
- **Bilan express annuel & raccourcis :** compteurs de l’année en cours et accès direct aux modules Radar, Game Wrapped et The Game Awards.
- **Vue au démarrage configurable :** choix entre *Cockpit Accueil* (`home`) et *Ludothèque* (`library`) via `AppSettings.defaultStartView`.

## 2. Moteur de Thèmes & Design Tokens (`src/lib/theme.ts`, `src/index.css`)

Le système de thèmes ([`src/lib/theme.ts`](../../src/lib/theme.ts)) dissocie :
1. **L’ambiance d’affichage (`ThemeMode`) :** `dark` (Sombre OLED), `light` (Clair), ou `system` (écoute dynamique de `prefers-color-scheme`).
2. **La couleur d’accentuation (`PrimaryColor`) :** 6 palettes (*Indigo RPG*, *Cyber Matrix*, *Cobalt PlayStation*, *Ruby Arcade*, *Trophy Hunter*, *Synthwave Neon*) injectées via l’attribut `data-primary` sur `<html>` et des variables CSS (`--brand`, `--brand-gradient`, `--brand-shadow`).

## 3. Ergonomie Mobile-First, Micro-Interactions & Skeletons

- **Navigation duale, CTA Desktop & Extended FAB rétractable :**
  - **Desktop :** barre d'en-tête intégrant un bouton d’action primaire contextuel (`+ Ajouter un jeu` ou `+ Ajouter au radar` sur la vue Radar), un raccourci clavier `⌘K` / `Ctrl+K`, et des boutons d’ajout dédiés sur les vues Ludothèque et Radar, ainsi que des badges compteurs sur les onglets **Ludothèque** et **Radar**.
  - **Mobile :** dock flottant inférieur ([`BottomDock`](../../src/components/layout/bottom-dock.tsx)) avec badges compteurs sur **Ludothèque** (`gamesCount`) et **Radar** (`radarCount`), touch targets rehaussées (`min-h-[52px] py-2`) et respect des zones d'évitement système `env(safe-area-inset-bottom)`.
  - **Extended FAB rétractable (Ludothèque & Radar) :** bouton d'action principal flottant au-dessus du dock mobile (`bottom-[calc(5.75rem+env(safe-area-inset-bottom))]` pour une garde au sol garantie de 18-20px). Au repos en haut de page, il se présente sous forme de pilule (`[ + Ajouter un jeu ]` ou `[ + Ajouter au radar ]`) ; dès qu'un défilement vers le bas est détecté (`scrollY > 60px`), il se condense avec fluidité en bouton circulaire `(+)` de 48×48px tout en conservant son alignement et son identité visuelle claire (fond carte/blanc épuré et icône brand émeraude).
  - **Pré-remplissage intelligent & fiche contextuelle sans redirection forcée :** le FAB et le CTA desktop transmettent un statut par défaut contextuel (`backlog` pour la ludothèque, `wishlist` pour le radar). L’ouverture d’une fiche détaillée depuis **Radar**, **TGA** ou la **Recherche** conserve la vue active (sans bascule forcée vers la ludothèque ni filtre `wishlist` vide) tout en gardant la fiche synchronisée avec Dexie.js.
  - **Scroll-to-top instantané :** chaque changement de vue ou de filtre de statut déclenche `window.scrollTo({ top: 0, behavior: 'instant' })` pour repositionner l'utilisateur au sommet de la vue.
- **Modales Bottom-Sheet & Confort tactile iOS/Android :**
  - [`DialogContent`](../../src/components/ui/dialog.tsx) est configuré par défaut en `mobileSheet = true` (ancrage en bas d'écran avec coins supérieurs arrondis `rounded-t-3xl`, grab-handle tactile en haut de feuille et hauteur maximale en `max-h-[88dvh]`, tout en restant parfaitement centré avec `sm:rounded-3xl` sur desktop).
  - Zones tactiles et lisibilité renforcées : taille de police de base portée à 16.5px sur smartphone dans [`src/index.css`](../../src/index.css) et hauteurs minimales des boutons portées à 42px (standard) et 36px (sm) dans [`buttonVariants`](../../src/components/ui/button.tsx).
- **Aide rapide & Onboarding Local-First (`HelpDialog`) :** bouton `?` discret dans l’en-tête ouvrant [`HelpDialog`](../../src/components/layout/help-dialog.tsx) (`Dialog` shadcn/Base UI) pour rappeler le modèle sans compte, le raccourci vers l’onglet *Données* des réglages (`initialTab="data"`), la boucle en 3 étapes, le barème colorimétrique (`/100` + $\Delta$) et l’installation PWA.
- **Retours haptiques (`src/lib/haptics.ts`) :** encapsulation sécurisée de `navigator.vibrate` vérifiant systématiquement `AppSettings.enableHaptics` (lecture `localStorage` + synchronisation mémoire instantanée via `setHapticsEnabled` et `navigator.vibrate(0)` à la désactivation), réservée aux actions clés délibérées (notation centésimale, votes TGA, ajout/modification/suppression, exports HD) et retirée de la navigation, des menus, des onglets et des filtres.
- **Toasts & Skeletons :** notifications découplées (`src/lib/toast.ts` + `src/components/ui/toast.tsx`) et états de chargement `Skeleton` ([`src/components/ui/skeleton.tsx`](../../src/components/ui/skeleton.tsx)) évitant le *Flash of Empty State* pendant la résolution asynchrone d’IndexedDB ou d’IGDB.

## 4. Internationalisation Bilingue FR / EN (`src/lib/i18n/`)

L’application intègre un système i18n zéro-dépendance et strictement typé ([`src/lib/i18n/index.ts`](../../src/lib/i18n/index.ts)) :
- **Contrat strict (`TranslationSchema` dans [`types.ts`](../../src/lib/i18n/types.ts)) :** toute clé manquante entre [`fr.ts`](../../src/lib/i18n/locales/fr.ts) et [`en.ts`](../../src/lib/i18n/locales/en.ts) bloque la compilation TypeScript (`tsc -b`).
- **Résolution automatique (`system` / `fr` / `en`) :** détection via `window.navigator.language`, synchronisation de `<html lang="...">` et helpers `formatDate` / `formatNumber` basés sur `Intl`.

