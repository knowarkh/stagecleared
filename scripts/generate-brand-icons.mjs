import sharp from 'sharp';
import fs from 'fs';

// Gradient officiel StageCleared (Purple / Indigo / Violet)
const gradientDefs = `
  <defs>
    <linearGradient id="brandGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6366f1" />
      <stop offset="50%" stop-color="#8b5cf6" />
      <stop offset="100%" stop-color="#a855f7" />
    </linearGradient>
    <filter id="dropShadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.25" />
    </filter>
  </defs>
`;

const gamepadPath = `
  <g transform="translate(256, 256) scale(13.5) translate(-12, -12)" fill="none" stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round">
    <!-- Silhouette ergonomique manette officielle -->
    <path
      d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.702-7.41A4 4 0 0 0 17.32 5z"
      stroke-width="1.8"
    />
    <!-- Coche de victoire centrale (Stage Cleared) -->
    <path
      d="M10.2 11.2L11.8 12.8L14.8 9.5"
      stroke-width="2.2"
    />
    <!-- D-Pad gauche et boutons droits épurés -->
    <circle cx="6.5" cy="11.5" r="1.0" fill="#FFFFFF" stroke="none" />
    <circle cx="17.5" cy="11.5" r="1.0" fill="#FFFFFF" stroke="none" />
  </g>
`;

// 1. SVG Circulaire officiel (pour favicon et icônes standard)
export const standardSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${gradientDefs}
  <!-- Médaillon circulaire officiel dégradé -->
  <circle cx="256" cy="256" r="240" fill="url(#brandGradient)" />
  <!-- Bordure interne subtile blanche -->
  <circle cx="256" cy="256" r="238" fill="none" stroke="rgba(255, 255, 255, 0.25)" stroke-width="4" />
  ${gamepadPath}
</svg>
`.trim();

// 2. SVG Maskable officiel (Full Bleed dégradé avec zone de sécurité Android 80%)
const maskableSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${gradientDefs}
  <!-- Fond plein dégradé bord à bord -->
  <rect width="512" height="512" fill="url(#brandGradient)" />
  <!-- Disque central légèrement plus clair pour relief -->
  <circle cx="256" cy="256" r="200" fill="rgba(255, 255, 255, 0.08)" stroke="rgba(255, 255, 255, 0.2)" stroke-width="3" />
  ${gamepadPath}
</svg>
`.trim();

async function run() {
  console.log('1. Écriture de public/favicon.svg...');
  fs.writeFileSync('public/favicon.svg', standardSvg);

  console.log('2. Génération des icônes PNG haute fidélité...');
  const stdBuffer = Buffer.from(standardSvg);
  const maskBuffer = Buffer.from(maskableSvg);

  // pwa-512x512.png
  await sharp(stdBuffer)
    .resize(512, 512)
    .png()
    .toFile('public/pwa-512x512.png');

  // pwa-192x192.png
  await sharp(stdBuffer)
    .resize(192, 192)
    .png()
    .toFile('public/pwa-192x192.png');

  // apple-touch-icon.png (180x180 avec fond opaque)
  await sharp(stdBuffer)
    .resize(180, 180)
    .png()
    .toFile('public/apple-touch-icon.png');

  // pwa-maskable-512x512.png
  await sharp(maskBuffer)
    .resize(512, 512)
    .png()
    .toFile('public/pwa-maskable-512x512.png');

  console.log('✅ Toutes les icônes officielles ont été générées avec succès !');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
