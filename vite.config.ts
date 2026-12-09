import fs from "fs"
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin, type Connect } from "vite"
import { VitePWA } from "vite-plugin-pwa"
import gamesHandler from "./api/games.ts"

interface PackageManifest {
  version?: string
}

function readPackageVersion(): string {
  try {
    const raw = fs.readFileSync(new URL("./package.json", import.meta.url), "utf-8")
    const parsed = JSON.parse(raw) as PackageManifest
    return parsed.version?.trim() || "0.0.0"
  } catch {
    return "0.0.0"
  }
}

/**
 * Plugin de développement Vite permettant d'émuler la Serverless Function Vercel /api/games
 * en local sans avoir besoin de faire tourner `vercel dev`.
 */
function apiDevPlugin(env: Record<string, string>): Plugin {
  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    if (req.url && (req.url.startsWith("/api/games") || req.url.startsWith("/api/igdb"))) {
      // Injection des identifiants Twitch depuis .env.local
      Object.assign(process.env, env)
      try {
        await gamesHandler(req, res)
      } catch (err) {
        console.error("[Vite Proxy] Erreur traitement /api/games:", err)
        res.statusCode = 500
        res.end(JSON.stringify({ error: "Erreur interne du proxy Vite" }))
      }
      return
    }
    next()
  }

  return {
    name: "api-dev-server",
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

/**
 * Plugin Vite émettant un manifeste léger `/version.json` contenant `__APP_VERSION__`.
 * Permet à `PwaUpdatePrompt` de distinguer une véritable montée de version applicative
 * d'un redéploiement technique (ex. synchronisation TGA ou rebuild Vercel) afin d'éviter
 * les faux bandeaux « Mise à jour disponible ».
 */
function versionManifestPlugin(appVersion: string): Plugin {
  const payload = `${JSON.stringify({ version: appVersion }, null, 2)}\n`

  return {
    name: "version-manifest",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: payload,
      })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.split("?")[0] === "/version.json") {
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.setHeader("Cache-Control", "no-store")
          res.end(payload)
          return
        }
        next()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Charge toutes les variables d'environnement (y compris non préfixées par VITE_) depuis .env.local
  const env = loadEnv(mode, process.cwd(), "")
  const appVersion = readPackageVersion()
  const now = new Date()
  const buildYear = String(now.getFullYear())
  const buildDate = now.toISOString().slice(0, 10)
  const commitSha = (env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7)

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __BUILD_YEAR__: JSON.stringify(buildYear),
      __BUILD_DATE__: JSON.stringify(buildDate),
      __GIT_COMMIT_SHA__: JSON.stringify(commitSha),
    },
    plugins: [
      react(),
      apiDevPlugin(env),
      versionManifestPlugin(appVersion),
      VitePWA({
        registerType: "prompt",
        // Les icônes et SVG de public/ sont déjà couverts par workbox.globPatterns (évite les doublons de précaching)
        includeAssets: [],
        manifest: {
          name: "StageCleared • Tracker de Ludothèque & Pronostics TGA",
          short_name: "StageCleared",
          description:
            "Tracker de ludothèque Local-First souverain, Radar de sorties IGDB, Pronostics The Game Awards & Bilan Annuel Game Wrapped.",
          theme_color: "#0a0a0a",
          background_color: "#0a0a0a",
          display: "standalone",
          orientation: "portrait-primary",
          categories: ["games", "entertainment", "utilities"],
          icons: [
            {
              src: "/pwa-192x192-v2.png",
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: "/pwa-512x512-v2.png",
              sizes: "512x512",
              type: "image/png",
            },
            {
              src: "/pwa-maskable-512x512-v2.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: "/pwa-512x512-v2.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/favicon.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any",
            },
          ],
          shortcuts: [
            {
              name: "Ma Ludothèque",
              short_name: "Ludothèque",
              description: "Accéder directement à votre collection de jeux",
              url: "/?view=library",
              icons: [{ src: "/pwa-192x192-v2.png", sizes: "192x192" }],
            },
            {
              name: "Radar de Sorties",
              short_name: "Radar",
              description: "Consulter le calendrier des sorties et comptes à rebours",
              url: "/?view=radar",
              icons: [{ src: "/pwa-192x192-v2.png", sizes: "192x192" }],
            },
            {
              name: "The Game Awards",
              short_name: "TGA",
              description: "Pronostics et palmarès The Game Awards",
              url: "/?view=tga",
              icons: [{ src: "/pwa-192x192-v2.png", sizes: "192x192" }],
            },
            {
              name: "Game Wrapped",
              short_name: "Bilan",
              description: "Consulter et exporter votre rétrospective annuelle",
              url: "/?view=wrapped",
              icons: [{ src: "/pwa-192x192-v2.png", sizes: "192x192" }],
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//, /^\/_vercel\//, /^\/version\.json$/],
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          runtimeCaching: [
            {
              // Cache CORS dédié aux jaquettes pré-chargées pour l'export HD Canvas (réponses 200 uniquement)
              urlPattern: /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/.*\?.*sc_cors=1/i,
              handler: "CacheFirst",
              options: {
                cacheName: "igdb-images-cors-v1",
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 30 * 24 * 60 * 60, // 30 jours
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              // Cache standard des jaquettes IGDB pour l'affichage UI (hors requêtes CORS d'export)
              urlPattern: /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/(?!.*sc_cors=1).*/i,
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: "igdb-images-cache",
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 30 * 24 * 60 * 60, // 30 jours
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  }
})
