# PalaAI

Assistant conversationnel web avec interface responsive, historique local et réponses en streaming via l'API Google Gemini.

## Prérequis
- Node.js 18.17+
- Une clé Gemini API créée dans [Google AI Studio](https://aistudio.google.com/apikey)

## Installation
```bash
npm install
cp .env.example .env.local
npm run dev
```

Renseigne les variables dans `.env.local` :

```env
GEMINI_API_KEY=ta-cle-gemini
GEMINI_FAST_MODEL=gemini-2.5-flash
GEMINI_REASONING_MODEL=gemini-2.5-pro
```

La clé reste côté serveur : ne la préfixe jamais par `NEXT_PUBLIC_` et ne la committe jamais dans Git.

Ouvre http://localhost:3000.

## Routage automatique des modèles
PalaAI choisit le modèle côté serveur en fonction du dernier message :
- Gemini Flash pour les questions et conversations habituelles.
- Gemini Pro pour les demandes qui semblent plus complexes, notamment le code, le débogage, l'architecture et les analyses longues.

Les modèles sont configurables avec `GEMINI_FAST_MODEL` et `GEMINI_REASONING_MODEL`. Pour limiter les coûts, tu peux mettre le même modèle Flash dans les deux variables. Le routage est heuristique, pas un classificateur IA séparé.

## Fonctionnalités
- Conversations avec réponses en streaming
- Historique des chats sauvegardé dans le navigateur
- Rendu Markdown et blocs de code
- Instructions système personnalisables
- API Gemini côté serveur
- Interface mobile et ordinateur

## Notes
L'utilisation de l'API Gemini peut être soumise à des quotas gratuits, des limites et/ou une facturation selon le modèle, la région et les conditions du compte. Vérifie les tarifs et quotas Google avant un déploiement public.

L'historique est actuellement stocké dans le navigateur de l'utilisateur. Pour un déploiement multi-utilisateur, ajoute une authentification, une base de données côté serveur et du rate limiting.
