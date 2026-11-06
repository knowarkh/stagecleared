import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import gamesHandler from "./api/games.ts"

/**
 * Plugin de développement Vite permettant d'émuler la Serverless Function Vercel /api/games
 * en local sans avoir besoin de faire tourner `vercel dev`.
 */
function apiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: "api-dev-server",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith("/api/games")) {
          // Injection des identifiants Twitch depuis .env.local
          Object.assign(process.env, env)
          try {
            await gamesHandler(req, res)
          } catch (err) {
            console.error("[Vite Dev Proxy] Erreur traitement /api/games:", err)
            res.statusCode = 500
            res.end(JSON.stringify({ error: "Erreur interne du proxy de développement Vite" }))
          }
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

  return {
    plugins: [react(), apiDevPlugin(env)],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  }
})
