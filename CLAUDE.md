# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Nature du projet

Bogneo est une **landing page de validation de marché** (pas une vitrine commerciale) destinée aux artisans / TPE du BTP : présenter le projet exploratoire et collecter un questionnaire + coordonnées facultatives. Le questionnaire initial (15 questions A–F) a été remplacé le 19/12/2026, à la demande de l'utilisateur, par une version courte (sections A–C : q1–q8 + 4 bis conditionnelle, q7 dédiée à la récolte des avis clients — besoin jugé essentiel par l'utilisatrice, à garder bien visible —, q9 question libre facultative, q10 « échange pour identifier des pistes d'amélioration » qui remplace l'intérêt et le bloc de recontact) qui tient compte de l'usage de l'IA et de la présence d'un site internet.

Contraintes non négociables :
- La société n'existe pas : aucun tarif, client, témoignage, statistique, partenaire, SIRET, adresse ou statut juridique. Rien ne doit paraître achetable ou disponible.
- Textes (hero, sections, confirmation) repris mot pour mot du cahier des charges ; questions = version validée dans `shared/questionnaire.ts`. **Ne pas ajouter/modifier de question sans accord explicite.**
- Ne jamais inventer d'URL, identifiant, secret, credential, chat ID Telegram, ID de classeur Google, contenu juridique ou configuration réseau : demander. Les infos juridiques manquantes sont des `null` dans `src/config/site.ts`, rendus « [À compléter : …] ».
- Aucune dépense, publication, déploiement ou action destructive sans accord.
- L'utilisateur communique en français : code commenté, docs et textes du site en français.

## Commandes

Node 22 est installé via nvm (`~/.nvm`, sans sudo). Dans un shell non interactif, `node` n'est pas dans le PATH : préfixer avec `export PATH="$HOME/.nvm/versions/node/v22.24.0/bin:$PATH";`.

```bash
npm run dev          # Vite + fonctions api/ (plugin localApi de vite.config.ts) sur http://localhost:5173, lit .env
npm run build        # tsc -b + vite build → dist/
npm test             # Vitest (tests/*.test.ts)
npx vitest run tests/validation.test.ts      # un fichier
npx vitest run -t "doublon"                  # un test par nom
npm run build:n8n    # régénère n8n/bogneo-workflow.json + n8n/entetes-google-sheets.tsv
npm run og-image     # public/og-image.svg → png (Inkscape ; sur cette machine, lancer avec `env -i PATH=/usr/bin:/bin HOME=<scratch>` sinon crash GSettings)
```

## Architecture

```
Navigateur → POST /api/submit → api/submit.ts (fonction Vercel) → webhook n8n (en-tête X-Bogneo-Secret)
          → Google Sheets (append) → Telegram (sans données perso) → réponse HTTP
```

**Source unique dans `shared/`** — c'est le point à comprendre avant toute modification :
- `shared/questionnaire.ts` : questions, choix (ids stables, `other`, `exclusive`, `showIf`), conditions d'affichage (`showIf`, `labelIf`), `maxSelections`, colonnes Sheets (`SHEET_COLUMNS`), champs de la notification Telegram (`NOTIFICATION_FIELDS`). Une question ou un choix masqué est ignoré par la validation (cellule vide), jamais en erreur ; une condition ne peut viser qu'une question précédente.
- `shared/validation-core.js` : validation + normalisation + construction de la ligne Sheets + texte Telegram, en **JS pur sans import**, car `scripts/build-n8n-workflow.ts` copie son contenu tel quel dans le nœud Code n8n. Garder la ligne `export { ... };` en dernière ligne. Types dans `validation-core.d.ts`, wrapper typé dans `shared/validation.ts`.
- Le même code valide donc dans le navigateur, la Function et n8n. Après toute modification de `shared/`, lancer `npm run build:n8n` ; `tests/n8n-workflow.test.ts` échoue si le JSON livré n'est plus aligné.
- `n8n/bogneo-workflow.json` est **généré** : ne pas l'éditer à la main. Il ne contient volontairement aucune valeur d'instance. Si `n8n/instance.local.json` existe (ignoré par Git : `sheetUrl`, `sheetTab`, `telegramChatId`), le générateur produit aussi `n8n/bogneo-workflow.local.json` pré-rempli. Les credentials se sélectionnent toujours dans n8n après import.

