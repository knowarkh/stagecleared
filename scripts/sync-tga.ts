/**
 * StageCleared 🎮 - Pipeline d'Ingestion Automatisé The Game Awards (TGA)
 *
 * Ce script extrait les catégories et jeux nommés depuis l'API publique MediaWiki (Wikipédia)
 * pour n'importe quelle édition (2024, 2025, 2026...), réconcilie chaque jeu avec l'API IGDB
 * pour récupérer son identifiant unique, sa vraie jaquette HD Retina (t_cover_big)
 * et son année de sortie officielle.
 *
 * Usage :
 *   node scripts/sync-tga.ts [--year=2025] [--dry-run] [--force-igdb]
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

export interface TgaNomineesFile {
  year: number;
  updatedAt?: string;
  categories: CategoryItem[];
}

// Descriptions standard des catégories officielles TGA
const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'game-of-the-year':
    'Récompense le jeu offrant la meilleure expérience absolue dans tous les domaines créatifs et techniques.',
  'best-game-direction':
    "Récompense la vision créative exceptionnelle et l'innovation dans la conception et la réalisation du jeu.",
  'best-narrative':
    "Distingue une écriture scénaristique et un développement narratif exceptionnels dans un jeu vidéo.",
  'best-art-direction':
    "Salue les accomplissements artistiques exceptionnels en matière de design, d'animation et de direction visuelle.",
  'best-score-and-music':
    "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  'best-audio-design':
    "Récompense l'excellence de la conception sonore, des effets audio ambiants et du mixage immersif.",
  'best-performance':
    "Distingue la meilleure interprétation d'un comédien ou doubleur en motion capture et voix.",
  'innovation-in-accessibility':
    "Honore le jeu ou la technologie faisant progresser l'accessibilité logicielle et matérielle pour tous.",
  'games-for-impact':
    'Récompense un jeu stimulant la réflexion doté d’un message social ou écologique marquant.',
  'best-ongoing-game':
    'Récompense le développement continu remarquable et le renouvellement de contenu au fil des saisons.',
  'best-community-support':
    "Salue la transparence, l'écoute et l'animation exemplaire de la communauté par les développeurs.",
  'best-independent-game':
    'Distingue la réalisation créative et technique exceptionnelle d’un studio indépendant.',
  'best-debut-indie-game':
    'Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.',
  'best-mobile-game':
    'Célèbre le meilleur jeu conçu prioritairement pour smartphones et tablettes.',
  'best-vr-ar-game':
    'Récompense la meilleure expérience en réalité virtuelle ou réalité augmentée.',
  'best-action-game':
    "Célèbre le meilleur jeu d'action centré principalement sur le combat et l'intensité du gameplay.",
  'best-action-adventure-game':
    "Récompense la combinaison parfaite entre mécaniques d'action, énigmes et exploration d'un monde.",
  'best-role-playing-game':
    "Distingue l'excellence dans la progression du personnage, les quêtes et la richesse de l'univers de jeu de rôle.",
  'best-fighting-game':
    "Salue le meilleur jeu de combat en un-contre-un compétitif et technique.",
  'best-family-game':
    'Distingue le meilleur jeu accessible, convivial et rassembleur pour tous les âges et en famille.',
  'best-sim-strategy-game':
    'Célèbre le meilleur jeu de réflexion, de gestion économique ou de stratégie tactique.',
  'best-sports-racing-game':
    'Distingue le meilleur jeu de simulation sportive traditionnelle ou de course automobile.',
  'best-multiplayer-game':
    'Salue l’excellence du gameplay multijoueur coopératif ou compétitif en ligne.',
  'most-anticipated-game':
    'Récompense le jeu en cours de développement suscitant la plus forte attente auprès du public.',
  'best-adaptation':
    "Honore la meilleure adaptation d'une franchise de jeu vidéo en film, série ou média dérivé.",
  'players-voice':
    'Récompense 100% élue par les votes directs des joueurs à travers le monde.',
};

/**
 * Charge les variables du fichier .env ou .env.local si non définies dans process.env
 */
