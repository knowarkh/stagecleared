# Fiche Culture Tech #16 : Système d'Internationalisation Bilingue (FR/EN) Type-Safe & Zéro-Dépendance 🌐⚡

Cette fiche détaille la conception, l'implémentation et les compromis techniques retenus pour doter **StageCleared** d'une prise en charge bilingue native (Français / Anglais), respectant les principes d'étanchéité, de souveraineté des données et de légèreté du bundle client.

---

## 🎯 1. Contexte & Problématique Métier

À sa conception, StageCleared a été rédigé intégralement en français. Cependant, pour un outil ludique centré sur la culture jeu vidéo mondiale (notamment les Game Awards, les notes de presse IGDB et le partage viral de rétrospectives annuelles sur Reddit, Discord et X/Twitter), l'anglais est indispensable pour toucher une audience internationale.

Trois impératifs architecturaux stricts devaient être respectés :
1. **Légèreté absolue du bundle (Zéro Bloatware) :** Ne pas alourdir l'application avec des librairies i18n lourdes (> 40 kB) ni multiplier les requêtes réseau dynamiques pour charger des fichiers JSON distants.
2. **Type-Safety Stricte (Garantie de non-régression au build) :** Si une clé de traduction est modifiée, supprimée ou omise dans l'une des langues, TypeScript doit bloquer le build (`npm run build`) immédiatement.
3. **Persistance Souveraine & Réactivité Immédiate :** Le choix de langue (`fr`, `en`, `system`) doit être mémorisé localement dans `AppSettings`, synchroniser dynamiquement l'attribut `<html lang="...">` du DOM, et répercuter instantanément les labels sans rechargement de page (*zero refresh*).

---

## ⚖️ 2. Comparatif des Approches (Trade-Offs)

| Critère | Solution A : i18next / react-i18next | Solution B : Solution Interne Type-Safe (Retenue) | Solution C : Format.js / React-Intl |
| :--- | :--- | :--- | :--- |
| **Poids Bundle** | 🔴 Élevé (~45 kB minifié + plugins) | 🟢 **Ultra-léger (~1.5 kB gzipped)** | 🟡 Moyen (~25 kB) |
| **Dépendances tierces** | 🔴 2 à 4 paquets npm (`i18next`, etc.) | 🟢 **0 dépendance externe** | 🔴 2 paquets npm |
| **Typage strict** | 🟡 Complexe à typer strictement avec TS | 🟢 **100% Type-Safe via `TranslationSchema`** | 🟡 Typage moyen |
| **Performance d'exécution** | 🟡 Parsing de clés dynamiques (`t('a.b.c')`) | 🟢 **Accès direct par propriété JS (`t.nav.home`)** | 🟡 Moteur ICU lourd |
| **Fonctions d'interpolation** | 🟡 Syntaxe template string mustache | 🟢 **Fonctions TypeScript pures typées** | 🟢 Support ICU complet |

### 💡 Pourquoi la Solution B est optimale pour StageCleared ?
Avec React 19 et Vite, une interface TypeScript `TranslationSchema` associée à deux dictionnaires constants (`fr.ts` et `en.ts`) et un hook léger `useTranslation()` offre :
- Une complétion automatique totale dans l'IDE.
- Une absence de risque d'erreur de clé (zéro string arbitraire susceptible d'échouer au runtime).
- Une sécurité DevSecOps totale : zéro dépendance npm supplémentaire à auditer ou maintenir.

---

## 🏛️ 3. Architecture Technique Détaillée

Le module d'internationalisation est structuré sous `src/lib/i18n/` :

```text
src/lib/i18n/
├── types.ts          # Définition du contrat TranslationSchema & types de langue
├── locales/
│   ├── fr.ts         # Dictionnaire français complet
│   └── en.ts         # Dictionnaire anglais complet
└── index.ts          # Hook useTranslation(), formatters & sync DOM
```

### A. Le Contrat de Données (`types.ts`)
Le schéma garantit que chaque section (`common`, `nav`, `status`, `rating`, `home`, `quickComplete`, `library`, `gameDetail`, `radar`, `tga`, `wrapped`, `settings`, `toasts`) possède exactement la même structure dans toutes les langues :

```typescript
export type AppLanguage = 'fr' | 'en' | 'system';
export type ResolvedLanguage = 'fr' | 'en';

export interface TranslationSchema {
  common: { ... };
  nav: { ... };
  status: { ... };
  rating: {
    userScore: string;
    criticScore: string;
    sleeperHitTitle: string;
    ...
  };
  library: {
    totalGames: (count: number) => string;
    ...
  };
  // ...
}
```

### B. Résolution de la Langue & Synchronisation DOM (`index.ts`)
Si l'utilisateur sélectionne `system` (valeur par défaut), l'application analyse `window.navigator.language` :
- Si la langue commence par `fr` (ex. `fr-FR`, `fr-CA`, `fr-BE`), l'application s'affiche en français.
- Pour toutes les autres langues (ex. `en-US`, `es-ES`, `de-DE`, `ja-JP`), l'anglais sert de langue internationale de repli (*fallback*).

De plus, l'attribut `<html lang="...">` est automatiquement synchronisé dans le DOM pour garantir une accessibilité optimale et informer correctement les liseuses d'écran et les moteurs d'indexation.

```typescript
export function useTranslation() {
  const { settings } = useAppSettings();
  const resolvedLanguage = getResolvedLanguage(settings.language);
  const t = getTranslations(resolvedLanguage);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = resolvedLanguage;
    }
  }, [resolvedLanguage]);

  return { t, language: settings.language, resolvedLanguage, formatDate, formatNumber };
}
```

---

## 🎮 4. Points Clés Métier & Bilinguisme

1. **Double Jauge & Divergence Critique :**
   - Les libellés d'appréciation (`Enthousiaste`, `Alignement critique`, `Désillusion`, etc.) ainsi que les descriptions détaillées du $\Delta$ ont été traduits en anglais gamer naturel (*Sleeper Hit*, *Favorable Outlook*, *Critical Letdown*).
2. **Comptes à Rebours du Radar de Sorties :**
   - Le moteur `date-utils.ts` formate dynamiquement les badges : « Sortie aujourd'hui » / « Out today », « Dans 3 jours » / « Releases in 3 days ».
3. **Exports Visuels HD Canvas (Wrapped & TGA) :**
   - La génération d'images via `html-to-image` respecte immédiatement la langue courante de l'utilisateur. Un utilisateur anglophone exporte son bilan 100% en anglais, prêt pour Reddit ou Discord.
4. **Intégration fluide dans les Préférences :**
   - L'onglet *Préférences* de l'écran Paramètres propose un sélecteur à 3 boutons tactiles (🇫🇷 Français / 🇬🇧 English / 🌐 Système) réactif avec retour haptique léger.

---

## 🛡️ 5. Definition of Done & Validation

- [x] Compilation stricte TypeScript : `npm run build` passe avec **0 erreur**.
- [x] Audit de qualité du code : `npm run lint` passe avec **0 warning, 0 erreur**.
- [x] Aucune clé orpheline ou manquante entre `fr.ts` et `en.ts`.
- [x] Aucun paquet npm tiers ajouté au `package.json`.
- [x] Documentation et index centralisés mis à jour.
