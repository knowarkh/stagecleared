# Fiche Culture Tech 02 : Proxy Serverless Vercel Edge & Sécurisation Twitch OAuth 🛡️🎮

## 🎯 1. Contexte & Problématique Métier
L'API **IGDB v4** est la référence mondiale pour les métadonnées de jeux vidéo (jaquettes officielles haute résolution, dates de sortie mondiales, genres, plateformes et agrégats de notes presse).

Cependant, depuis son rachat par Twitch/Amazon, son accès nécessite une authentification stricte **OAuth2 Client Credentials** via deux clés :
- `TWITCH_CLIENT_ID` (identifiant public de l'application)
- `TWITCH_CLIENT_SECRET` (clé secrète privée)

### ⚠️ Le Risque DevSecOps Majeur :
Dans une SPA ou PWA client-side (React + Vite), préfixer un secret par `VITE_` ou effectuer des requêtes directes vers l'API IGDB depuis le navigateur expose immédiatement `TWITCH_CLIENT_SECRET` dans le code source décompilé ou dans l'onglet *Réseau* de l'inspecteur Chrome. Tout visiteur malveillant pourrait dérober ces identifiants pour saturer vos quotas ou détourner votre compte Twitch Developer.

De plus, l'API IGDB n'active pas par défaut les en-têtes CORS pour les requêtes de navigateurs tiers.

---

## 🏛️ 2. L'Architecture Retenue : Reverse-Proxy Serverless

Pour garantir l'étanchéité des secrets et des performances optimales, nous avons implémenté une fonction **Serverless Vercel** dans [`api/games.ts`](file:///home/admin/PERSO/stagecleared/api/games.ts) agissant en tant que passerelle sécurisée :

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Navigateur Client (PWA)                         │
│                    fetch('/api/games?q=Elden+Ring')                    │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ (Zéro secret exposé)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│               Fonction Serverless Vercel Edge / Node                   │
│  - Lecture de process.env.TWITCH_CLIENT_SECRET                         │
│  - Cache mémoire d'instance du token OAuth (expiresAt > now + 60s)     │
│  - Formatage de la requête APICalypse vers IGDB                        │
│  - En-têtes HTTP : Cache-Control (1h Edge, 2h Stale-While-Revalidate)  │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │ (OAuth Token)                   │ (Requête APICalypse)
                   ▼                                 ▼
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│   https://id.twitch.tv/oauth2    │  │   https://api.igdb.com/v4/games   │
└──────────────────────────────────┘  └──────────────────────────────────┘
```

---

## ⚡ 3. Optimisations Techniques Inspirées de LootBase

### A. Cache Mémoire du Token OAuth (Division des requêtes par 10 000)
Le token d'accès Twitch possède une durée de vie de 60 jours (~5 000 000 secondes). Redemander un token à chaque frappe de recherche serait catastrophique pour la latence.

Nous appliquons le pattern testé sur **LootBase** :
```typescript
interface TwitchTokenCache {
  accessToken: string;
  expiresAt: number;
}

let cachedTwitchToken: TwitchTokenCache | null = null;

async function getTwitchAccessToken(): Promise<string | null> {
  const now = Date.now();
  // Réutilisation avec 60 secondes de marge de sécurité
  if (cachedTwitchToken && cachedTwitchToken.expiresAt > now + 60000) {
    return cachedTwitchToken.accessToken;
  }
  // Sinon renouvellement auprès de id.twitch.tv...
}
```

### B. Requêtes APICalypse & Sanitarisation
IGDB utilise son propre langage de requête textuel (**APICalypse**). Toute entrée utilisateur doit être échappée pour prévenir les injections de syntaxe :
```typescript
const escapedQuery = query.replace(/"/g, '\\"').trim();
apicalypseBody = `fields ${baseFields}; search "${escapedQuery}"; limit ${limit};`;
```

### C. Jaquettes Verticales Haute Définition via `image_id`
Les jaquettes sont construites de façon déterministe via l'identifiant d'image (`cover.image_id`) plutôt que d'altérer l'URL brute :
```typescript
`https://images.igdb.com/igdb/image/upload/t_cover_big/${cover.image_id}.jpg`
```
Le format `t_cover_big` respecte fidèlement le ratio 264x374 des boîtiers de jeux vidéo physiques.

---

## 🛠️ 4. Environnement Hybride : Vercel en Prod, Middleware Vite en Local

Pour préserver une expérience développeur (*DX*) sans friction :
- **En Production sur Vercel :** Le fichier [`api/games.ts`](file:///home/admin/PERSO/stagecleared/api/games.ts) est automatiquement déployé en Serverless Function.
- **En Développement Local :** Un plugin Vite sur mesure dans [`vite.config.ts`](file:///home/admin/PERSO/stagecleared/vite.config.ts) intercepte les requêtes `/api/games` et injecte les variables depuis `.env.local` :
  ```typescript
  server.middlewares.use(async (req, res, next) => {
    if (req.url?.startsWith('/api/games')) {
      Object.assign(process.env, env);
      await gamesHandler(req, res);
      return;
    }
    next();
  });
  ```
L'utilisateur peut donc développer et tester la recherche avec un simple `npm run dev` sans avoir à lancer le CLI Vercel.
