import { cn } from "cn";
import type { GameStatus } from "@/types/game";

export interface StatusDotProps {
  /**
   * Palette sémantique de couleur du voyant.
   * - emerald : Succès, score élevé (75-100), jeu terminé, prêt.
   * - amber : Attention, score moyen (50-74), jeu en cours.
   * - rose : Alerte, score bas (0-49), abandonné.
   * - blue : Information, Wishlist, neutre.
   * - sky : Windows / Desktop, synchronisation.
   * - zinc : Apple / Titane, métadonnée neutre.
   * - brand : Accent principal de l'application.
   * - purple : Trophée Platine, 100% / Mastered.
   */
  variant?: "emerald" | "amber" | "rose" | "blue" | "sky" | "zinc" | "brand" | "purple";
  /**
   * Taille du témoin lumineux.
   * - sm : 6px (pour tags compacts de 10-11px).
   * - md : 8px (standard pour légendes et listes).
   * - lg : 10px (en-têtes et cartes détaillées).
   */
  size?: "sm" | "md" | "lg";
  /**
   * Animation de pulsation (pour état actif ou en direct).
   */
  pulse?: boolean;
  className?: string;
}

const colorStyles: Record<NonNullable<StatusDotProps["variant"]>, { dot: string; ring: string }> = {
  emerald: { dot: "bg-emerald-500", ring: "ring-emerald-500/25" },
  amber: { dot: "bg-amber-500", ring: "ring-amber-500/25" },
  rose: { dot: "bg-rose-500", ring: "ring-rose-500/25" },
  blue: { dot: "bg-blue-500", ring: "ring-blue-500/25" },
  sky: { dot: "bg-sky-500", ring: "ring-sky-500/25" },
  zinc: { dot: "bg-zinc-400 dark:bg-zinc-500", ring: "ring-zinc-400/25" },
  brand: { dot: "bg-brand", ring: "ring-brand/25" },
  purple: { dot: "bg-purple-500", ring: "ring-purple-500/25" },
};

const sizeStyles: Record<NonNullable<StatusDotProps["size"]>, string> = {
  sm: "w-1.5 h-1.5",
  md: "w-2 h-2",
  lg: "w-2.5 h-2.5",
};

/**
 * StatusDot : Indicateur d'état statique non ambigu (Readonly).
 * Utilise un voyant circulaire avec halo ring subtil pour bannir toute fausse affordance de bouton.
 */
export function StatusDot({
  variant = "emerald",
  size = "md",
  pulse = false,
  className,
}: StatusDotProps) {
  const { dot, ring } = colorStyles[variant];

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 rounded-full ring-2 select-none pointer-events-none",
        sizeStyles[size],
        dot,
        ring,
        className
      )}
      aria-hidden="true"
    >
      {pulse && (
        <span
          className={cn(
            "absolute inset-0 rounded-full animate-ping opacity-75",
            dot
          )}
        />
      )}
    </span>
  );
}

/**
 * Correspondance sémantique officielle entre les statuts de jeu et les variantes de StatusDot.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const STATUS_DOT_VARIANTS: Record<GameStatus, NonNullable<StatusDotProps["variant"]>> = {
  playing: "emerald",
  completed: "blue",
  mastered: "purple",
  backlog: "zinc",
  wishlist: "amber",
  dropped: "rose",
};

