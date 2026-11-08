# Fiche Technique 09 : Moteur de Thèmes Bivalent, Switch Joystick & Ergonomie Adaptative 🎨🕹️

## 🎯 1. Contexte & Objectifs

Pour répondre aux attentes des joueurs alternant entre session nocturne (OLED / Dark mode) et consultation diurne (Studio / Light mode), **StageCleared** intègre un moteur de thèmes complet combinant :
1. **Un Switch Thème « Joystick Analogique »** ludique et physique, évoquant le stick d'une manette de jeu avec inclinaison cinématique et micro-grip texturé.
2. **Une palette Primary dynamique** sélectionnable dans les paramètres (Indigo, Émeraude, Bleu, Rose, Ambre, Fuchsia).
3. **Une étanchéité sémantique totale** entre le thème clair (`:root`) et le thème sombre (`.dark`) assurant un contraste rigoureux sans jamais laisser d'éléments graphiques illisibles ou délavés.
4. **Une ergonomie responsive fine** : adaptation du bouton Paramètres (icône roue crantée compacte sur mobile, libellé complet sur desktop).

---

## 🏛️ 2. Architecture & Design Tokens

### A. La dissociation des variables d'ambiance et de marque
Pour découpler la luminosité globale du choix de couleur accentuée de l'utilisateur, l'architecture CSS repose sur une hiérarchie en deux couches dans `src/index.css` :

```css
/* Couche 1 : Teinte Primary personnalisable injectée via data-primary */
:root[data-primary="indigo"] {
  --brand-primary: 99 102 241;
  --brand-gradient: linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%);
  --brand-shadow: rgba(99, 102, 241, 0.4);
}

/* Couche 2 : Ambiance lumineuse (OKLCH pour une uniformité perceptuelle) */
:root {
  --background: oklch(0.985 0.005 260);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --muted: oklch(0.96 0.005 260);
  --border: oklch(0.9 0.005 260);
}

.dark {
  --background: oklch(0.13 0.005 260);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.17 0.008 260);
  --card-foreground: oklch(0.985 0 0);
  --muted: oklch(0.22 0.008 260);
  --border: oklch(1 0 0 / 10%);
}
```

---

## 🕹️ 3. Conception du Composant « JoystickThemeSwitch »

### Défis résolus :
1. **Évitement du squashing flexbox (`shrink-0`) :**
   Dans une barre de navigation dense avec titre, onglets et boutons d'action, un composant personnalisé avec des dimensions explicites peut être compressé à 0px de largeur si `flex-shrink: 1`. L'application rigoureuse de `shrink-0` garantit l'intégrité de la boîte.
2. **Dimensionnement standardisé Tailwind :**
   L'utilisation de classes canoniques Tailwind (`w-14 h-7` soit 56px × 28px) assure que les moteurs JIT génèrent correctement les propriétés CSS, évitant le repli sur un style inline ou un effondrement du composant.
3. **Course du stick analogique :**
   Le stick (`w-6 h-6`, 24px) s'incline à -18° en position sombre gauche (`left-0.5`), et à +18° en position claire droite (`left-[1.875rem]`), créant une sensation mécanique naturelle amplifiée par le retour haptique léger (`haptics.selection()`).

---

## ⚖️ 4. Analyse des Compromis Techniques (*Trade-Offs*)

| Option envisagée | Avantages | Inconvénients | Verdict retenu |
| :--- | :--- | :--- | :--- |
| **Option A : Classes Tailwind sombres codées en dur (`dark:bg-neutral-900`)** | Rapide à poser localement. | Très forte dispersion de code, risque d'oubli massif en mode clair, maintenance cauchemardesque. | ❌ Rejeté |
| **Option B : Inversion globale par filtre CSS (`filter: invert(1)`)** | 2 lignes de CSS. | Détruit les jaquettes de jeux vidéo, les dégradés et les badges de statut. | ❌ Inacceptable |
| **Option C : Design Tokens Sémantiques Shadcn/Tailwind (`bg-card`, `text-card-foreground`, `border-border`)** | 100% cohérent, support natif du mode sombre, adaptation automatique à toutes les teintes. | Nécessite un balayage méthodique de tous les composants de l'application. | ✅ **Solution retenue** |

---

## 💡 5. Pièges Évités & Leçons Apprises

- **Le piège du texte blanc sur fond blanc :**
  Un logo textuel avec `text-white` direct disparaît instantanément au passage en thème clair si le conteneur passe en fond blanc. L'usage de `text-foreground` s'impose.
- **Les badges de statut et alertes :**
  Les fonds sombres denses (`bg-emerald-950`) deviennent des blocs illisibles en thème clair. La formule universelle `bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30` offre un contraste optimal quel que soit le mode actif.
- **L'ergonomie smartphone :**
  Sur smartphone à écran étroit (360-400px), un bouton avec libellé textuel fait déborder l'en-tête. Le masquage responsive du libellé (`<span className="hidden sm:inline">Paramètres</span>`) couplé à une icône roue crantée standardisée (`Settings`) préserve l'équilibre visuel sans compromettre l'accessibilité.
