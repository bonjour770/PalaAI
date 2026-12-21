# PalaAI

Assistant conversationnel web avec interface responsive, historique local et réponses en streaming via une API compatible OpenAI.

## Prérequis
- Node.js 18.17+
- Une clé API d'un fournisseur compatible avec l'API Chat Completions

## Installation
```bash
npm install
cp .env.example .env.local
npm run dev
```

Renseigne les variables dans `.env.local` :

```env
OPENAI_API_KEY=ta-cle-api
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

La clé reste côté serveur et ne doit jamais être préfixée par `NEXT_PUBLIC_`.

Ouvre http://localhost:3000.

## Fonctionnalités
- Conversations avec réponses en streaming
- Historique des chats sauvegardé dans le navigateur
- Rendu Markdown et blocs de code
- Instructions système personnalisables
- API serveur compatible OpenAI
- Interface mobile et ordinateur

## Notes
L'historique est actuellement stocké dans le navigateur de l'utilisateur. Pour un déploiement multi-utilisateur, ajoute une authentification et une base de données côté serveur. Ajoute aussi du rate limiting avant toute mise en production publique.