Invariants de la chaîne :
- Sécurité de `/api/submit` (ordre) : plafond IP (`server/rate-limit.ts`, IP lue dans `x-real-ip` fixé par Vercel, + 1 règle de limitation du pare-feu Vercel créée dans le tableau de bord = maximum de l'offre Hobby) → taille/JSON → champ piège → jeton anti-robots signé (`server/form-token.ts`, délivré par `/api/form-token`, clé dérivée de `N8N_WEBHOOK_SECRET`, âge 8 s–24 h) → validation → transmission via `toForwardPayload` (seuls les champs attendus + `schemaVersion`). Le Code n8n refuse (`_schema`) un envoi d'une autre version du questionnaire : après tout changement de `shared/`, réimporter le workflow.
- Formules : `neutralizeFormula` préfixe d'une apostrophe toute cellule saisie librement commençant par = + - @ ; `cleanText` retire caractères invisibles / bidi. Sheets en `appendOrUpdate` sur « Identifiant de soumission » (aucun doublon même en cas d'envois simultanés).
- Hébergement Vercel (depuis le 20/12/2026, à la place de Netlify) : chaque fichier de `api/` est une fonction publique (exports `GET`/`POST` Web standard) ; le code partagé va dans `server/` ou `shared/`, jamais dans `api/`. Vercel exécute ces fichiers en **modules ES natifs sans bundler** : tout import relatif atteignable depuis `api/` (y compris dans `shared/validation.ts`) doit porter l'extension `.js`, sinon la fonction plante en production (404/500) alors que Vite et Vitest fonctionnent. En local, `npm run dev` sert `api/` via `server.ssrLoadModule` (l'état en mémoire y persiste entre appels).
- Le navigateur n'appelle jamais n8n ; `N8N_WEBHOOK_URL` / `N8N_WEBHOOK_SECRET` n'existent que côté Function (jamais de préfixe `VITE_`).
- Succès affiché seulement si la Function renvoie `success: true`, elle-même seulement si n8n répond `success: true` après l'append Sheets. Telegram est en `continueRegularOutput` : son échec ne transforme pas un enregistrement réussi en erreur.
- Anti-doublon : `submissionId` (UUID) généré côté client à la première tentative et réutilisé aux suivantes ; verrou `inFlight` dans la Function (409) ; n8n cherche l'id dans la feuille avant d'écrire (succès sans réécrire s'il existe), puis écrit en `appendOrUpdate` ; après un délai dépassé (504), le client bloque le réessai 15 s.
- Payload : `answers` (single → string, multiple → string[], text → string), `others` (précision « Autre » par question), `contact` (le recontact découle **uniquement** de la réponse à q10 via `CONTACT_TRIGGER` / `schema.contactIf` : un des deux « Oui » déplie les coordonnées ; `contact.optIn` envoyé par le client est ignoré), `website` (champ piège). Clés d'erreur : `q3`, `q3-other`, `contact.email`, `_form`.
- Précision « Autre » : colonne dédiée uniquement pour la Q1 (`otherColumn`), sinon intégrée à la cellule (`Autre : …`). Séparateur multi-réponses : ` | `. Sheets écrit en `RAW`.

Page d'accueil : Hero → « Qui suis-je » (`About.tsx`, demandé le 20/12/2026) → Constat → Relation client → Questionnaire. « Qui suis-je » : **prénom seul (« Elodine »), jamais le nom de famille**, ni photo ni initiales ; conseil en automatisation et IA, solutions d'automatisation sur mesure qui transforment les processus ; **la récolte d'avis clients** est citée dans le texte sous la phrase d'accroche, comme une préoccupation possible des professionnels du BTP (pas comme une offre, pas dans un encadré à part : refusé par l'utilisatrice) ; n'y ajouter ni client, ni chiffre, ni diplôme ; textes en « je » neutres en genre. Le nom complet reste uniquement dans les mentions légales (`SITE.dataController`). **Ne pas modifier le pied de page ni les mentions légales sans demande explicite.** Questionnaire sur une seule page : l'utilisatrice a refusé l'affichage par étapes (Suivant/Précédent). Sur téléphone (≤ 600 px) : illustration du hero masquée, sections et réponses compactées, réponses courtes (≤ 22 caractères) sur deux colonnes (`choices--compact`), textes de la démarche masqués (titres seuls).

Front : React 19 + Vite, CSS pur (`src/styles/index.css`, variables de charte), polices auto-hébergées via `@fontsource-variable`. Pas de routeur : `App.tsx` affiche `PrivacyPage` si le chemin est `/confidentialite` (réécriture dans `vercel.json`). CSP stricte injectée en `<meta>` au build seulement (`vite.config.ts`) — le serveur de dev Vite a besoin de scripts inline. Aucune ressource externe.

## Charte graphique (stricte)

Bleu profond `#202B46` (structurant), menthe `#7AE0C3` (accents/interactions), violet `#A6A1F8` (secondaire), gris perle `#F2F4F8`, blanc. Manrope (titres), Inter (texte). Interdits : orange+noir, jaune chantier, casques/marteaux/maisons/engins, robots/cerveaux, circuits, dégradés multicolores, photos de chantier, look template SaaS. Logo : B formé de deux boucles reliées par un nœud violet (`src/components/Logo.tsx`, `public/favicon.svg`, `public/og-image.svg`).

## Infrastructure de l'utilisateur

- n8n en Docker dans la VM Vagrant `../automation_noesia` (port 5678 redirigé vers l'hôte). En local, `N8N_WEBHOOK_URL` pointe directement sur `http://localhost:5678/webhook(-test)/bogneo-questionnaire`.
- ngrok ne sert **qu'aux tests** et sera remplacé avant la production (solution à choisir avec l'utilisatrice). Exposition actuelle : **ngrok domaine statique** + traffic policy n'autorisant que `POST /webhook/bogneo-questionnaire` (voir `docs/exposition-webhook.md`). Pas encore configuré.
- Classeur Google Sheets et chat ID Telegram : dans `n8n/instance.local.json` (onglet `Tests` pour les essais, `Réponses` pour la production). Credential Telegram n8n : « Telegram account ». Nom du credential Google : non communiqué.
- `.env` local créé (secret généré, `chmod 600`) ; le credential Header Auth n8n doit contenir la même valeur. `N8N_WEBHOOK_URL` pointe sur le domaine ngrok de l'utilisateur. La Function (`webhookCandidates`) essaie toujours `/webhook/` puis, sur 404 uniquement (rien n'a été écrit), `/webhook-test/`, avec un avertissement « workflow non activé » dans le journal : l'utilisatrice n'a pas à changer l'URL entre test et production.
- Avant toute mise en ligne, le tunnel ngrok doit être restreint à `POST /webhook/bogneo-questionnaire` (traffic policy de `docs/exposition-webhook.md`) : l'interface n8n ne doit pas être joignable depuis Internet.
- Dépôt GitHub public : `didine13/bogneo` (branche `main`). Ne jamais y versionner `.env` ni `*.local.json` (ID du classeur, chat ID). Site déployé par l'utilisatrice sur Vercel (offre Hobby, import du dépôt GitHub : un push sur `main` redéploie). Variables `N8N_WEBHOOK_URL` / `N8N_WEBHOOK_SECRET` dans Vercel ; toute modification exige un redéploiement.
- Ne rien lire ni copier depuis `../automation_noesia` hormis la configuration Vagrant/Docker de n8n.

## Mentions légales

**Règles** : ne pas révéler l'architecture technique sur le site — les destinataires sont présentés **par catégories** (RGPD art. 13), sans nommer n8n, Google Sheets, Telegram ni le tunnel ; la liste des prestataires est fournie sur demande. Seul l'hébergeur (obligation LCEN) est nommé, avec un lien vers sa politique de confidentialité (`SITE.siteHost.privacyUrl`) : tout service tiers *nommé* doit avoir ce lien, vérifié avant ajout. Texte validé par l'utilisatrice le 19/12/2026 (`privacyValidated: true`).

Page unique `/confidentialite` (mentions légales + confidentialité). Date de mise à jour automatique (`__LEGAL_LAST_UPDATE__`, `vite.config.ts` : dernier commit Git touchant les sources légales, sinon leur date de modification). Base légale : consentement (art. 6.1.a RGPD), validée par l'utilisatrice ; les coordonnées ne servent pas à de la prospection commerciale (si cela change, revoir la base légale et les textes). Coordonnées : `fullName` (« Nom et prénom »), email, entreprise, téléphone. Hébergeur du site : Vercel Inc. (`SITE.siteHost`, relevé sur vercel.com/legal/privacy-notice et /legal/terms le 20/12/2026, pas de téléphone publié). n8n est auto-hébergé par l'utilisateur : **si n8n passe un jour chez un hébergeur (VPS, n8n Cloud…), rappeler à l'utilisateur de mettre à jour la page légale** (catégorie de destinataire / transferts).
