# Mémo Rapide : Prérequis Mise en Bêta 🧪🚀

> **Objectif :** Checklist courte des dernières étapes indispensables avant d’ouvrir **StageCleared** aux bêta-testeurs sur `main`.  
> *(Pour la feuille de route complète jusqu’à la `v1.0.0` publique, voir [`docs/V1-LAUNCH-CHECKLIST.md`](./V1-LAUNCH-CHECKLIST.md). Comme ce dernier, ce fichier devra être retiré avant le squash final `v1.0.0`.)*

---

## 1. Domaine & Environnements Vercel (à figer en premier)

- [ ] **Figer l’URL de Bêta avant d’inviter les testeurs :**
  - StageCleared étant **100 % Local-First** (`IndexedDB` + `localStorage`), toutes les données des testeurs sont rattachées à l’origine exacte du site (*Same-Origin Policy*). Changer de domaine ou de sous-domaine plus tard nécessiterait un export/import JSON manuel.
- [ ] **Vérifier les branches Vercel :**
  - `Production Branch = main`
  - `Preview` activée sur `dev` et les PR.
- [ ] **Variables d’environnement sur Vercel (Preview & Production) :**
  - `TWITCH_CLIENT_ID` *(serveur uniquement, sans `VITE_`)*
  - `TWITCH_CLIENT_SECRET` *(serveur uniquement, sans `VITE_`)*
  - `VITE_APP_URL` *(URL publique de l’instance)*
  - `VITE_WEB3FORMS_ACCESS_KEY` *(clé publique Web3Forms pour les retours bêta)*

---

## 2. Relais de Contact Bêta (Web3Forms)

- [ ] Générer une clé publique sur [web3forms.com](https://web3forms.com).
- [ ] Renseigner `VITE_WEB3FORMS_ACCESS_KEY` dans `.env.local` (tests locaux) et sur **Vercel (Preview & Production)**.
- [ ] Vérifier dans [`src/lib/feature-flags.ts`](../src/lib/feature-flags.ts) que :
  - `privateContactForm` est à `true`
  - `publicRepoLinks` reste à `false` tant que le dépôt GitHub est privé.
- [ ] Tester un envoi réel depuis **Paramètres → À propos** (réception de l’e-mail + validation du Honeypot, du Time Trap `< 3,5 s` et du cooldown `60 s`).

---

## 3. Sécuriser la Livraison (`CI` & Version Bêta)

- [ ] **Ajouter `.github/workflows/ci.yml`** *(recommandé)* :
  - Exécuter `npm ci`, `npm run build` (`tsc -b && vite build`) et `npm run lint` sur `push` (`dev`, `main`) et `pull_request`.
- [ ] **Préparer la release `1.0.0-beta.2` :**
  - Passer `"version"` à `"1.0.0-beta.2"` dans [`package.json`](../package.json).
  - Ajouter l’entrée `1.0.0-beta.2` dans `APP_CHANGELOG` ([`src/data/changelog.ts`](../src/data/changelog.ts)) pour lister les apports depuis `beta.1` (bannière/toast PWA, export mobile GOTY, ergonomie mobile *bottom-sheets*, Konami Code & skin 16-Bit, pertinence IGDB & badges `gameType`).
  - L’incrément de version déclenchera automatiquement la bannière de mise à jour PWA et le toast « Nouveautés » sur les appareils déjà installés.

---

## 4. Déploiement & Smoke Test Mobile / Desktop

- [ ] Pousser `dev` sur `origin/dev` et vérifier le build Preview Vercel.
- [ ] Merger `dev` → `main` et pousser `main`.
- [ ] Faire un parcours rapide sur vrai smartphone (`360px`–`390px`) en conditions réelles :
  - [ ] Recherche IGDB (`Half-Life`, `GTA`) : épisodes principaux en tête, filtre *Tous / Jeux principaux* OK.
  - [ ] Ajout d’un jeu, notation `/100` (slider + paliers `-5/-1/+1/+5`), sauvegarde.
  - [ ] Export PNG & partage Web Share (**Game Wrapped** + **Hall of Fame GOTY**).
  - [ ] Export puis ré-import d’une sauvegarde JSON (`stagecleared-backup.json`).
  - [ ] Envoi d’un message test via le formulaire de contact dans **À propos**.

---

## 5. Rappel : ce qui attendra la `v1.0.0` publique

*(Ne bloque pas la Bêta)* :
- Passage de `FEATURE_FLAGS.publicRepoLinks` à `true` et activation **Ko-fi** (`KOFI_URL` dans `contact-support-section.tsx`, création de `.github/FUNDING.yml` avec `ko_fi:`).
- Audits pré-MEP (Lighthouse PWA/Perf, revue i18n/docs, captures Desktop + Mobile dans `README.md`).
- Sauvegarde cron Git sur NAS, suppression de `docs/BETA-LAUNCH-CHECKLIST.md` et `docs/V1-LAUNCH-CHECKLIST.md`, squash anonyme et passage du dépôt en **Public**.
