/**
 * Système de retours haptiques - StageCleared 🎮
 *
 * Déclenche des vibrations physiques sur smartphone (Android / iOS)
 * pour confirmer les interactions clés (navigation, notation, vote TGA, sauvegarde).
 * Dégrade silencieusement si l'API navigator.vibrate n'est pas disponible.
 */

function trigger(pattern: number | number[]): void {
  if (
    typeof window !== 'undefined' &&
    'navigator' in window &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignoré si le navigateur bloque les vibrations non initiées directement par l'utilisateur
    }
  }
}

export const haptics = {
  /**
   * Clic tactile léger : changement d'onglet ou de filtre de statut (8ms)
   */
  selection: () => trigger(8),

  /**
   * Déplacement du curseur / slider de notation centésimale (10ms)
   */
  slider: () => trigger(10),

  /**
   * Bascule d'un état booléen (Switch, présélection GOTY) (12ms)
   */
  toggle: () => trigger(12),

  /**
   * Validation d'un vote The Game Awards : double pulsation rythmée [15ms, pause 40ms, 20ms]
   */
  vote: () => trigger([15, 40, 20]),

  /**
   * Succès d'opération (Ajout de jeu, export réussi, sauvegarde importée) : [10ms, pause 50ms, 15ms]
   */
  success: () => trigger([10, 50, 15]),

  /**
   * Avertissement ou suppression d'un élément : [25ms, pause 40ms, 25ms]
   */
  warning: () => trigger([25, 40, 25]),
};

