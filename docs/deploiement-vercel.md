# Déploiement sur Vercel

Le site fonctionne sur une adresse `https://<nom-du-projet>.vercel.app` ; aucun nom de domaine n'est
nécessaire. Toute mise en ligne publique se fait **avec l'accord du porteur du projet**.

> Offre gratuite (Hobby) : réservée par les conditions de Vercel à un usage « personnel ou non
> commercial ». Vérifiez que l'usage du site reste compatible avec ces conditions.

## Configuration (déjà présente dans le dépôt)

- `vercel.json` : préréglage Vite, build `npm run build`, dossier publié `dist`, réécriture
  `/confidentialite` → `index.html`, en-têtes de sécurité (`X-Frame-Options`, `Referrer-Policy`…).
- Node 22 (`engines` dans `package.json`).
- Fonctions : chaque fichier de `api/` devient une fonction servie à la même adresse
  (`api/submit.ts` → `POST /api/submit`, `api/form-token.ts` → `GET /api/form-token`). Le code partagé
  est dans `server/` et `shared/` (un fichier placé dans `api/` deviendrait une fonction publique).
  Vercel exécute ces fichiers en modules ES sans les regrouper : les imports relatifs côté serveur
  portent l'extension `.js`.
- CSP stricte injectée en `<meta>` au build (`vite.config.ts`). Polices hébergées avec le site, ni
  traceur ni cookie.

## Variables d'environnement Vercel

Seules **deux** valeurs sont nécessaires. Le classeur Google Sheets, le chat ID Telegram et les
credentials restent dans n8n.

| Variable | Valeur | Sensible ? |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | `https://<votre-domaine-ngrok>/webhook/bogneo-questionnaire` (`/webhook/` ou `/webhook-test/` : le site essaie les deux) | non |
| `N8N_WEBHOOK_SECRET` | Exactement la valeur de votre `.env`, identique au credential « Header Auth » de n8n | **oui** |
| `N8N_TIMEOUT_MS` | Ne pas créer (défaut : 8000) | — |

Dans le projet Vercel : *Settings → Environment Variables*. Saisissez le nom et la valeur **sans
guillemets ni espace**, cochez au moins l'environnement **Production**, et marquez
`N8N_WEBHOOK_SECRET` comme **Sensitive**. **Une variable ajoutée ou modifiée n'est prise en compte
qu'au déploiement suivant** : *Deployments → ⋯ → Redeploy*.

Ne collez jamais ces valeurs dans un fichier du dépôt, un ticket ou une capture d'écran partagée. Si le
secret fuit : générez-en un nouveau (`openssl rand -hex 32`), mettez-le à jour dans `.env`, dans Vercel
et dans le credential n8n, puis redéployez.

## Protections contre les abus

- **Règle de limitation du pare-feu Vercel** (à créer une fois, dans le tableau de bord : *Firewall →
  Configure → New Rule*). L'offre gratuite autorise **une** règle de limitation de débit (sur 3 règles
  personnalisées). Règle conseillée : si le chemin de la requête est `/api/submit`, limiter à
  **5 requêtes par 60 secondes par adresse IP**, action **429 (Too Many Requests)**.
- **Plafond en mémoire** dans la fonction : 8 envois par IP sur 15 minutes, par instance. L'adresse IP
  est lue dans `x-real-ip`, que Vercel fixe lui-même (non falsifiable par le visiteur).
- **Jeton anti-robots** signé (GET `/api/form-token`) : envoi refusé sans jeton, avec un jeton falsifié,
  moins de 8 s après l'affichage du formulaire, ou plus de 24 h après.
- Champ piège, taille maximale de 32 Ko, validation stricte, transmission à n8n des seuls champs attendus.

## Déployer depuis GitHub

1. Dans Vercel : *Add New → Project → Import* le dépôt `didine13/bogneo`. La configuration est lue
   dans `vercel.json`.
2. Définissez les deux variables, puis déployez. Chaque `git push` sur `main` redéploie ensuite le site.
3. Journaux des fonctions : *Project → Logs* (les messages `[submit]` indiquent la cause d'un échec :
   secret refusé, workflow non activé, workflow pas à jour, n8n injoignable…).

## Après le premier déploiement

1. Dans `index.html`, remplacez les chemins relatifs de `og:image` / `twitter:image` par l'URL absolue
   (`https://<nom-du-projet>.vercel.app/og-image.png`) et ajoutez `og:url`, puis redéployez.
2. Suivez la procédure « Tests en production » de [tests.md](tests.md).
