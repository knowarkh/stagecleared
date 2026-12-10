# Documentation Technique StageCleared 📚🎮

Bienvenue dans la documentation d’architecture de **StageCleared**, le tracker ludique **Local-First** (Ludothèque, Radar de sorties IGDB, Bilan Annuel *Game Wrapped* & Pronostics The Game Awards).

Ces 9 fiches consolident les choix d’architecture, les compromis techniques (*trade-offs*) et les invariants DevSecOps alignés sur l’état actuel du code.

| N° | Fiche d’Architecture | Domaine couvert |
| :---: | :--- | :--- |
| **01** | [Architecture Local-First avec Dexie.js & Sauvegarde Souveraine](./tech/01-architecture-local-first-dexie-et-backup.md) | IndexedDB, schéma v2, `useLiveQuery`, export/import JSON transactionnel |
| **02** | [Proxy Serverless IGDB & Radar de Sorties](./tech/02-proxy-igdb-et-radar-sorties.md) | Reverse-proxy `/api/games`, cache OAuth Twitch, APICalypse, compte à rebours |
| **03** | [Notation Centésimale, Double Jauge & Ludothèque](./tech/03-notation-centesimale-et-ludotheque.md) | Échelle 0–100, indice $\Delta$, 8 tris et filtres réactifs |
| **04** | [Cockpit d’Accueil, Thèmes, Ergonomie Mobile & i18n](./tech/04-cockpit-accueil-theme-ux-et-i18n.md) | `HomeView`, 6 palettes, Dock mobile, haptique, i18n FR/EN type-safe |
| **05** | [Moteur d’Export Visuel HD Côté Client & Bilan Game Wrapped](./tech/05-export-visuel-canvas-hd-et-wrapped.md) | `html-to-image` Retina 2x, Story 9:16 (Top 5) & Post 1:1 (Top 3), Scale Wrapper |
| **06** | [The Game Awards : Archives 2014–2026, Pipeline d’Ingestion & Pronostics](./tech/06-tga-pipeline-hall-of-fame-et-pronostics.md) | Archives 2014–2026, Hall of Fame, Podium Top 3, `sync-tga.ts`, modularité rétro |
| **07** | [PWA Offline-First, Manifest & Déploiement Vercel](./tech/07-pwa-offline-et-deploiement-vercel.md) | `vite-plugin-pwa`, Workbox, icônes v2, `vercel.json`, migration de domaine |
| **08** | [DevSecOps, Gouvernance du Code, Contact & Soutien](./tech/08-devsecops-ci-et-gouvernance.md) | Secrets, Dependabot, « Tous droits réservés », anti-spam client, soutien Ko-fi |
| **09** | [Design System, Affordance Visuelle & Composants](./tech/09-design-system-affordance-et-composants.md) | Affordance, taxonomie des 4 familles, `StatusDot`, `Badge readonly`, élimination des fausses affordances |
