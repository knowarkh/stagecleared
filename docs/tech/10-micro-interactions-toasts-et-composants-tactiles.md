# Fiche Culture Tech 10 : Micro-Interactions, Toasts Gaming & Ergonomie des Contrôles 🕹️🔔

Cette fiche détaille les principes d'ergonomie et de conception logicielle mis en œuvre pour moderniser les contrôles interactifs de **StageCleared** : le switch accessible contrasté, le système de notification Toast événementiel et le flux d'ajout de jeux réactif.

---

## 🎯 1. Contexte & Problématique UX

Dans une application PWA conçue pour une utilisation mobile à une main :
1. **Lisibilité des états inactifs :** Un interrupteur (Switch) à l'état `false` ne doit jamais disparaître ou sembler flotter (effet de « boule blanche isolée »). La piste (*track*) doit posséder une bordure et un fond creusé (*inset shadow*) clairement perceptibles sur thème sombre comme clair.
2. **Clôture de boucle d'action (*Feedback loop*) :** Lors de l'ajout d'un jeu depuis la recherche mondiale, l'utilisateur a besoin d'une confirmation sans ambiguïté :
   - Un changement d'état immédiat sous son doigt (bouton « Ajouté ! »).
   - Une fermeture naturelle de la fenêtre sans friction.
   - Un toast non-intrusif mais informatif affichant la jaquette, le statut par défaut et un accès direct à la fiche de notation.

---

## 🏛️ 2. Architecture & Choix Techniques

### A. Le Composant Switch Accessible (`src/components/ui/switch.tsx`)
Conçu selon les standards WAI-ARIA (`role="switch"`, `aria-checked`), il garantit :
- **Piste contrastée :** Délimitée par `border-neutral-400/80 dark:border-neutral-700` et un fond `bg-neutral-200 dark:bg-neutral-800/90` à l'état inactif.
- **État actif dynamique :** Illumination instantanée aux couleurs du thème (`bg-brand`, `shadow-brand/25`).
- **Accessibilité clavier :** Prise en charge native de la touche Espace et Entrée, avec anneau de focus contrasté.
- **Micro-vibrations haptiques :** Déclenchement automatique de `haptics.selection()` à chaque bascule.

### B. Le Système de Toasts Gaming Découplé (`src/lib/toast.ts` & `src/components/ui/toast.tsx`)
Plutôt que d'introduire une lourde dépendance externe :
- Un **store d'événements observateur (*Subscriber Pattern*)** ultra-léger et typé strictement en TypeScript.
- **Téléportation via `createPortal` au niveau de `document.body` :** Isolation totale du contexte d'empilement CSS (*Stacking Context*) avec un `z-[9999]`, garantissant qu'aucun backdrop modal `@base-ui/react` ne puisse masquer le toast.
- **Positionnement ergonomique hybride :** En bas à droite sur grand écran (`sm:bottom-6 sm:right-6 sm:w-[25rem]`), et en bas juste au-dessus du dock mobile (`bottom-[calc(4.8rem+env(safe-area-inset-bottom))] inset-x-3`) pour une accessibilité immédiate au pouce dans la *Thumb Zone* sans jamais masquer la barre de navigation. Empilement vertical inversé (`flex-col-reverse`) pour que la notification la plus récente arrive naturellement au premier plan.
- Prise en charge des vignettes de jaquette IGDB et boutons d'action contextuels (*« Voir la fiche »*).
- Auto-destruction minutée avec nettoyage des timers mémoire.

### C. Le Parcours d'Ajout de Jeu Express
```
[ Clic sur "Ajouter" ]
         │
         ▼
[ Mutation Dexie.js (addGame) + Vibration Haptique ]
         │
         ├──► [ Émission Toast Gaming immédiat (jaquette + "Voir la fiche") ]
         ▼
[ Bouton vert "Ajouté !" (400 ms) ]
         │
         ▼
[ Fermeture fluide Dialog ]
```

---

## ⚖️ 3. Compromis de Conception (*Trade-offs*)

| Décision | Alternative rejetée | Justification du choix |
| :--- | :--- | :--- |
| **Toast maison événementiel (0 dépendance)** | Librairie externe tierce (ex. Sonner) | Zéro kilo-octet de bundle superflu, intégration parfaite avec le design system Tailwind/CSS variables et le cache hors-ligne du Service Worker PWA. |
| **Fermeture automatique (350 ms) + Toast** | Modal laissée ouverte sans toast | Réduit la charge cognitive de l'utilisateur qui n'a plus à chercher la croix de fermeture pour retourner à sa collection. |
| **Contrôles segmentés tactiles** | Balises HTML `<select>` natives | Les menus déroulants natifs masquent l'écran sur mobile et ne supportent pas la personnalisation visuelle fine de la charte gaming. |

---

## 🛡️ 4. Invariants Respectés
- **100% Local-First :** Aucune télémétrie distante pour les toasts ou interactions.
- **TypeScript Strict :** Zéro `any` dans le dispatcher d'événements ou les props de composants.
- **Ergonomie Mobile-First :** Respect scrupuleux des zones de sécurité `safe-area-inset-bottom` pour éviter tout chevauchement avec la barre système iOS/Android.