function loadEnvFile(envPath: string) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

/**
 * Calcul du coefficient de similarité de Dice (Bigram) entre deux chaînes (0 à 1)
 */
function diceCoefficient(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = str2.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;

  const getBigrams = (str: string) => {
    const bigrams = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const bigram = str.substring(i, i + 2);
      bigrams.set(bigram, (bigrams.get(bigram) || 0) + 1);
    }
    return bigrams;
  };

  const b1 = getBigrams(s1);
  const b2 = getBigrams(s2);
  let intersection = 0;

  for (const [bigram, count] of b1.entries()) {
    if (b2.has(bigram)) {
      intersection += Math.min(count, b2.get(bigram)!);
    }
  }

  return (2.0 * intersection) / (s1.length - 1 + (s2.length - 1));
}

/**
 * Convertit un nom de catégorie en slug URL standardisé
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Nettoie un nom de catégorie Wikipédia (supprime les styles, annotations [d], etc.)
 */
function cleanCategoryHeader(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/@media[\s\S]*?\}\}/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[[a-z0-9]+\]/gi, '') // Supprime les notes [d], [f], [h]
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/^[^a-zA-Z0-9]+/, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
}

/**
 * Nettoie un titre extrait du HTML pour la recherche IGDB
 */
function cleanExtractedTitle(rawTitle: string): string {
  return rawTitle
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '') // Supprime les balises HTML restantes
    .replace(/\s*–\s*.*$/, '') // Supprime le studio/éditeur après un tiret cadratin
    .replace(/\s*-\s*.*$/, '') // Supprime le studio/éditeur après un tiret classique
    .replace(/\s*\([^)]*video game[^)]*\)/i, '') // Supprime les suffixes Wikipédia "(video game)"
    .replace(/\s*\([^)]*remake[^)]*\)/i, '')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim();
}

/**
 * Récupère ou met en cache le token Twitch OAuth
 */
let cachedTwitchToken: string | null = null;
async function getTwitchToken(): Promise<string | null> {
  if (cachedTwitchToken) return cachedTwitchToken;

  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.warn('⚠️ TWITCH_CLIENT_ID ou TWITCH_CLIENT_SECRET manquant dans l’environnement.');
    return null;
  }

  try {
    const url = `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(
      clientId
    )}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`;

    const res = await fetch(url, { method: 'POST' });
    if (!res.ok) {
      console.error('❌ Échec Twitch OAuth:', res.status, res.statusText);
      return null;
    }

    const data = (await res.json()) as { access_token: string };
    cachedTwitchToken = data.access_token;
    return cachedTwitchToken;
  } catch (err) {
    console.error('❌ Erreur réseau lors de la connexion Twitch OAuth:', err);
    return null;
  }
}

/**
 * Recherche et réconciliation d'un jeu sur l'API IGDB v4
 */
