# 09 — Design System, Affordance Visuelle & Composants d’Interface

Ce document définit les standards d’affordance, la taxonomie des composants et les règles de style de **StageCleared**. Son objectif est de garantir une cohérence ergonomique stricte et d'éliminer toute fausse affordance (illusion de cliquabilité sur des données passives).

---

## 🏛️ 1. Le Principe d'Affordance dans StageCleared

L’**affordance** désigne la capacité d’un élément graphique à suggérer intuitivement son utilisation par sa seule forme visuelle (Don Norman).

Sur une application PWA mobile tactile, la confusion entre une information statique (lecture seule) et une zone d'appui (bouton/filtre) génère de la frustration immédiate. Une discipline de design system rigoureuse est donc imposée sur l'ensemble du projet :

```mermaid
flowchart TD
    Element["Composant Visuel"] --> Intent{"L'élément déclenche-t-il une action ?"}
    Intent -->|OUI : Action ou Navigation| Clickable["Composant Interactif"]
    Intent -->|NON : Information ou Statut| Readonly["Composant Statique (Readonly)"]

    Clickable --> Btn["Bouton d'Action (Button)"]
    Clickable --> Tab["Onglet / Filtre Actif (Chip/Tab)"]

    Readonly --> Dot["Témoin Lumineux (StatusDot)"]
    Readonly --> BadgeRO["Badge Discret (Badge variant='readonly')"]
    Readonly --> Legend["Légende / Barème Échelonné"]
```

---

## 📐 2. Taxonomie & Matrice des 4 Familles de Composants

| Famille | Rôle & Usage | Forme & Rayon | Taille & Touch Target | Indicateur / Curseur |
| :--- | :--- | :--- | :--- | :--- |
| **1. Bouton d'Action** (`Button`) | Déclenche une mutation, un export ou une modalité. | `rounded-xl` ou `rounded-2xl`, fond plein ou bordure contrastée. | $\ge 36\text{px}$ à $44\text{px}$ sur mobile (`px-3 py-2`). | Icône d'action (`ArrowRight`, etc.), `cursor-pointer`, `active:scale-95`. |
| **2. Onglet / Filtre** (`Tabs`, `Chips`) | Filtre ou commute une vue. Doit afficher un état actif. | `rounded-xl`, fond d'accentuation dynamique. | $\approx 32\text{px}$ à $36\text{px}$ de haut. | `cursor-pointer`, coche/fond contrasté, transition fluide. |
| **3. Badge Readonly** (`Badge variant="readonly"`) | Affiche une métadonnée passive (Genre, Plateforme, DLC). | `rounded-md` très discret, fond estompé (`bg-muted/40`). | Ultra-compact ($\approx 20\text{px}$ de haut, `px-1.5 py-0.5`, `text-[10px]`). | `cursor-default select-none pointer-events-none`, zéro effet au survol. |
| **4. Légende / Barème** (`StatusDot`) | Décrit une échelle de valeur (Note 0-100, $\Delta$, sévérité). | Liste aérée ou jauge continue. Zéro capsule façon bouton. | Texte de lecture standard (`text-xs`). | **Status Dot** circulaire (`w-2 h-2 rounded-full ring-2`), zéro frontière de bouton. |

---

## 💡 3. Règles d'Or pour Bannir les Fausses Affordances

1. **Règle du Status Dot (Témoin Lumineux) :**
   - Ne jamais encapsuler une légende descriptive (ex. paliers de notes 0–49, 50–74, 75–100) dans un conteneur arrondi à bordure qui imite un filtre cliquable.
   - Utiliser systématiquement le composant dédié [`StatusDot`](../../src/components/ui/status-dot.tsx) avec sa palette sémantique (`emerald`, `amber`, `rose`, `sky`, `zinc`, `brand`).
2. **Règle du Touch Target minimal :**
   - Tout élément cliquable sur mobile doit présenter une zone d'appui confortable ($\ge 36\text{px}$ de haut minimum).
   - Les badges en lecture seule doivent rester délibérément petits ($\le 22\text{px}$) pour signaler au cerveau qu'ils ne constituent pas une cible de tap.
3. **Règle de Neutralité Événementielle :**
   - Les badges statiques doivent comporter les classes `cursor-default select-none pointer-events-none`.
   - Aucun pseudo-état `:hover` ne doit modifier la luminosité ou l'élévation d'un badge readonly.
4. **Distinction d'Écosystème (PWA) :**
   - Lorsqu'une liste multi-plateforme est présentée (ex. installation PWA dans [`HelpDialog`](../../src/components/layout/help-dialog.tsx)), chaque OS bénéficie d'une carte dédiée avec pastille colorée et icône distinctive propre :
     - **Android :** Vert émeraude (`#10b981`) + `<Smartphone />`
     - **iOS / Apple :** Titane argenté (`#71717a`) + `<Apple />`
     - **Windows & PC :** Bleu ciel (`#0284c7`) + `<Monitor />`

---

## 🛠️ 4. Exemples d'Implémentation & Bonnes Pratiques

