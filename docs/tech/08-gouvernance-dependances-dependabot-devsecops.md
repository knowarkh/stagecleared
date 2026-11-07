# Fiche Culture Tech 08 : Gouvernance des Dépendances & DevSecOps avec Dependabot 🛡️📦

## 🎯 1. Contexte & Problématique Métier
Dans un projet web moderne comme **StageCleared** (React 19, Vite, Dexie.js, Tailwind, PWA), le fichier `package-lock.json` référence plus de 600 paquets transitifs. Maintenir ce graphe à jour est crucial pour :
1. **Sécurité :** Combler rapidement les vulnérabilités publiques (CVEs / GitHub Security Advisories) telles que les attaques par déni de service (ReDoS), traversée de répertoires ou pollution de prototype (`deepmerge`, `minimatch`, `glob`).
2. **Stabilité :** Bénéficier des corrections de bugs des bibliothèques amont sans casser les briques centrales du projet.
3. **Pérennité :** Éviter l'obsolescence technique progressive qui rend les futures montées de version insurmontables.

Cependant, une automatisation mal calibrée conduit inévitablement au **"Dependency Hell"** et à la **fatigue d'alerte** : être submergé par 10 à 20 Pull Requests isolées par semaine crée de la friction et pousse les équipes à merger aveuglément ou à désactiver les robots.

---

## ⚖️ 2. Analyse Comparative & Trade-offs

Trois approches de gouvernance des dépendances ont été évaluées pour le projet :

| Critère | Alternative A : Dependabot Standard (Par défaut) | Alternative B : Dependabot Groupé & Stratégique (Retenue) | Alternative C : Renovate Bot (Mend) |
|---|---|---|---|
| **Volume de Pull Requests** | Élevé (1 PR par paquet mis à jour) | Très faible (1 à 2 PRs groupées par semaine) | Faible (regroupement hautement configurable) |
| **Charge mentale / Bruit** | Forte fatigue d'alerte | Optimale (revue hebdomadaire dédiée le lundi) | Réduite si l'auto-merge est fiabilisé |
| **Respect des conventions** | Message de commit générique | Conventional Commits configuré (`chore(deps): ...`) | Messages très personnalisables |
| **Complexité de configuration** | Quasi nulle (défaut GitHub) | Modérée (fichier `.github/dependabot.yml` déclaratif) | Élevée (fichier JSON5 volumineux, GitHub App tierce) |
| **Intégration GitHub native** | 100% native (zéro outil externe) | 100% native (zéro outil externe) | Nécessite une App / permissions tierces |

### 🏆 Verdict d'Architecture :
L'**Alternative B (Dependabot Groupé)** est la stratégie optimale pour StageCleared. Elle s'appuie sur le moteur natif de GitHub sans ajouter de dépendance externe, tout en éliminant le spam grâce aux **Grouped Updates** (`groups: dev-dependencies` et `groups: runtime-dependencies`).

---

## 🏛️ 3. Configuration & Règles d'Or (`.github/dependabot.yml`)

Le fichier est localisé à la racine du dépôt dans [`.github/dependabot.yml`](file:///home/admin/stagecleared/.github/dependabot.yml) :

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
      time: "06:00"
      timezone: "Europe/Paris"
    open-pull-requests-limit: 5

    commit-message:
      prefix: "chore(deps)"
      include: "scope"

    groups:
      dev-dependencies:
        patterns:
          - "@types/*"
          - "@eslint/*"
          - "eslint*"
          - "typescript*"
          - "vite*"
          - "postcss"
          - "tailwindcss"
          - "autoprefixer"
        update-types:
          - "minor"
          - "patch"

      runtime-dependencies:
        patterns:
          - "react*"
          - "dexie*"
          - "lucide-react"
          - "@base-ui/*"
          - "html-to-image"
          - "class-variance-authority"
        update-types:
          - "minor"
          - "patch"

    ignore:
      - dependency-name: "react"
        update-types: ["version-update:semver-major"]
      - dependency-name: "react-dom"
        update-types: ["version-update:semver-major"]
      - dependency-name: "dexie"
        update-types: ["version-update:semver-major"]
      - dependency-name: "tailwindcss"
        update-types: ["version-update:semver-major"]
```

---

## 🛡️ 4. Les Pièges Évités (Culture Senior DevSecOps)

### Piège n°1 : Le piège de `npm audit fix --force`
La commande `npm audit fix --force` résout les conflits en appliquant des rétrogradations majeures (*breaking downgrades*). Sur StageCleared, son exécution rétrograderait `vite-plugin-pwa` en v1 et `shadcn` en v1, brisant la compatibilité avec Vite 6 et React 19.
👉 **Règle d'or :** Utiliser la clé native `"overrides"` dans [`package.json`](file:///home/admin/stagecleared/package.json) pour forcer la version patchée d'une dépendance transitive sans impacter l'arbre racine.

### Piège n°2 : Confondre risque de build et risque d'exécution client
Sur une application front-end PWA statique, les dépendances telles que `glob`, `eslint`, ou `ts-morph` n'existent que pendant le build Vite sur la machine de dev ou en CI. Elles ne sont **jamais embarquées dans le bundle final livré au navigateur**. Une faille de type ReDoS sur un linter local n'a pas la même gravité qu'une vulnérabilité sur une API exposée sur Internet.

### Piège n°3 : Laisser les versions majeures s'auto-proposer
Une montée de version majeure (`semver-major`) sur un framework comme React, un ORM comme Dexie ou un moteur de styles comme Tailwind implique souvent des changements d'API, des dépréciations ou des refactorisations d'architecture. Les exclure du flux automatique (`ignore: semver-major`) garantit qu'elles font l'objet d'un chantier technique dédié et réfléchi.
