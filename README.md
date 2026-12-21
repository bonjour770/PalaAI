# pala.

Un petit espace pour discuter, apprendre, écrire et faire avancer ses idées. Le frontend est publié sur GitHub Pages ; l'API Gemini tourne séparément sur Render.

## Architecture

- **GitHub Pages** : site statique Next.js exporté dans `out/`.
- **Render** : serveur Express qui reçoit les messages et appelle Gemini.
- **Clé Gemini** : variable privée `API_KEY` configurée dans Render, jamais dans le navigateur.

## 1. Déployer l'API sur Render

1. Connecte le dépôt `bonjour770/PalaAI` à Render.
2. Choisis **New → Blueprint** pour que Render lise le fichier `render.yaml`, ou crée un **Web Service** manuel.
3. Pour un service manuel : Build Command = `npm install`, Start Command = `npm run start:api`.
4. Dans **Environment**, ajoute `API_KEY` avec ta clé Google AI Studio. Ajoute aussi :
   - `FRONTEND_ORIGIN` = `https://bonjour770.github.io`
   - `GEMINI_FAST_MODEL` = `gemini-2.5-flash`
   - `GEMINI_REASONING_MODEL` = `gemini-2.5-pro`
5. Déploie et copie l'URL Render du service, par exemple `https://palaai-api.onrender.com`.

Le service expose `POST /api/chat` et `GET /healthz`.

**Important concernant les secrets GitHub :** un secret enregistré dans GitHub Actions n'est pas transmis automatiquement à Render. Le serveur Render ne peut pas lire `secrets.API_KEY` directement. Mets la clé dans **Render → ton service → Environment → Add Environment Variable**, nom `API_KEY`. Render la conserve côté serveur et ne l'envoie pas au navigateur. Tu n'as pas besoin de créer un fichier `.env` en production.

## 2. Configurer GitHub Pages

Dans le dépôt GitHub :

1. Ouvre **Settings → Secrets and variables → Actions → Variables**.
2. Crée une variable de dépôt (pas un secret) nommée `NEXT_PUBLIC_API_URL`.
3. Mets-y l'URL Render de ton API, sans slash final, par exemple `https://palaai-api.onrender.com`.
4. Dans **Settings → Pages**, sélectionne **GitHub Actions** comme source.

Le workflow `.github/workflows/deploy-pages.yml` construit automatiquement le site et le publie sur GitHub Pages à chaque push sur `main`.

## 3. Développement local

```bash
npm install
API_KEY=ta-cle-gemini npm run start:api
```

Dans un autre terminal, lance le frontend :

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev
```

Sous Windows PowerShell, utilise `$env:API_KEY="ta-cle"; npm run start:api` et `$env:NEXT_PUBLIC_API_URL="http://localhost:3001"; npm run dev`.

## Routage automatique Gemini

Le serveur choisit un modèle selon le dernier message :
- Gemini Flash pour les échanges courants.
- Gemini Pro pour les demandes plus longues ou techniques.

Les modèles sont ajustables avec `GEMINI_FAST_MODEL` et `GEMINI_REASONING_MODEL`. Les quotas et tarifs dépendent des conditions Google. L'historique des conversations reste enregistré dans le navigateur.