### A. Légende descriptive avec `StatusDot` (Exemple Modale d'Aide)
```tsx
import { StatusDot } from '@/components/ui/status-dot';

<div className="space-y-2 text-xs">
  <div className="flex items-center gap-2.5">
    <StatusDot variant="emerald" size="md" />
    <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">75–100</span>
    <span className="text-muted-foreground">• Acclamé / Prétendant GOTY</span>
  </div>
  <div className="flex items-center gap-2.5">
    <StatusDot variant="amber" size="md" />
    <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">50–74</span>
    <span className="text-muted-foreground">• Mitigé / Joueurs avertis</span>
  </div>
  <div className="flex items-center gap-2.5">
    <StatusDot variant="rose" size="md" />
    <span className="font-bold text-rose-600 dark:text-rose-400 shrink-0 tabular-nums">0–49</span>
    <span className="text-muted-foreground">• Déception critique</span>
  </div>
</div>
```

### B. Badge Readonly pour Métadonnée
```tsx
import { Badge } from '@/components/ui/badge';

// Métadonnée non cliquable (DLC, Genre, Version)
<Badge variant="readonly" className="text-[10px] px-1.5 py-0">
  Extension DLC
</Badge>
```

### C. Statuts Ludiques & Correspondance `STATUS_DOT_VARIANTS`
```tsx
import { StatusDot, STATUS_DOT_VARIANTS } from '@/components/ui/status-dot';

// Mapping officiel statuts -> StatusDot :
// playing: emerald (pulsation active optionnelle), completed: blue, mastered: brand, backlog: zinc, wishlist: amber, dropped: rose
<span className="flex items-center gap-1.5 text-[10px] font-semibold">
  <StatusDot variant={STATUS_DOT_VARIANTS[game.status]} size="sm" pulse={game.status === 'playing'} />
  <span>{statusLabels[game.status].label}</span>
</span>
```

---

## ⚡ 5. Standard d’Affordance des Boutons & Onglets (Hover, Touch & Micro-interactions)

Pour garantir une expérience tactile réactive sur mobile tout en offrant une affordance immédiate sur desktop (souris/trackpad), les éléments interactifs respectent les conventions suivantes :

### A. États Inactifs & Révélation Visuelle au Survol (`:hover`)
- **Le piège du faux neutre :** Utiliser `hover:bg-card/70` ou `hover:bg-muted` sur un conteneur déjà grisé (`bg-muted/60 dark:bg-neutral-900`) produit un contraste $\Delta L \approx 0$. L'utilisateur a l'impression que le bouton est inerte.
- **La solution de marque :** Tout onglet ou bouton inactif réagit au survol par une teinte d'accentuation translucide et une bordure délicate :
  - **Onglets Généraux :** `text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20`
  - **Onglets & Badges TGA :** `text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 dark:hover:bg-amber-500/15 border border-transparent hover:border-amber-500/20`
  - **Boutons Utilitaires (Aide, Réglages) :** `border-border bg-card hover:border-brand/40 hover:bg-brand/10 hover:text-brand text-foreground`

### B. Micro-interactions & Retours Haptiques / Tactiles
- **Dépression tactile instantanée :** Ajout systématique de `active:scale-95` (ou `active:scale-[0.985]`) pour donner un retour physique au clic et au toucher smartphone.
- **Micro-animation d'icône (`group`) :** Encapsulation du bouton dans `group` avec transition sur l'icône :
  - Zoom subtil : `transition-transform duration-200 group-hover:scale-110`
  - Roue crantée Paramètres : `transition-transform duration-300 group-hover:rotate-45`
  - Loupe de recherche : `transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-12`

### C. Cohérence Sombre (OLED) & Clair (Studio Clean)
Toutes les règles d'accentuation utilisent des opacités relatives (`bg-brand/10`, `border-brand/20`, etc.), garantissant une lisibilité optimale sur fond blanc pur (mode clair) comme sur noir absolu (mode OLED).

### D. Découplage Strict : Navigation par Onglets vs Panneaux de Filtres
- **Séparation spatiale & hiérarchique :** Ne jamais enfermer la navigation majeure par onglets d'une page (ex. statuts de la ludothèque, univers du Radar, sous-vues TGA) à l'intérieur du panneau de filtres ou de la card de titre avec un simple séparateur `border-t`. La navigation par onglets doit constituer un rail autonome, clairement détaché.
- **Touch Target & Ergonomie Smartphone ($\ge 40\text{px}$ à $46\text{px}$) :**
  - Sur mobile, les onglets bénéficient d'une hauteur généreuse (`min-h-[42px]` à `min-h-[46px]`, `h-10` à `h-11`), d'angles arrondis prononcés (`rounded-2xl`), et d'icônes à échelle confortable (`w-4 h-4`).
  - L'onglet actif se détache avec autorité (`bg-brand text-white shadow-md shadow-brand/25 ring-1 ring-brand/40` ou `bg-amber-500` pour TGA), tandis que la card inférieure regroupe exclusivement les outils de tri et de filtrage contextuels.

---

## 🛡️ 6. Invariants DevSecOps & Accessibilité
- **Accessibilité visuelle (`aria-hidden`) :** Les témoins `StatusDot` et puces purement décoratives doivent systématiquement porter `aria-hidden="true"`.
- **Typage strict & Composants réutilisables :** Toute création de badge ou témoin d'état doit s'appuyer sur les composants unitaires `src/components/ui/` typés sous TypeScript strict sans contournement ad hoc.