async function searchIgdbGame(
  title: string,
  token: string
): Promise<{ igdbId: number; title: string; coverUrl: string; releaseYear: number } | null> {
  const clientId = process.env.TWITCH_CLIENT_ID!;
  const cleanedTitle = cleanExtractedTitle(title);
  if (!cleanedTitle || cleanedTitle.length < 2) return null;

  const escapedQuery = cleanedTitle.replace(/"/g, '\\"');
  const query = `fields id, name, cover.image_id, cover.url, first_release_date; search "${escapedQuery}"; limit 5;`;

  try {
    const res = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      body: query,
    });

    if (!res.ok) {
      return null;
    }

    const games = (await res.json()) as Array<{
      id: number;
      name: string;
      cover?: { image_id?: string; url?: string };
      first_release_date?: number;
    }>;

    if (!Array.isArray(games) || games.length === 0) {
      return null;
    }

    // Sélection du jeu le plus proche selon le score de Dice
    let bestMatch = games[0];
    let bestScore = -1;

    for (const g of games) {
      const score = diceCoefficient(cleanedTitle, g.name);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = g;
      }
    }

    const coverId = bestMatch.cover?.image_id;
    const coverUrl = coverId
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${coverId}.jpg`
      : 'https://images.igdb.com/igdb/image/upload/t_cover_big/nocover.jpg';

    const releaseYear = bestMatch.first_release_date
      ? new Date(bestMatch.first_release_date * 1000).getFullYear()
      : new Date().getFullYear();

    return {
      igdbId: bestMatch.id,
      title: bestMatch.name,
      coverUrl,
      releaseYear,
    };
  } catch (err) {
    console.error(`Erreur recherche IGDB pour "${title}":`, err);
    return null;
  }
}

/**
 * Extraction des catégories et nommés depuis le HTML de Wikipédia (MediaWiki REST API)
 */
async function extractFromWikipedia(
  year: number
): Promise<Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }>> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/The_Game_Awards_${year}`;
  console.log(`📡 Interrogation Wikipedia REST API : ${url}`);

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'StageCleared-TGA-Sync/1.0 (contact@stagecleared.com; https://stagecleared.com)',
    },
  });

  if (!res.ok) {
    throw new Error(`Wikipedia a retourné le code HTTP ${res.status} (${res.statusText})`);
  }

  const html = await res.text();

  // Détection des redirections Wikipédia (ex: The_Game_Awards_2026 -> The_Game_Awards)
  if (html.includes('<title>Redirect</title>') || (html.length < 500 && html.includes('redirect=no'))) {
    throw new Error(
      `La page Wikipédia pour ${year} est une redirection. Les nominations officielles ne sont pas encore publiées.`
    );
  }

  const results: Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }> = [];

  // Découpage des blocs de tables "wikitable"
  const tableMatches = html.match(/<table class="wikitable"[^>]*>([\s\S]*?)<\/table>/gi) || [];

  for (const tableHtml of tableMatches) {
    const rows = tableHtml.match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || [];
    let currentHeaders: string[] = [];

    for (const row of rows) {
      const thMatches = row.match(/<th[^>]*>([\s\S]*?)<\/th>/gi);
      if (thMatches && thMatches.length > 0) {
        currentHeaders = thMatches
          .map(cleanCategoryHeader)
          .filter((h) => h.length >= 3 && !h.toLowerCase().includes('date') && !h.toLowerCase().includes('venue'));
        continue;
      }

      const tdMatches = row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi);
      if (tdMatches && tdMatches.length > 0 && currentHeaders.length > 0) {
        for (let i = 0; i < tdMatches.length && i < currentHeaders.length; i++) {
          const catName = currentHeaders[i];
          const tdContent = tdMatches[i];

          if (!catName || catName.length < 3) continue;

          const nomineesList: Array<{ rawTitle: string; winner: boolean }> = [];

          // Détection du vainqueur : balise <b> et/ou symbole ‡
          const winnerMatch = tdContent.match(
            /<li[^>]*><b[^>]*>(?:<i[^>]*>)?([\s\S]*?)(?:<\/i>)?<\/b>[\s\S]*?‡/i
          );
          if (winnerMatch) {
            nomineesList.push({
              rawTitle: cleanExtractedTitle(winnerMatch[1]),
              winner: true,
            });
          }

          // Détection des autres nommés dans les balises <li><i>...</i>
          const liMatches = tdContent.match(/<li[^>]*>(?:<i[^>]*>)?([\s\S]*?)(?:<\/i>)?<\/li>/gi) || [];
          for (const li of liMatches) {
            const innerMatch = li.match(/<i[^>]*>([\s\S]*?)<\/i>/i);
            const rawTitle = cleanExtractedTitle(innerMatch ? innerMatch[1] : li);
            if (
              rawTitle &&
              rawTitle.length > 1 &&
              !nomineesList.some((n) => n.rawTitle.toLowerCase() === rawTitle.toLowerCase())
            ) {
              nomineesList.push({
                rawTitle,
                winner: false,
              });
            }
          }

          if (nomineesList.length > 0) {
            results.push({
              categoryName: catName,
              nominees: nomineesList,
            });
          }
        }
      }
    }
  }

  return results;
}

