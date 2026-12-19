# Bogneo — landing page de validation de marché

Site d'une page destiné aux artisans et petites entreprises du BTP. Il présente le projet exploratoire
Bogneo et recueille les réponses à un questionnaire d'une dizaine de questions (dont une question 4 bis conditionnelle selon l'usage de l'IA), ainsi que des coordonnées
**facultatives** pour être recontacté.

> Bogneo est un projet en phase d'exploration : aucun service n'est commercialisé, aucun tarif ni
> client n'est présenté. Le site n'est pas une vitrine commerciale.

## Chaîne de collecte

```
Navigateur ──POST /api/submit──▶ Fonction Vercel ──POST + X-Bogneo-Secret──▶ Webhook n8n
                                                                                   │
                         { success: true } ◀── réponse HTTP ◀── Telegram ◀── Google Sheets
```

1. Le formulaire valide les réponses dans le navigateur, puis les envoie à `/api/submit`.
2. La **fonction Vercel** (`api/submit.ts`) les valide à nouveau et les transmet au
   webhook n8n avec le secret partagé. Le navigateur ne connaît jamais l'URL ni le secret du webhook.
3. **n8n** vérifie le secret, valide à nouveau les données, ignore les doublons, **ajoute une ligne** dans
   Google Sheets, envoie une notification Telegram sans aucune coordonnée, puis répond.
4. Le site n'affiche la confirmation que si toute la chaîne confirme l'écriture dans Google Sheets.

| Cas | n8n | Function | Site |
| --- | --- | --- | --- |
| Enregistrement réussi | 200 `{"success":true}` | 200 | Message de remerciement |
| Telegram indisponible après l'enregistrement | 200 `{"success":true}` | 200 | Message de remerciement (la réponse est bien enregistrée) |
| Même soumission renvoyée (nouvel essai) | 200, pas de nouvelle ligne | 200 | Message de remerciement |
| Données invalides | 400 | 400 + erreurs par champ | Erreurs à côté des champs concernés |
| Mauvais secret | 403 | 502 | « Impossible d'enregistrer… », réponses conservées |
| Échec de Google Sheets | 500 | 502 | Idem |
| n8n éteint ou injoignable | — | 502 | Idem |
| n8n trop lent (> 8 s) | — | 504 | Idem |
| Hors connexion | — | — | « Vous semblez hors connexion… », réponses conservées |

**Doublons** : le site génère un identifiant unique (UUID) pour chaque participation et le conserve d'une
tentative à l'autre. La Function refuse un second envoi simultané du même identifiant (409), et n8n ne
réécrit pas une ligne dont l'identifiant existe déjà. Le bouton d'envoi est désactivé pendant
l'envoi.

## Structure

```
shared/              Source unique : questions, colonnes, validation (site + Function + n8n)
  questionnaire.ts   Questions, choix, colonnes Google Sheets
  validation-core.js Validation et normalisation en JS pur (copié dans le nœud Code n8n)
src/                 Application React
  components/        Sections de la page et questionnaire
  config/site.ts     Informations de confidentialité à compléter (valeurs null = non fournies)
  lib/               État du formulaire et appel à /api/submit
api/                 submit.ts — relais sécurisé vers n8n ; form-token.ts — jeton anti-robots
server/              code serveur partagé (jeton, plafond par IP)
scripts/             build-n8n-workflow.ts — génère le workflow n8n à partir du schéma
n8n/                 bogneo-workflow.json (à importer) + entetes-google-sheets.tsv
tests/               Tests Vitest (validation, Function, cohérence du workflow)
docs/                Guides de configuration, de déploiement et de test
```

## Prérequis

- Node.js 20 ou plus récent (22 LTS recommandé) et npm.
- Une instance n8n accessible (en local : `http://localhost:5678`, port redirigé depuis la VM Vagrant).
- Un classeur Google Sheets et un bot Telegram déjà connectés à n8n (voir [docs/n8n.md](docs/n8n.md)).

## Démarrage en local

```bash
npm install
cp .env.example .env        # puis renseigner N8N_WEBHOOK_URL et N8N_WEBHOOK_SECRET
npm run dev                 # site + fonctions sur http://localhost:5173
```

`npm run dev` lance Vite, qui sert aussi les fonctions de `api/` (même code qu'en production chez
Vercel) avec les variables du fichier `.env`. Aucun compte Vercel n'est nécessaire en local.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Site + fonctions en local (http://localhost:5173) |
| `npm run build` | Vérification TypeScript + build de production dans `dist/` |
| `npm run typecheck` | Vérification TypeScript seule |
| `npm test` | Tous les tests (Vitest) |
| `npx vitest run tests/validation.test.ts` | Un seul fichier de test |
| `npx vitest run -t "doublon"` | Les tests dont le nom contient un texte donné |
| `npm run build:n8n` | Regénère `n8n/bogneo-workflow.json` et les en-têtes Google Sheets |
| `npm run og-image` | Regénère `public/og-image.png` à partir de `public/og-image.svg` (Inkscape) |

## Variables d'environnement

| Variable | Obligatoire | Où | Description |
| --- | --- | --- | --- |
| `N8N_WEBHOOK_URL` | oui | `.env` (local), Vercel (production) | URL complète du webhook n8n |
| `N8N_WEBHOOK_SECRET` | oui | `.env` (local), Vercel (production) | Secret envoyé dans l'en-tête `X-Bogneo-Secret` ; identique au credential « Header Auth » de n8n |
| `N8N_TIMEOUT_MS` | non | idem | Délai d'attente maximal de n8n (défaut : 8000 ms) |

Aucune de ces variables n'est exposée au navigateur, et aucune ne doit porter le préfixe `VITE_`.
Générer un secret : `openssl rand -hex 32`.

## Modifier le questionnaire

Les questions ne doivent pas être modifiées sans l'accord du porteur du projet. Le cas échéant :

1. Modifier `shared/questionnaire.ts`.
2. `npm run build:n8n`, puis ré-importer le workflow dans n8n (ou recopier le nœud « Valider et normaliser »).
3. Mettre à jour la ligne d'en-têtes de la feuille Google Sheets avec `n8n/entetes-google-sheets.tsv`.
4. `npm test` : un test échoue si le workflow livré n'est plus aligné sur le schéma.

## Informations à compléter avant la mise en ligne

- `src/config/site.ts` : responsable du traitement, email de contact, base légale, durées de conservation,
  hébergement de n8n. Tant que `privacyValidated` vaut `false`, la page `/confidentialite` affiche un
  bandeau « Document provisoire ».
- `index.html` : URL absolues pour `og:image` et `og:url` une fois l'adresse Vercel connue.

## Documentation

- [docs/n8n.md](docs/n8n.md) — import du workflow, Google Sheets, Telegram, secret du webhook
- [docs/exposition-webhook.md](docs/exposition-webhook.md) — rendre le webhook accessible au site public
- [docs/deploiement-vercel.md](docs/deploiement-vercel.md) — déploiement sur `*.vercel.app`
- [docs/tests.md](docs/tests.md) — procédure de test complète
