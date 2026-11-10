import tga2026 from './2026.json';
import tga2025 from './2025.json';
import tga2024 from './2024.json';
import tga2023 from './2023.json';
import tga2022 from './2022.json';
import tga2021 from './2021.json';
import tga2020 from './2020.json';
import tga2019 from './2019.json';
import tga2018 from './2018.json';
import tga2017 from './2017.json';
import tga2016 from './2016.json';
import tga2015 from './2015.json';
import tga2014 from './2014.json';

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

// Registre de toutes les éditions TGA disponibles (de la création en 2014 à nos jours)
export const AVAILABLE_TGA_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014] as const;
export type TgaYear = (typeof AVAILABLE_TGA_YEARS)[number];

export const TGA_EDITIONS: Record<number, TgaEditionData> = {
  2026: tga2026 as TgaEditionData,
  2025: tga2025 as TgaEditionData,
  2024: tga2024 as TgaEditionData,
  2023: tga2023 as TgaEditionData,
  2022: tga2022 as TgaEditionData,
  2021: tga2021 as TgaEditionData,
  2020: tga2020 as TgaEditionData,
  2019: tga2019 as TgaEditionData,
  2018: tga2018 as TgaEditionData,
  2017: tga2017 as TgaEditionData,
  2016: tga2016 as TgaEditionData,
  2015: tga2015 as TgaEditionData,
  2014: tga2014 as TgaEditionData,
};

export function getTgaEdition(year: number): TgaEditionData {
  return TGA_EDITIONS[year] || { year, categories: [] };
}
