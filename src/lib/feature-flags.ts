/**
 * Feature flags de déploiement StageCleared.
 * Permet de séparer proprement les fonctionnalités actives en Bêta privée
 * de celles qui nécessitent le passage du dépôt GitHub en public (v1.0.0).
 */
export const FEATURE_FLAGS = {
  /**
   * Active les liens vers le dépôt public (GitHub Issues).
   * Activé pour l'ouverture publique du dépôt.
   */
  publicRepoLinks: true,

  /**
   * Active le formulaire de contact privé sans serveur (Web3Forms) dans À propos.
   * Fonctionne même avec un dépôt privé (idéal pour les retours bêta).
   */
  privateContactForm: true,

  /**
   * Affiche la carte de soutien Ko-fi dans À propos / Contact.
   * Masquée par défaut jusqu'à l'ouverture officielle de la page Ko-fi.
   */
  kofiEnabled: false,
} as const;

