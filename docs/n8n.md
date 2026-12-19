# Configuration de n8n

Le workflow est livré dans `n8n/bogneo-workflow.json`. Il est généré par `npm run build:n8n` : ne pas le
modifier à la main, car les modifications seraient perdues à la prochaine génération.

## Fonctionnement du workflow

```
Webhook Bogneo (POST, Header Auth)
  └─ Valider et normaliser (Code)
       └─ Données valides ?
            ├─ non → Répondre données invalides (400)
            └─ oui → Rechercher un doublon (Google Sheets, lecture)
                       ├─ erreur → Répondre échec Google Sheets (500)
                       └─ Déjà enregistrée ?
                            ├─ oui → Répondre déjà enregistrée (200, success: true)
                            └─ non → Préparer la ligne → Ajouter la ligne (Google Sheets, ajout)
                                                          ├─ erreur → Répondre échec Google Sheets (500)
                                                          └─ Notifier Telegram (continue en cas d'erreur)
                                                               └─ Répondre succès (200)
```

- **Secret** : le webhook utilise l'authentification « Header Auth ». Une requête sans le bon en-tête
  `X-Bogneo-Secret` reçoit une erreur 403 de n8n et n'exécute pas le reste du workflow.
- **Validation** : le nœud Code contient la même logique que le site et la Netlify Function
  (`shared/validation-core.js`). Il refuse les données invalides et transforme les identifiants techniques
  en libellés lisibles.
- **Google Sheets** : une seule opération d'écriture, `append`, qui ajoute toujours une nouvelle ligne et
  n'écrase jamais rien. Les valeurs sont écrites en mode `RAW` : un texte commençant par `=` n'est jamais
  interprété comme une formule. Les réponses multiples sont séparées par ` | `.
- **Telegram** : le nœud est configuré en « Continue (regular output) ». Si Telegram échoue, la ligne est
  déjà enregistrée et le site reçoit quand même `{"success": true}`. L'échec reste visible dans
  l'historique des exécutions de n8n. La notification ne contient ni nom, ni email, ni téléphone.
- **Réponse** : `{"success": true, "message": "Réponse enregistrée"}` n'est envoyée qu'après la réussite de
  l'ajout dans Google Sheets, ou si l'identifiant y figure déjà.
- **Historique des exécutions** : le workflow ne conserve pas les exécutions réussies
  (`saveDataSuccessExecution: none`), pour éviter de dupliquer des données personnelles dans n8n. Les
  exécutions en erreur restent conservées. Pour déboguer, activez temporairement la sauvegarde dans
  *Workflow settings*.

## 1. Préparer Google Sheets

1. Dans votre classeur, créez deux onglets :
   - `Réponses` pour les vraies participations ;
   - `Tests` pour les essais. Ne mélangez jamais les deux.
2. Dans chaque onglet, collez en ligne 1 le contenu de `n8n/entetes-google-sheets.tsv`. Ouvrez le fichier
   dans un éditeur, copiez la ligne entière et collez-la en A1 : les tabulations répartissent les 23
   en-têtes dans les colonnes.
3. Les en-têtes doivent rester **identiques**, accents et apostrophes compris : n8n associe les données aux
   colonnes par leur nom.

## 2. Créer le credential du secret

1. Générez un secret : `openssl rand -hex 32`.
2. Dans n8n, ouvrez **Credentials → Add credential → Header Auth** :
   - Name : `X-Bogneo-Secret`
   - Value : le secret généré
   - Nommez le credential, par exemple « Bogneo – secret webhook ».
3. Mettez la même valeur dans `N8N_WEBHOOK_SECRET`, dans `.env` en local et dans Netlify en production.

## 3. Importer le workflow

1. Dans n8n : **Workflows → Add workflow → … → Import from File**, puis choisissez
   `n8n/bogneo-workflow.json`.
2. Configurez ensuite chaque nœud, car aucune valeur propre à votre instance n'est fournie dans le
   fichier :

| Nœud | À renseigner |
| --- | --- |
| Webhook Bogneo | Credential « Header Auth » créé à l'étape 2 |
| Rechercher un doublon | Credential Google Sheets ; document (URL du classeur) ; onglet (`Tests` pendant les essais) |
| Ajouter la ligne | Même credential, même document, **même onglet** que le nœud précédent |
| Notifier Telegram | Credential Telegram existant ; **Chat ID** du destinataire |

3. Enregistrez. Le workflow est importé **désactivé**.

### Credential Google Sheets

Réutilisez le credential Google déjà présent dans n8n s'il fonctionne. Sinon, suivez la documentation
officielle de n8n sur les credentials Google : https://docs.n8n.io/integrations/builtin/credentials/google/

### Telegram

- Réutilisez le credential Telegram existant ; il n'est pas nécessaire de créer un nouveau bot.
- Le **Chat ID** correspond à la personne ou au groupe qui reçoit les notifications. Pour le trouver,
  envoyez un message au bot, puis consultez `https://api.telegram.org/bot<TOKEN>/getUpdates` : la valeur
  se trouve dans `message.chat.id`. Ne partagez pas cette URL, car elle contient le token.
- Testez avec le bouton *Execute step* du nœud.

## 4. URL du webhook

| Mode | URL (n8n en local) | Condition |
| --- | --- | --- |
| Test | `http://localhost:5678/webhook-test/bogneo-questionnaire` | Workflow ouvert, bouton *Listen for test event* actif ; ne fonctionne que pour un seul appel |
| Production | `http://localhost:5678/webhook/bogneo-questionnaire` | Workflow **activé** |

En local, `N8N_WEBHOOK_URL` peut pointer directement vers `http://localhost:5678/...` : la Netlify Function
tourne sur votre machine, et le port 5678 de la VM est redirigé vers l'hôte. Pour le site en production,
voir [exposition-webhook.md](exposition-webhook.md).

## 5. Vérification rapide avec curl

```bash
# Doit répondre 403 (secret absent)
curl -i -X POST http://localhost:5678/webhook/bogneo-questionnaire \
  -H 'Content-Type: application/json' -d '{}'

# Doit répondre 400 (secret correct, données invalides)
curl -i -X POST http://localhost:5678/webhook/bogneo-questionnaire \
  -H 'Content-Type: application/json' -H "X-Bogneo-Secret: $N8N_WEBHOOK_SECRET" -d '{}'
```

Pour une soumission complète de test, utilisez le site en local (voir [tests.md](tests.md)).
