# Procédure de test

Toutes les données de test doivent être **fictives et identifiables** : préfixe `[TEST]` dans les champs
texte, et adresses `@exemple.fr`. Pendant les tests, les deux nœuds Google Sheets pointent vers l'onglet
**`Tests`**. Ne repassez sur `Réponses` qu'une fois la procédure validée.

## 1. Tests automatisés

```bash
npm test
```

Ils couvrent :

- **Validation partagée** : questions obligatoires, choix inconnus, choix exclusifs, réponse « Autre »,
  longueurs maximales, coordonnées avec ou sans demande de recontact, champ piège anti-robots, format des
  lignes Google Sheets, notification sans données personnelles.
- **Fonction Vercel** : méthode et type de contenu, JSON invalide, taille, configuration manquante,
  secret refusé (403 → 502), Google Sheets en échec, n8n injoignable (502), délai dépassé (504), doubles
  envois simultanés (409), succès uniquement si n8n confirme.
- **Workflow n8n** : en-têtes et code de validation à jour, ajout seul, Telegram non bloquant, exécution
  du nœud de validation sur un exemple.

## 2. Chaîne complète en local

Prérequis : workflow importé et configuré avec l'onglet `Tests` ([n8n.md](n8n.md)), `.env` renseigné.

1. Activez le workflow, ou utilisez l'URL `webhook-test` avec *Listen for test event*.
2. Lancez `npm run dev`, puis ouvrez http://localhost:5173.

| # | Scénario | Résultat attendu |
| --- | --- | --- |
| 1 | Soumission valide, question 10 **« Non, pas pour le moment »** | Message de remerciement ; 1 ligne dans `Tests`, « Souhaite être recontacté » = Non, coordonnées vides ; notification Telegram sans coordonnées |
| 2 | Soumission valide, question 10 **« Oui… »** (nom et prénom + email) | Remerciement + « Nous reviendrons vers vous prochainement pour organiser cet échange. » ; ligne avec nom, prénom et email ; Telegram : « Souhaite être recontacté : Oui », sans nom ni email |
| 3 | « Suivant » sans rien remplir | Récapitulatif des erreurs de l'étape en cours seulement, message sous chaque question ; on reste sur l'étape ; aucune requête réseau |
| 3 bis | « Précédent », puis navigation latérale (ordinateur) entre les étapes | Les réponses déjà saisies sont conservées ; le focus va au titre de l'étape |
| 4 | Plusieurs choix à la question 1 + « Autre » précisé | Cellule « Métier » = `Plomberie / Chauffage \| Autre`, précision dans « Autre métier précisé » |
| 5 | « Autre » précisé à la question 6 | Cellule = `… \| Autre : <précision>` |
| 6 | Question 4 : « Oui » puis « Non » | La question 4 bis passe de « Pour quelles tâches… » à « Qu'est-ce qui vous freine… » ; une seule des deux colonnes IA est remplie ; l'intitulé de la question 8 change |
| 6 bis | Question 3 « avec formulaire » puis « Non » | Le choix « Formulaire de mon site internet » apparaît puis disparaît à la question 6 |
| 6 ter | Question 5 : cocher 3 réponses | Les autres choix sont grisés |
| 7 | Question 10 « Oui… », email invalide | Erreur sous le champ email ; réponses conservées |
| 8 | Question 10 « Oui… » puis « Non, pas pour le moment » | Champs masqués ; envoi possible sans coordonnées |
| 9 | Double clic rapide sur « Envoyer » | Une seule ligne créée |
| 10 | Workflow désactivé (ou n8n arrêté) | Message d'erreur, réponses conservées, bouton « Réessayer l'envoi » ; aucune ligne |
| 11 | Réactiver puis cliquer « Réessayer l'envoi » | Remerciement ; une seule ligne |
| 12 | Secret erroné dans `.env` (pris en compte au prochain envoi) | Message d'erreur ; journal de la Function : « refusée par n8n (403) » |
| 13 | Chat ID Telegram volontairement faux | Remerciement quand même ; la ligne est créée ; exécution n8n marquée en erreur sur Telegram uniquement |
| 14 | Mode hors ligne (DevTools → Network → Offline) | Message « Vous semblez hors connexion… », réponses conservées |
| 15 | Google Sheets inaccessible (ex. onglet renommé) | Message d'erreur ; aucune confirmation affichée |
| 16 | Remplir et envoyer en moins de 8 s (ex. formulaire pré-rempli par une extension) | « Votre envoi a été trop rapide… », bouton « Réessayer dans 8 s » |
| 17 | Réponse libre `=HYPERLINK("http://x")` | Cellule `'=HYPERLINK(…)` : affichée comme du texte, jamais exécutée |
| 18 | Workflow n8n d'une ancienne version | Message d'erreur ; journal : « le workflow n8n n'est pas à jour » |

## 3. Vérifications visuelles et accessibilité

- Affichage en 360 px, 768 px, 1280 px et plus (DevTools → mode responsive).
- Navigation au clavier uniquement : lien d'évitement, focus visible, cases et boutons radio,
  récapitulatif d'erreurs (les liens amènent au champ concerné).
- Lecteur d'écran : chaque question est annoncée avec son numéro et « obligatoire » ; les erreurs sont
  reliées aux champs.
- Animations désactivées avec `prefers-reduced-motion`.
- Lighthouse (Chrome DevTools) sur le build : `npm run build && npm run preview`, ou sur le
  déploiement de prévisualisation. Objectifs : Performance, Accessibilité, Bonnes pratiques et SEO ≥ 90.
- SEO : titre, description, Open Graph (vérifier avec l'outil de débogage de partage d'un réseau social
  une fois l'URL publique connue).

## 4. Tests en production (après déploiement)

1. Tunnel actif et vérifié ([exposition-webhook.md](exposition-webhook.md)), workflow **activé**,
   onglet `Tests`.
2. Sur l'URL Vercel, rejouez les scénarios 1, 2, 3, 9 et 10.
3. Consultez les journaux de la fonction dans Vercel (*Project → Logs*) : aucune donnée personnelle
   n'y figure, seulement l'identifiant de soumission et le statut.
4. Supprimez les lignes de test, passez les deux nœuds Google Sheets sur l'onglet `Réponses`, enregistrez,
   puis faites **une** dernière soumission `[TEST]` et supprimez-la.

Le projet n'est considéré comme opérationnel qu'une fois les scénarios 1 et 2 validés de bout en bout,
avec les lignes effectivement présentes dans Google Sheets.
