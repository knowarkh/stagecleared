# Checklist Bêta → Lancement Public v1.0.0 🚀

> **Note :** Ce document pilote l’ensemble des chantiers techniques, CI/CD, Vercel, audits pré-MEP et étapes d’ouverture publique avant la `v1.0.0`.  
> **À supprimer** (ou déplacer hors du dépôt) juste avant le squash final de l’historique Git pour la mise en public.

---

## 1. Chantiers Produit & UX Bêta (sur branche `dev`)

- [x] **Ergonomie mobile :** passe complète sur toutes les vues (Cockpit Accueil, Ludothèque, modales en *bottom-sheets*, prévention du zoom iOS, cibles tactiles élargies, paliers de note `-5/-1/+1/+5`, filtres repliables, Radar, TGA, Hall of Fame GOTY + export/partage Web Share mobile, Paramètres, padding du bouton d'accueil et FAB rétractable néon/laqué) sur petits écrans (`360px`–`390px`) et zones `safe-area-inset-*`.
- [x] **Pertinence des résultats de recherche IGDB ([`api/games.ts`](../api/games.ts), [`src/lib/igdb-utils.ts`](../src/lib/igdb-utils.ts) & [`GameSearchDialog`](../src/components/game/game-search-dialog.tsx)) :**
  - Double requête parallèle (canonique `game_type = (0, 2, 4, 8, 9) & version_parent = null` + pool large) et scoring composite validé en live (`Half-Life`, `GTA`).
  - Cache mémoire TTL (`10 min`) + `Cache-Control: public, s-maxage=900, stale-while-revalidate=3600` sur `q=`, badges `gameType` (`Mod`, `DLC`, `Stand-alone`, `Remake`, `Remaster`), filtre rapide *Tous / Jeux principaux* et correction de routage proxy 404 sur PWA mobile.
- [x] **Easter egg :** Konami Code (`↑ ↑ ↓ ↓ ← → ← → B A`) via clavier + mini manette HUD ou 7 appuis sur la version dans **À propos** (manette tactile mobile), animation confettis pixels `STAGE CLEARED !`, jingle chiptune Web Audio API et skin export HD **16-Bit Arcade** (`wrappedTheme: 'retro16bit'`).
- [x] **Préparation de la Bêta 2 ([`package.json`](../package.json) & [`src/data/changelog.ts`](../src/data/changelog.ts)) :**
  - Version incrémentée à `1.0.0-beta.2` avec journal détaillé bilingue (PWA update prompt, toast nouveautés, ergonomie mobile, Web3Forms, filtres IGDB).
- [ ] **Relais Web3Forms (test bêta en conditions réelles) :** *(implémentation prête dans [`ContactSupportSection`](../src/components/settings/contact-support-section.tsx) avec `FEATURE_FLAGS.privateContactForm = true`)*
  - Générer la clé publique gratuite sur [web3forms.com](https://web3forms.com).
  - Renseigner `VITE_WEB3FORMS_ACCESS_KEY` dans `.env.local` et sur **Vercel (Preview & Production)**.
  - Valider l’envoi réel depuis **Paramètres → Contact** (réception mail + Honeypot + Time Trap `< 3,5 s` + cooldown `60 s`).
- [ ] **Figer l’URL de Bêta avant d’inviter les testeurs :**
  - StageCleared étant **100 % Local-First** (`IndexedDB` + `localStorage`), toutes les données des testeurs sont rattachées à l’origine exacte du site (*Same-Origin Policy*). Tout changement ultérieur d'URL nécessitera un export/import JSON manuel.
- [ ] **Déploiement `dev` → `main` & Smoke Test Smartphone :**
  - Pousser `dev` sur `origin/dev`, valider le build Preview Vercel, merger `dev` vers `main`.
  - Parcours test sur smartphone (`360px`–`390px`) : recherche IGDB avec filtres, ajout d'un jeu, notation centésimale, export HD & partage Web Share natif, export/import JSON et envoi de message contact.

---

## 2. CI/CD, Gestion des Versions & Notes de Version

- [x] **Workflow CI GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) :**
  - Déclenchement automatique sur `push` (`main`, `dev`) et `pull_request` : `npm ci`, `npm run lint` (`eslint .`) et `npm run build` (`tsc -b && vite build`) avec annulation des runs concurrents.
- [ ] **Convention de branches & commits (à formaliser dans `AGENTS.md` / `GEMINI.md`) :**
  - Règle stricte : développements sur `dev` (ou branches `feat/...`, `fix/...`), `main` réservée aux builds livrables en production, commits **Conventional Commits** obligatoires.
- [ ] **Stratégie de versionnage (SemVer) & Livraison automatisée :**
  - Cycle : `v1.0.0-beta.1` → `v1.0.0-beta.2` → `v1.0.0-beta.N` → `v1.0.0` (MEP publique), puis `v1.0.x` (patchs correctifs) et `v1.x.0` (nouvelles fonctionnalités).
  - Automatiser la création des **GitHub Releases** sur push de tag `v*` avec génération automatique des **Release Notes** à partir des Conventional Commits / PRs.
- [x] **Changelog In-App (Notes de version côté utilisateur) :**
  - Module [`src/data/changelog.ts`](../src/data/changelog.ts) en place avec injection automatique de `package.json.version`, badge canal SemVer (`alpha` / `beta` / `rc` / `stable`) et historique bilingue dans **Paramètres → À propos**, complété par [`PwaUpdatePrompt`](../src/components/layout/pwa-update-prompt.tsx) (bandeau de mise à jour PWA + toast post-livraison).
- [ ] **Sauvegarde des dépôts GitHub sur NAS :**
  - Mettre en place un script cron sur le NAS (`git clone --mirror` + `git remote update`) pour sauvegarder régulièrement l’ensemble des dépôts privés/publics (`stagecleared`, `solarsystem3d`, `innersleeve`, etc.).

---

## 3. Vercel, Domaine, Sous-domaines & Monitoring

- [ ] **Architecture de déploiement Vercel (4 projets) :**
  - Vérifier pour chaque projet : `Production Branch = main`, déploiements Preview sur `dev`/PR, variables d’environnement distinctes Preview vs Production.
  - Pour StageCleared : vérifier `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `VITE_APP_URL`, `VITE_WEB3FORMS_ACCESS_KEY`.
- [ ] **Nom de domaine & Sous-domaines (via Vercel Domains) :**
  - Vérifier la disponibilité et le budget du/des domaines cibles (`stagecleared.com` ou domaine ombrelle).
  - Arbitrer entre domaine dédié par projet vs **sous-domaines par projet** (ex. `stagecleared.<domaine>`, `solarsystem3d.<domaine>`, `innersleeve.<domaine>`).
  - Étudier le routage DNS **Wildcard (`*.<domaine>`)** vs enregistrements `CNAME` explicites : vérifier que chaque sous-domaine reste isolé par la *Same-Origin Policy* (chaque app conserve son propre `IndexedDB` et `localStorage` sans collision).
- [ ] **Monitoring, Quotas & Trafic :**
  - Configurer les alertes et tableaux de bord Vercel (erreurs Serverless `/api/games`, bande passante, limites du plan Hobby/Pro).
  - Contrôler le trafic et les quotas IGDB/Twitch (rate limit 4 req/s, efficacité du cache Edge `s-maxage=900` pour `q=` et `s-maxage=3600` pour `id`/`upcoming`/`pretenders`).
  - *(Note multi-projets : StageCleared est 100 % Local-First sans base distante ; penser au cron anti-pause Supabase uniquement sur les autres projets qui utilisent Supabase).*

---

## 4. Audits Pré-MEP Obligatoires (Avant `v1.0.0`)

- [ ] **Recommandations Vercel & Performance PWA :** audit Lighthouse (Performance, Accessibilité, Bonnes Pratiques, SEO, PWA installable), optimisation taille du bundle (`codeSplitting` si pertinent).
- [x] **Revue de code complète :** lisibilité, factorisation, typage strict (`0 any`), zéro code mort, build et lint sans erreurs ni avertissements.
- [ ] **Audit robustesse & sécurité :** étanchéité des secrets (aucun secret sous `VITE_`), gestion des erreurs réseau/IGDB/IndexedDB, validation stricte des imports JSON, en-têtes HTTP (`vercel.json`).
- [x] **Audit UI / UX & Cohérence éditoriale :** homogénéité des libellés FR/EN (`src/lib/i18n/`), typographie française soignée (guillemets, espaces insécables), descriptions, menus, états vides et messages d’erreur.
- [ ] **Cohérence Documentation ↔ Code :** repasser sur `README.md` et `docs/tech/*` après les derniers ajouts bêta.
- [ ] **Captures d’écran dans `README.md` :** réaliser et intégrer des captures propres Desktop + Mobile (Cockpit, Ludothèque/Double Jauge, Radar, Game Wrapped, TGA) avant le passage en public.

---

## 5. Bascule Ouverture Publique (`v1.0.0`) & Soutien Ko-fi

- [ ] Passer `FEATURE_FLAGS.publicRepoLinks` à `true` dans [`src/lib/feature-flags.ts`](../src/lib/feature-flags.ts) (active les liens publics GitHub Issues dans l’UI).
- [ ] Passer la version à `1.0.0` dans [`package.json`](../package.json), [`src/data/changelog.ts`](../src/data/changelog.ts) et [`README.md`](../README.md) (`SettingsView` récupère la version et le badge `Stable` automatiquement au build).
- [ ] Valider `npm run build` et `npm run lint` (0 erreur, 0 warning).
- [ ] **Ko-fi :**
  - Créer le compte sur [ko-fi.com](https://ko-fi.com) et configurer le moyen de paiement.
  - Renseigner `KOFI_URL` dans [`ContactSupportSection`](../src/components/settings/contact-support-section.tsx) pour rendre le bouton cliquable.
  - Créer `.github/FUNDING.yml` avec `ko_fi: <pseudo>` (et ajouter optionnellement le lien dans [`.github/ISSUE_TEMPLATE/config.yml`](../.github/ISSUE_TEMPLATE/config.yml)), puis mettre à jour [`README.md`](../README.md).
- [ ] Supprimer ce fichier `docs/V1-LAUNCH-CHECKLIST.md` et **sauvegarder hors dépôt** toute archive locale souhaitée.
- [ ] **Squash anonyme & Tag `v1.0.0` :**
  ```bash
  git config --local user.name "knowarkh"
  git config --local user.email "34766442+knowarkh@users.noreply.github.com"

  git checkout --orphan release-v1
  git add -A
  git commit -m "chore(release): initial public release v1.0.0"
  git branch -M release-v1 main
  git branch -f dev main
  git tag -a v1.0.0 -m "StageCleared v1.0.0"

  git push --force origin main dev
  git push origin v1.0.0
  ```
- [ ] Passer le dépôt en **Public** dans **GitHub → Settings → Danger Zone** (avec `LICENSE` « Tous droits réservés », templates d’issues et GitHub Actions CI déjà en place), et vérifier **Dependabot alerts / security updates**.
