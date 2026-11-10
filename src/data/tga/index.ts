import tga2026 from './2026.json';
import tga2025 from './2025.json';
import tga2024 from './2024.json';

export interface NomineeItem {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  winner?: boolean;
}

export interface CategoryItem {
  slug: string;
  name: string;
  description: string;
  nominees: NomineeItem[];
}

export interface TgaEditionData {
  year: number;
  updatedAt?: string;
  categories: CategoryItem[];
}

// Registre des éditions TGA disponibles
export const AVAILABLE_TGA_YEARS = [2026, 2025, 2024] as const;
export type TgaYear = (typeof AVAILABLE_TGA_YEARS)[number];

export const TGA_EDITIONS: Record<number, TgaEditionData> = {
  2026: tga2026 as TgaEditionData,
  2025: tga2025 as TgaEditionData,
  2024: tga2024 as TgaEditionData,
};

export function getTgaEdition(year: number): TgaEditionData {
  return TGA_EDITIONS[year] || { year, categories: [] };
}
