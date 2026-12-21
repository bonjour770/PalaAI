# pala.

Un petit espace pour discuter, apprendre, écrire et faire avancer ses idées. Interface sobre, historique local et réponses en direct avec Google Gemini.

## Configuration locale

Prérequis : Node.js 18.17+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Dans `.env.local`, ajoute les variables suivantes :

```env
API_KEY=ta-cle-gemini
GEMINI_FAST_MODEL=gemini-2.5-flash
GEMINI_REASONING_MODEL=gemini-2.5-pro
```

La clé est lue uniquement par le serveur avec `process.env.API_KEY`. Ne la mets jamais dans une variable `NEXT_PUBLIC_*`, dans le code ou dans un commit.

## Secret GitHub : API_KEY

Dans ton dépôt GitHub, ouvre **Settings → Secrets and variables → Actions → New repository secret**, puis crée un secret nommé exactement `API_KEY`.

Important : un secret GitHub Actions n'est pas automatiquement transmis à un site en production. Il est disponible uniquement dans les workflows GitHub Actions auxquels tu l'exposes. Si tu déploies sur Vercel, Netlify ou un autre hébergeur, ajoute aussi `API_KEY` dans les variables d'environnement de cet hébergeur (ou transmets-la depuis un workflow de déploiement sécurisé). Ne l'affiche jamais dans les logs.

Pour un workflow GitHub Actions, expose le secret uniquement à l'étape qui en a besoin, par exemple :

```yaml
env:
  API_KEY: ${{ secrets.API_KEY }}
```

Pour tester localement, utilise `.env.local` (ce fichier ne doit pas être commité).

## Choix automatique du modèle

Le serveur choisit un modèle selon le dernier message :
- Gemini Flash pour les échanges courants.
- Gemini Pro pour les demandes plus longues ou techniques.

Les modèles sont ajustables avec `GEMINI_FAST_MODEL` et `GEMINI_REASONING_MODEL`. Tu peux mettre le même modèle dans les deux variables si tu veux simplifier le routage.

## Ce qui est inclus

- Interface adaptée au mobile et à l'ordinateur
- Conversations avec réponses en streaming
- Historique enregistré dans le navigateur
- Mise en forme Markdown et code
- Instructions de l'assistant personnalisables
- Appels Gemini côté serveur

Les quotas et tarifs Gemini dépendent du modèle et des conditions Google. Vérifie-les avant de rendre le site public. L'historique reste local au navigateur ; une application multi-utilisateur demandera une authentification, une base de données et une limitation de débit.
