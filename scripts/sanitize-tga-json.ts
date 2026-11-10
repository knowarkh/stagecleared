/**
 * StageCleared 🎮 - Script de Redressement et Assainissement des Archives TGA
 *
 * Ce script vérifie et redresse l'intégralité des fichiers src/data/tga/{year}.json :
 * 1. Élimination des anachronismes temporels réels (jeux d'éditions futures injectés par erreur).
 * 2. Recalage temporel des jeux légitimement nommés mais dont IGDB a retourné la date d'un portage ultérieur (PC, 1.0).
 * 3. Unicité stricte du lauréat (un seul winner: true par catégorie).
 * 4. Élimination des jaquettes orphelines sur les catégories non-jeu (eSport, adaptations, créateurs).
 * 5. Dédoublonnage des nominations.
 *
 * Usage :
 *   node scripts/sanitize-tga-json.ts [--dry-run]
 */

import fs from 'fs';
import path from 'path';

interface NomineeItem {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  winner?: boolean;
}

interface CategoryItem {
  slug: string;
  name: string;
  description: string;
  nominees: NomineeItem[];
}

interface TgaEditionFile {
  year: number;
  updatedAt?: string;
  categories: CategoryItem[];
}

const CURRENT_YEAR = new Date().getFullYear();

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function isNonGameSlug(slug: string): boolean {
  const s = slug.toLowerCase();
  return (
    s.includes('adaptation') ||
    s.includes('esports-athlete') ||
    s.includes('esports-player') ||
    s.includes('esports-team') ||
    s.includes('esports-coach') ||
    s.includes('esports-event') ||
    s.includes('creator') ||
    s.includes('trending-gamer')
  );
}

function diceCoefficient(s1: string, s2: string): number {
  const str1 = s1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const str2 = s2.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (str1 === str2) return 1;
  if (str1.length < 2 || str2.length < 2) return 0;

  const getBigrams = (str: string) => {
    const bigrams = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const b = str.substring(i, i + 2);
      bigrams.set(b, (bigrams.get(b) || 0) + 1);
    }
    return bigrams;
  };

  const b1 = getBigrams(str1);
  const b2 = getBigrams(str2);
  let intersection = 0;

  for (const [key, count] of b1.entries()) {
    if (b2.has(key)) {
      intersection += Math.min(count, b2.get(key)!);
    }
  }

  return (2 * intersection) / (str1.length - 1 + str2.length - 1);
}

// Liste noire des anachronismes avérés et faux-positifs incompatibles avec les années passées
const KNOWN_ANACHRONISMS = [
  'Expedition 33',
  'Jennifer English',
  'Charlie Cox',
  "Let's Go, Eevee",
  'Wing Chun: Pak Sung Bo',
  'Coin Counter',
  'Blade and Wings',
  'Pro Deer Hunting 2',
  'Spawn Kings',
  'FNATIC TGM25',
];

