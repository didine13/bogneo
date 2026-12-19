# Rendre le webhook accessible au site public

n8n tourne dans Docker, dans une VM Vagrant, sur votre poste. Le site en production s'exécute chez Netlify :
la Netlify Function doit donc joindre le webhook par **une URL HTTPS publique**. En local, ce n'est pas
nécessaire (voir [n8n.md](n8n.md)).

Objectifs :

- exposer **uniquement** le chemin du webhook, jamais l'éditeur n8n (`/`, `/signin`, `/rest/...`) ;
- utiliser une URL **stable**, qui ne change pas à chaque redémarrage ;
- garder le secret `X-Bogneo-Secret` comme protection supplémentaire.

> Limite à connaître : le site ne peut enregistrer des réponses que lorsque le poste, la VM, n8n et le
> tunnel sont allumés. Sinon, la Function renvoie une erreur et le visiteur voit un message d'échec, sans
> fausse confirmation. Ses réponses restent dans le formulaire pour qu'il puisse réessayer.

## Option retenue : ngrok avec domaine statique

ngrok est simple à mettre en place et vous le connaissez déjà. L'offre gratuite fournit un domaine
statique, rattaché à votre compte, qui ne change pas entre deux redémarrages.

Les conditions de l'offre gratuite (domaine, quotas, fonctionnalités) peuvent changer : vérifiez-les dans
votre tableau de bord ngrok avant de vous y fier.

### Mise en place (dans la VM, là où tourne n8n)

1. Installez l'agent ngrok dans la VM en suivant la documentation officielle de ngrok.
2. Ajoutez votre authtoken, visible dans le tableau de bord ngrok : `ngrok config add-authtoken <TOKEN>`.
3. Relevez votre domaine statique dans le tableau de bord (section *Domains*).
4. Créez une *traffic policy* qui n'autorise que `POST /webhook/bogneo-questionnaire` et refuse tout le
   reste, par exemple `bogneo-policy.yml` :

   ```yaml
   on_http_request:
     - expressions:
         - "!(req.method == 'POST' && req.url.path == '/webhook/bogneo-questionnaire')"
       actions:
         - type: deny
           config:
             status_code: 404
   ```

   Vérifiez la syntaxe dans la documentation « Traffic Policy » de ngrok, ainsi que la disponibilité de
   cette fonction dans votre offre. **Sans ce filtrage, l'éditeur n8n serait exposé sur Internet** : dans ce
   cas, n'utilisez pas ngrok.

5. Lancez le tunnel :

   ```bash
   ngrok http 5678 --url=https://<votre-domaine-statique> --traffic-policy-file=bogneo-policy.yml
   ```

6. Vérifiez, depuis une autre connexion si possible :
   - `https://<votre-domaine-statique>/` → **404** (l'éditeur n'est pas accessible) ;
   - `curl -i -X POST https://<votre-domaine-statique>/webhook/bogneo-questionnaire -H 'Content-Type: application/json' -d '{}'`
     → **403** (secret absent) ;
   - le même appel avec l'en-tête `X-Bogneo-Secret` → **400** (données vides).
7. Dans Netlify, définissez
   `N8N_WEBHOOK_URL=https://<votre-domaine-statique>/webhook/bogneo-questionnaire`.

Pour que le tunnel redémarre avec la VM, il peut être installé comme service (`ngrok service install`,
voir la documentation ngrok). Ne le faites qu'une fois la configuration validée.

## Alternatives

| Solution | Avantages | Inconvénients |
| --- | --- | --- |
| **ngrok** (retenu) | Simple, domaine statique gratuit, inspecteur de requêtes | Conditions de l'offre gratuite susceptibles d'évoluer |
| **Cloudflare Tunnel** | Gratuit, très stable, règles d'accès par chemin | Nécessite un nom de domaine géré par Cloudflare pour une URL fixe |
| **Tailscale Funnel** | Gratuit, URL fixe en `*.ts.net`, exposition d'un seul chemin | Nécessite un compte Tailscale et l'installation dans la VM ; plus long à configurer |
| Tunnels temporaires (ngrok ou Cloudflare sans compte) | Aucune configuration | L'URL change à chaque redémarrage : **ne convient pas** |
| Ouvrir un port sur la box | — | Expose le poste directement, IP souvent dynamique : **déconseillé** |

## Sécurité

- Le secret partagé reste obligatoire, même derrière le filtrage par chemin.
- Ne publiez jamais l'URL du webhook ni le secret : seule la Netlify Function les connaît.
- Changez le secret s'il a pu fuiter : mettez à jour le credential n8n **et** la variable Netlify, puis
  redéployez.
