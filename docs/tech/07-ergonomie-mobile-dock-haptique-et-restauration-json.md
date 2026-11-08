# Fiche Culture Tech 07 : Ergonomie Mobile-First, Dock Flottant, Retours Haptiques & Restauration JSON 📱⚡

## 🎯 Contexte et Enjeu Métier
Pour une PWA orientée « Gaming », la qualité ressentie de l'interface utilisateur (*perceived quality*) et la fluidité de navigation sur smartphone sont décisives. Une navigation purement "desktop" transposée sur smartphone (onglets hauts qui scrollent ou débordent) oblige l'utilisateur à étirer son pouce vers le haut de l'écran (zone d'inconfort tactile).

De plus, l'engagement **Local-First** exige de rendre la souveraineté des données tangible : l'utilisateur doit pouvoir non seulement exporter sa sauvegarde JSON en un clic, mais aussi la restaurer (avec fusion intelligente ou écrasement à blanc) sans jamais dépendre d'un serveur distant.

---

## 🏛️ Les 4 Piliers d'Architecture Mis en Œuvre

### 1. Navigation Duale : Header Épuré + Bottom Dock Mobile
- **Sur Mobile (`< 768px`) :** Navigation via un **Dock Flottant** inférieur ancré au-dessus de la safe-area système (`env(safe-area-inset-bottom)`), avec 4 cibles tactiles de grande dimension (min 48px), pastille active animée et badge dynamique du nombre de jeux.
- **Sur Desktop (`>= 768px`) :** Onglets intégrés dans la barre supérieure, bouton de recherche avec indication du raccourci clavier `⌘K` / `Ctrl+K`.
- **Évitement du chevauchement :** Conteneur principal `<main>` doté d'une marge basse adaptative (`pb-28 md:pb-12`) afin qu'aucune carte ou bouton d'action ne soit masqué par le Dock mobile.

### 2. Système Haptique Centralisé (`src/lib/haptics.ts`)
Pour recréer les sensations physiques d'une manette de jeu ou d'une console portable (Steam Deck / Nintendo Switch), l'API standard `navigator.vibrate` a été encapsulée dans une bibliothèque de signatures haptiques typées :
- `haptics.selection()` : Vibration ultra-courte (8ms) lors d'un clic d'onglet ou de filtre de statut.
- `haptics.slider()` : Micro-vibration (10ms) lors du réglage de la note centésimale.
- `haptics.toggle()` : Vibration de 12ms lors de la sélection d'un candidat GOTY ou du mode cérémonie.
- `haptics.vote()` : Double pulsation rythmée `[15ms, pause 40ms, 20ms]` lors de la validation d'un vote The Game Awards.
- `haptics.success()` : Séquence `[10ms, pause 50ms, 15ms]` lors d'un ajout à la Wishlist, d'un export ou d'une sauvegarde restaurée.
- `haptics.warning()` : Pulsation d'alerte `[25ms, pause 40ms, 25ms]` lors de la suppression d'un titre.

```ts
// src/lib/haptics.ts
function trigger(pattern: number | number[]): void {
  if (typeof window !== 'undefined' && 'navigator' in window && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Dégradation gracieuse si refusé par le navigateur
    }
  }
}
```

### 3. Modal de Gestion des Données & Restauration JSON (`DataManagementDialog`)
Remplacement du simple bouton d'export par un centre de contrôle Local-First complet :
1. **Statut de stockage :** Affichage en temps réel du volume de jeux et de pronostics conservés dans IndexedDB v2.
2. **Exportation standard :** Téléchargement de `stagecleared-backup-YYYY-MM-DD.json`.
3. **Restauration avec sélecteur de fichier :**
   - Mode **Fusionner** (*Upsert* : met à jour les jeux existants par `igdbId` sans écraser le reste de la ludothèque).
   - Mode **Écraser** (Transaction ACID nettoyant `db.games` et `db.predictions` avant réinjection).
   - Prévisualisation immédiate du contenu détecté (*« X jeux et Y votes détectés »*).

### 4. Raccourci Clavier Global `⌘K` / `Ctrl+K`
Écouteur d'événement clavier attaché sur la fenêtre pour ouvrir instantanément la modale de recherche IGDB, très apprécié des utilisateurs sur écran large.

---

## ⚖️ Compromis Techniques (*Trade-Offs*)

| Option Envisagée | Avantages | Inconvénients | Choix Retenu & Justification |
| :--- | :--- | :--- | :--- |
| **A. Onglets hauts horizontaux uniquement (statu quo)** | Code minimal, zéro composant layout supplémentaire | Mauvaise ergonomie sur mobile, barre surchargée avec les boutons d'action | ❌ Rejeté car pénalise l'usage à une main sur smartphone |
| **B. Menu Hamburger latéral (Drawer)** | Masque la complexité | Nécessite 2 clics pour changer de vue (perte de friction cognitive) | ❌ Rejeté car les 4 vues (Ludothèque, Radar, TGA, Wrapped) méritent un accès direct |
| **C. Dock Flottant bas + Header épuré + Raccourci `⌘K`** | Ergonomie mobile optimale au pouce, clarté visuelle, accès instantané | Nécessite de gérer `env(safe-area-inset-bottom)` et padding bas du main | ✅ **Retenu** : Conforme aux standards des meilleures applications mobiles et consoles de jeu |

---

## 🛡️ Checklist de Vérification DevSecOps & Qualité
- [x] Compilation stricte TypeScript : `tsc -b` sans aucune erreur.
- [x] Linter ESLint : 0 erreur et 0 warning.
- [x] Zéro fuite de secret dans le bundle client (`TWITCH_CLIENT_*` réservés au backend serverless).
- [x] Isolation safe-area iOS / Android (`viewport-fit=cover`, padding bas adaptatif).