/**
 * Fonction principale du pipeline
 */
async function main() {
  const args = process.argv.slice(2);
  const yearArg = args.find((a) => a.startsWith('--year='));
  const isDryRun = args.includes('--dry-run');
  const forceIgdb = args.includes('--force-igdb');
  const targetYear = yearArg ? parseInt(yearArg.split('=')[1], 10) : 2026;

  console.log(`\n======================================================`);
  console.log(`🎮 STAGECLEARED - PIPELINE AUTOMATION THE GAME AWARDS`);
  console.log(`📅 Édition ciblée : ${targetYear} ${isDryRun ? '(Mode Dry-Run)' : ''}`);
  console.log(`======================================================\n`);

  const projectRoot = process.cwd();
  loadEnvFile(path.join(projectRoot, '.env.local'));
  loadEnvFile(path.join(projectRoot, '.env'));

  const editionDir = path.join(projectRoot, 'src', 'data', 'tga');
  if (!fs.existsSync(editionDir)) {
    fs.mkdirSync(editionDir, { recursive: true });
  }

  const editionFilePath = path.join(editionDir, `${targetYear}.json`);
  const legacyOutputPath = path.join(projectRoot, 'src', 'data', 'tga-nominees.json');

  let existingData: TgaNomineesFile | null = null;
  if (fs.existsSync(editionFilePath)) {
    try {
      existingData = JSON.parse(fs.readFileSync(editionFilePath, 'utf-8'));
    } catch {
      // Ignorer
    }
  } else if (fs.existsSync(legacyOutputPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(legacyOutputPath, 'utf-8'));
      if (parsed.year === targetYear) {
        existingData = parsed;
      }
    } catch {
      // Ignorer
    }
  }

  let extractedCategories: Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }> = [];

  try {
    extractedCategories = await extractFromWikipedia(targetYear);
    if (extractedCategories.length === 0) {
      throw new Error(
        `Aucune table de catégories trouvée sur Wikipédia pour ${targetYear} (les nominations ne sont pas encore publiées).`
      );
    }
    console.log(`✅ ${extractedCategories.length} catégories extraites avec succès depuis Wikipédia.\n`);
  } catch (err) {
    console.warn(`ℹ️ Extraction Wikipédia : ${(err as Error).message}`);
    if (existingData && existingData.categories && existingData.categories.length > 0) {
      console.log(`🔄 Utilisation des ${existingData.categories.length} catégories du fichier local existant.\n`);
      extractedCategories = existingData.categories.map((c) => ({
        categoryName: c.name,
        nominees: c.nominees.map((n) => ({ rawTitle: n.title, winner: n.winner || false })),
      }));
    } else {
      console.warn(`⚠️ Aucune catégorie disponible pour l'édition ${targetYear}.`);
      if (targetYear === 2026) {
        console.log(`ℹ️ L'édition 2026 n'ayant pas encore de nommés officiels, le fichier d'archives est initialisé en mode pré-cérémonie.`);
        const emptyOutput: TgaNomineesFile = {
          year: targetYear,
          updatedAt: new Date().toISOString(),
          categories: [],
        };
        if (!isDryRun) {
          fs.writeFileSync(editionFilePath, JSON.stringify(emptyOutput, null, 2), 'utf-8');
        }
        return;
      }
      process.exit(0);
    }
  }

  const twitchToken = await getTwitchToken();
  if (!twitchToken) {
    console.warn('⚠️ Aucun token Twitch valide. Mode réutilisation des jaquettes locales.');
  }

  const finalizedCategories: CategoryItem[] = [];
  let totalNominees = 0;
  let resolvedIgdb = 0;

  for (const cat of extractedCategories) {
    const slug = slugify(cat.categoryName);
    const description =
      CATEGORY_DESCRIPTIONS[slug] ||
      `Récompense le meilleur accomplissement de l'année dans la catégorie ${cat.categoryName}.`;

    const finalizedNominees: NomineeItem[] = [];
    const existingCat = existingData?.categories.find((c) => c.slug === slug);

    for (const nominee of cat.nominees) {
      totalNominees++;

      // 1. Réutilisation du cache local si non forcé et non-mock
      if (!forceIgdb) {
        const existingNominee = existingCat?.nominees.find(
          (n) => diceCoefficient(n.title, nominee.rawTitle) > 0.85
        );

        if (existingNominee && existingNominee.coverUrl && !existingNominee.coverUrl.includes('nocover')) {
          finalizedNominees.push({
            igdbId: existingNominee.igdbId,
            title: existingNominee.title,
            coverUrl: existingNominee.coverUrl,
            releaseYear: existingNominee.releaseYear,
            winner: nominee.winner ? true : undefined,
          });
          resolvedIgdb++;
          continue;
        }
      }

      // 2. Réconciliation IGDB en direct via API
      if (twitchToken) {
        console.log(`🔍 Réconciliation IGDB : "${nominee.rawTitle}"...`);
        const igdbMatch = await searchIgdbGame(nominee.rawTitle, twitchToken);
        if (igdbMatch) {
          finalizedNominees.push({
            igdbId: igdbMatch.igdbId,
            title: igdbMatch.title,
            coverUrl: igdbMatch.coverUrl,
            releaseYear: igdbMatch.releaseYear,
            winner: nominee.winner ? true : undefined,
          });
          resolvedIgdb++;
          await new Promise((r) => setTimeout(r, 260)); // Quota 4 req/sec
          continue;
        }
      }

      // 3. Fallback sans ID officiel
      finalizedNominees.push({
        igdbId: Math.floor(100000 + Math.random() * 900000),
        title: nominee.rawTitle,
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/nocover.jpg',
        releaseYear: targetYear,
        winner: nominee.winner ? true : undefined,
      });
    }

    finalizedCategories.push({
      slug,
      name: cat.categoryName,
      description,
      nominees: finalizedNominees,
    });
  }

  if (finalizedCategories.length === 0) {
    console.warn(`\n⚠️ Aucune catégorie à enregistrer pour ${targetYear}. Fichier préservé.`);
    return;
  }

  const finalOutput: TgaNomineesFile = {
    year: targetYear,
    updatedAt: new Date().toISOString(),
    categories: finalizedCategories,
  };

  if (!isDryRun) {
    fs.writeFileSync(editionFilePath, JSON.stringify(finalOutput, null, 2), 'utf-8');
    console.log(`\n💾 Édition enregistrée avec succès : ${path.relative(projectRoot, editionFilePath)}`);

    // Synchronisation de la grille courante si 2026 ou cible
    if (targetYear === 2026 || !fs.existsSync(legacyOutputPath)) {
      fs.writeFileSync(legacyOutputPath, JSON.stringify(finalOutput, null, 2), 'utf-8');
      console.log(`💾 Grille courante mise à jour : src/data/tga-nominees.json`);
    }
  } else {
    console.log(`\n🔎 [Dry-Run] Le fichier n'a pas été modifié.`);
  }

  console.log(`\n📊 RAPPORT D'INGESTION TGA ${targetYear} :`);
  console.log(`   - Catégories traitées : ${finalizedCategories.length}`);
  console.log(`   - Nominations totales : ${totalNominees}`);
  console.log(`   - Réconciliation IGDB : ${resolvedIgdb}/${totalNominees} (${Math.round((resolvedIgdb / (totalNominees || 1)) * 100)}%)`);
  console.log(`✨ Terminé avec succès.\n`);
}

main().catch((err) => {
  console.error('❌ Erreur inattendue dans le pipeline TGA:', err);
  process.exit(1);
});