async function sanitizeAllEditions(isDryRun = false) {
  const projectRoot = process.cwd();
  const tgaDir = path.join(projectRoot, 'src', 'data', 'tga');

  if (!fs.existsSync(tgaDir)) {
    console.error(`❌ Dossier introuvable : ${tgaDir}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(tgaDir)
    .filter((f) => f.endsWith('.json') && /^\d{4}\.json$/.test(f))
    .sort();

  console.log(`\n======================================================`);
  console.log(`🧹 STAGECLEARED - REDRESSEMENT ET ASSAINISSEMENT TGA`);
  console.log(`📅 Année courante dynamique : ${CURRENT_YEAR} ${isDryRun ? '(Mode Dry-Run)' : ''}`);
  console.log(`📁 ${files.length} fichiers d'éditions trouvés (${files[0]} à ${files[files.length - 1]})`);
  console.log(`======================================================\n`);

  let totalCorrections = 0;
  let totalAnachronismsRemoved = 0;
  let totalDuplicateWinnersFixed = 0;
  let totalNonGameCoversCleared = 0;

  for (const file of files) {
    const year = parseInt(file.replace('.json', ''), 10);
    const filePath = path.join(tgaDir, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const editionData = JSON.parse(content) as TgaEditionFile;

    let fileModified = false;
    const isArchive = year < CURRENT_YEAR;

    for (const cat of editionData.categories || []) {
      const isMostAnticipated = cat.slug === 'most-anticipated-game';
      const isNonGame = isNonGameSlug(cat.slug);

      // 1. Détection et nettoyage des anachronismes temporels
      const sanitizedNominees: NomineeItem[] = [];

      for (const nominee of cat.nominees || []) {
        // Pour les catégories non-jeu (Adaptations, eSport...) : aucune jaquette IGDB autorisée
        if (isNonGame && nominee.coverUrl && nominee.coverUrl.length > 0) {
          nominee.coverUrl = '';
          if (nominee.igdbId < 800000) {
            nominee.igdbId = 800000 + Math.abs(hashString(`${cat.slug}_${nominee.title}`) % 100000);
          }
          nominee.releaseYear = year;
          totalNonGameCoversCleared++;
          fileModified = true;
        }

        // Si l'édition est passée (< CURRENT_YEAR) et ce n'est pas "Jeu le plus attendu"
        if (isArchive && !isMostAnticipated && nominee.releaseYear && nominee.releaseYear > year) {
          const isBlacklisted = KNOWN_ANACHRONISMS.some((k) => nominee.title.includes(k));

          // Si c'est un faux positif avéré
          if (isBlacklisted || (nominee.releaseYear - year >= 3 && !nominee.title.includes('Valheim'))) {
            console.log(
              `  [${year}] 🗑️ Suppression anachronisme dans "${cat.slug}" : ${nominee.title} (Année ${nominee.releaseYear} > Édition ${year})`
            );
            totalAnachronismsRemoved++;
            fileModified = true;
            continue; // Exclure le nominé
          } else {
            // Si c'est un vrai nominé de l'époque dont IGDB a donné la date d'une version ultérieure (1.0 ou portage PC)
            // ex: Triangle Strategy (2022), MultiVersus (2022), Grounded (2020), Warzone (2020), Valheim (2021)
            console.log(
              `  [${year}] ⏱️ Recalage temporel dans "${cat.slug}" : ${nominee.title} (${nominee.releaseYear} -> ${year})`
            );
            nominee.releaseYear = year;
            totalCorrections++;
            fileModified = true;
          }
        }

        // 2. Dédoublonnage interne dans la même catégorie
        const isDuplicate = sanitizedNominees.some(
          (n) => diceCoefficient(n.title, nominee.title) > 0.9
        );
        if (isDuplicate) {
          console.log(`  [${year}] 👯 Suppression doublon dans "${cat.slug}" : ${nominee.title}`);
          totalCorrections++;
          fileModified = true;
          continue;
        }

        sanitizedNominees.push(nominee);
      }

      // 3. Unicité stricte du lauréat (un seul winner: true par catégorie)
      let winnerFound = false;
      for (const nom of sanitizedNominees) {
        if (nom.winner) {
          if (winnerFound) {
            console.log(
              `  [${year}] 🏆 Suppression lauréat excédentaire dans "${cat.slug}" : ${nom.title}`
            );
            delete nom.winner;
            totalDuplicateWinnersFixed++;
            fileModified = true;
          } else {
            winnerFound = true;
          }
        }
      }

      cat.nominees = sanitizedNominees;
    }

    if (fileModified) {
      editionData.updatedAt = new Date().toISOString();
      if (!isDryRun) {
        fs.writeFileSync(filePath, JSON.stringify(editionData, null, 2), 'utf-8');
      }
      console.log(`✅ [${year}] Fichier ${file} assaini avec succès.\n`);
    }
  }

  console.log(`\n======================================================`);
  console.log(`📊 BILAN DU REDRESSEMENT TGA :`);
  console.log(`   - Anachronismes majeurs éliminés : ${totalAnachronismsRemoved}`);
  console.log(`   - Lauréats multiples corrigés : ${totalDuplicateWinnersFixed}`);
  console.log(`   - Jaquettes non-jeu assainies : ${totalNonGameCoversCleared}`);
  console.log(`   - Recalages temporels et dédoublonnages : ${totalCorrections}`);
  console.log(`======================================================\n`);
}

const isDryRun = process.argv.includes('--dry-run');
sanitizeAllEditions(isDryRun).catch((err) => {
  console.error('❌ Erreur lors du redressement :', err);
  process.exit(1);
});
