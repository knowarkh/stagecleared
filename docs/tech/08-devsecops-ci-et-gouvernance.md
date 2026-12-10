# 08 — DevSecOps, Gouvernance du Code, Contact & Soutien

## 1. Étanchéité des secrets & Variables d’environnement

| Variable | Portée | Usage | Exposition client |
| :--- | :--- | :--- | :---: |
| `TWITCH_CLIENT_ID` | Serveur (`.env.local` / Vercel / GitHub Secrets) | Auth Twitch OAuth dans `api/games.ts` & `scripts/sync-tga.ts` | ❌ Jamais |
| `TWITCH_CLIENT_SECRET` | Serveur (`.env.local` / Vercel / GitHub Secrets) | Auth Twitch OAuth dans `api/games.ts` & `scripts/sync-tga.ts` | ❌ Jamais |
| `VITE_APP_URL` | Client | URL publique de l’instance | ✅ Publique |
| `VITE_WEB3FORMS_ACCESS_KEY` | Client (optionnelle) | Clé publique de relais formulaire Web3Forms | ✅ Publique |

Modèle de configuration documenté dans [`.env.example`](../../.env.example), avec exclusion stricte de `.env*` dans [`.gitignore`](../../.gitignore).

## 2. Gouvernance des dépendances (Dependabot)

[`.github/dependabot.yml`](../../.github/dependabot.yml) maintient la surface d’attaque à jour sans bruit opérationnel :
- **Cadence hebdomadaire (`npm`) et mensuelle (`github-actions`)** ciblant la branche `dev` (`target-branch: "dev"`) avec commits conformes (*Conventional Commits* : `chore(deps)`, `ci(actions)`).
- **Regroupement (`groups`)** en deux lots (`dev-dependencies` et `runtime-dependencies`) pour les mises à jour `minor` et `patch`.
- **Blocage des sauts majeurs** sur les briques critiques (`react`, `react-dom`, `dexie`, `tailwindcss`, `vite`, `typescript`, `@types/node`) afin d’imposer une validation manuelle.
- **Résolution transitive :** usage ciblé de `"overrides"` dans [`package.json`](../../package.json) pour patcher des dépendances indirectes (`minimatch`, `glob`) sans modifier l’arbre racine.

## 3. Modèle de Propriété Intellectuelle (« Tous droits réservés »)

StageCleared adopte un modèle **code source visible mais propriétaire** ([`LICENSE`](../../LICENSE)) :
- **Objectif :** permettre l’audit de transparence (preuve de l’absence de traceurs et du stockage 100 % local), le clonage pour étude personnelle et les forks GitHub.
- **Restrictions :** toute redistribution, réutilisation de composants dans un projet tiers ou exploitation commerciale est interdite sans autorisation écrite.

## 4. Stratégie de Contact Anti-Spam & Soutien Ko-fi

Implémentée dans [`ContactSupportSection`](../../src/components/settings/contact-support-section.tsx) (onglet **Paramètres → À propos**), pilotée par [`FEATURE_FLAGS`](../../src/lib/feature-flags.ts) et `.github/` :
1. **Canal privé sans serveur (Web3Forms — actif dès la Bêta) :** masque l’adresse e-mail personnelle du mainteneur tout en évitant tout captcha visuel grâce à 3 filtres 100 % côté client :
   - **Honeypot :** champ caché hors-écran interrompant l’envoi avant tout appel réseau s’il est rempli.
   - **Time Trap :** rejet silencieux de toute soumission effectuée en moins de 3,5 secondes après montage du formulaire.
   - **Rate Limiting :** temporisation de 60 secondes persistée et revérifiée dans `sessionStorage` après un message envoyé.
   - **Contexte technique automatique :** le relais Web3Forms joint la version (`__APP_VERSION__` / `__GIT_COMMIT_SHA__`), la langue et le thème actif en pied de message, tout en validant le format e-mail s’il est renseigné.
2. **Canal public ([`.github/ISSUE_TEMPLATE/`](../../.github/ISSUE_TEMPLATE/)) & Soutien Ko-fi :** GitHub Issues s’active dès que `FEATURE_FLAGS.publicRepoLinks` passe à `true` lors de la mise en public `v1.0.0`. La carte **Ko-fi** est masquée par défaut via `FEATURE_FLAGS.kofiEnabled = false` jusqu’à ouverture officielle de la page Ko-fi (un fichier `.github/FUNDING.yml` avec `ko_fi: <pseudo>` pourra être ajouté au même moment).

## 5. Versionnage Dynamique au Build, Releases GitHub & Changelog In-App

Pour conserver une seule source de vérité sans dépendre d’appels réseau GitHub (compatibilité **offline PWA** et dépôt privé) :
- [`vite.config.ts`](../../vite.config.ts) lit `version` depuis [`package.json`](../../package.json) et injecte au build `__APP_VERSION__`, `__BUILD_YEAR__`, `__BUILD_DATE__` et `__GIT_COMMIT_SHA__` (`VERCEL_GIT_COMMIT_SHA`, déclarés dans [`src/vite-env.d.ts`](../../src/vite-env.d.ts)).
- [`src/data/changelog.ts`](../../src/data/changelog.ts) fournit `getReleaseChannel()` (détection automatique `alpha` / `beta` / `rc` / `stable` depuis le suffixe SemVer) et le journal typé `APP_CHANGELOG` (FR/EN), consommés dynamiquement par l’onglet **Paramètres → À propos** dans [`SettingsView`](../../src/components/settings/settings-view.tsx).
- [`.github/workflows/release.yml`](../../.github/workflows/release.yml) publie automatiquement une **GitHub Release** à chaque push de tag `v*` (en `prerelease` sur `-alpha`/`-beta`/`-rc`, stable sinon).

