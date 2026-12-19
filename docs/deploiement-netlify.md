# Déploiement sur Netlify

Le site fonctionne sur une adresse `https://<nom-du-site>.netlify.app` ; aucun nom de domaine n'est
nécessaire. Toute mise en ligne publique se fait **avec l'accord du porteur du projet**.

## Configuration (déjà présente dans `netlify.toml`)

- Build : `npm run build`, dossier publié : `dist`, Node 22.
- Fonctions : `netlify/functions`. `submit.ts` est servie sur `/api/submit` par sa propre configuration
  (`export const config = { path: "/api/submit" }`).
- Redirection : `/confidentialite` → `index.html` (page servie par l'application).
- Sécurité : CSP stricte injectée en `<meta>` au build (`vite.config.ts`, aucune ressource externe), en-têtes `X-Frame-Options`, `Referrer-Policy`,
  etc. Les polices sont hébergées avec le site, et le site n'utilise ni traceur ni cookie.

## Variables d'environnement Netlify

Seules **deux** valeurs sont nécessaires sur Netlify. Le classeur Google Sheets, le chat ID Telegram et les
credentials restent dans n8n : Netlify n'en a pas besoin.

| Variable | Valeur | Secret ? |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | `https://<votre-domaine-ngrok>/webhook/bogneo-questionnaire` (`/webhook/` ou `/webhook-test/` : le site essaie les deux) | non |
| `N8N_WEBHOOK_SECRET` | Exactement la valeur de votre `.env`, identique au credential « Header Auth » de n8n | **oui** |
| `N8N_TIMEOUT_MS` | Ne pas créer (défaut : 8000) | — |

Dans l'interface Netlify : *Site configuration → Environment variables → Add a variable → Add a single
variable*. Pour `N8N_WEBHOOK_SECRET`, cochez **Contains secret values** (la valeur ne sera plus affichée)
et choisissez la portée **Functions** uniquement. Puis *Deploys → Trigger deploy* : une variable modifiée
n'est prise en compte qu'au déploiement suivant.

En ligne de commande (après `npx netlify login` et `npx netlify link`) :

```bash
npx netlify env:set N8N_WEBHOOK_URL "https://<votre-domaine-ngrok>/webhook/bogneo-questionnaire" --scope functions
npx netlify env:set N8N_WEBHOOK_SECRET "<valeur du .env>" --secret --scope functions
```

Ne collez jamais ces valeurs dans un fichier du dépôt, un ticket ou une capture d'écran partagée. Si le
secret fuit : générez-en un nouveau (`openssl rand -hex 32`), mettez-le à jour dans `.env`, dans Netlify
et dans le credential n8n, puis redéployez.

## Protections contre les abus

- **Plafond par adresse IP** déclaré dans le code des fonctions (`config.rateLimit`) : 5 envois par minute sur `/api/submit`, 30 jetons par minute sur `/api/form-token`. L'offre gratuite autorise 2 règles de ce type par site : les deux sont utilisées. Netlify les active après le déploiement (vérifier le journal de déploiement : une règle invalide ne bloque pas le déploiement). Elles ne s'appliquent pas sous `netlify dev`.
- **Plafond en mémoire** dans la fonction : 8 envois par IP sur 15 minutes, par instance.
- **Jeton anti-robots** signé (GET `/api/form-token`) : envoi refusé sans jeton, avec un jeton falsifié, moins de 8 s après l'affichage du formulaire, ou plus de 24 h après.
- Champ piège, taille maximale de 32 Ko, validation stricte, transmission à n8n des seuls champs attendus.
- Garder `N8N_TIMEOUT_MS` à sa valeur par défaut (8000) : la fonction doit répondre avant d'être coupée par Netlify.

## Méthode 1 — depuis un dépôt Git (recommandée à terme)

1. Poussez le projet sur votre dépôt (`.env` est ignoré par `.gitignore`).
2. Dans Netlify : *Add new site → Import an existing project*, puis choisissez le dépôt. La configuration
   de build est lue dans `netlify.toml`.
3. Définissez les variables, puis lancez le déploiement.

## Méthode 2 — avec Netlify CLI, sans Git

```bash
npx netlify login
npx netlify init        # ou : npx netlify sites:create
npx netlify env:set N8N_WEBHOOK_URL "https://…"
npx netlify env:set N8N_WEBHOOK_SECRET "…"
npx netlify deploy --build              # déploiement de prévisualisation (URL temporaire)
npx netlify deploy --build --prod       # mise en production
```

## Après le premier déploiement

1. Dans `index.html`, remplacez les chemins relatifs de `og:image` / `twitter:image` par l'URL absolue
   (`https://<nom-du-site>.netlify.app/og-image.png`) et ajoutez `og:url`, puis redéployez.
2. Complétez `src/config/site.ts` (politique de confidentialité) avant d'annoncer le site.
3. Suivez la procédure « Tests en production » de [tests.md](tests.md).
