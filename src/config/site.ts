/**
 * Informations éditoriales et juridiques configurables.
 *
 * Les valeurs `null` sont des informations NON FOURNIES : elles s'affichent
 * sur le site sous la forme « [À compléter : …] » et un bandeau signale que la
 * politique de confidentialité n'est pas finalisée. Ne jamais les remplacer par
 * des valeurs inventées : elles doivent être fournies par le porteur du projet.
 */
/**
 * Service tiers cité dans la politique de confidentialité. Règle : chaque
 * service tiers mentionné doit avoir un lien vers SA politique de confidentialité
 * (adresses vérifiées le 19/12/2026).
 */
export interface ThirdParty {
  name: string;
  /** Rôle dans le traitement, tel qu'affiché (commence par une minuscule). */
  role: string;
  privacyUrl: string;
}

// ⚠️ Partie technique : ne rien saisir ici. Vos textes se mettent plus bas, dans `SITE`.
export interface SiteConfig {
  /** Personne ou structure responsable du traitement des données. */
  dataController: string | null;
  /** Adresse email de contact pour les questions et l'exercice des droits. */
  contactEmail: string | null;
  /** Durée de conservation des réponses au questionnaire. */
  answersRetention: string | null;
  /** Durée de conservation des coordonnées (personnes ayant demandé à être recontactées). */
  contactRetention: string | null;
  /** Base légale du traitement, telle que validée par le responsable. */
  legalBasis: string | null;
  /**
   * Hébergeur du site (mention obligatoire, LCEN art. 6). Coordonnées relevées
   * le 19/12/2026 sur https://www.netlify.com/legal/terms-of-use/ ; Netlify ne
   * publie pas de numéro de téléphone.
   */
  siteHost: { name: string; address: string; contact: string; privacyUrl: string };
  /** Services tiers qui reçoivent ou transportent des données (avec lien vers leur politique). */
  thirdParties: ThirdParty[];
  /** Lieu d'hébergement de l'instance n8n (outil d'automatisation). */
  n8nHosting: string | null;
  /** Date de dernière mise à jour des mentions légales : calculée automatiquement (vite.config.ts). */
  privacyLastUpdate: string | null;
  /**
   * La politique a-t-elle été relue et validée par le responsable du traitement ?
   * Tant que `false`, un bandeau « document provisoire » est affiché.
   */
  privacyValidated: boolean;
  /** Chemin ou URL de la politique de confidentialité. */
  privacyPolicyPath: string;
}

// ✏️ Vos informations : remplacez `null` par un texte entre guillemets, ex. "mon texte".
export const SITE: SiteConfig = {
  dataController: "Elodine MBOGNE",
  contactEmail: "artantous@gmail.com",
  answersRetention: "jusqu'à 12 mois après leur collecte, puis suppression ou anonymisation",
  contactRetention: "jusqu'à 3 ans après la collecte ou le dernier contact actif de votre part",
  legalBasis:
    "Votre consentement (article 6.1.a du RGPD) : vous répondez librement au questionnaire et vous choisissez vous-même d'accepter ou non un échange, et donc de laisser vos coordonnées. Vous pouvez retirer votre consentement à tout moment en écrivant à artantous@gmail.com, sans que cela remette en cause les traitements déjà effectués.",
  siteHost: {
    name: "Netlify, Inc.",
    address: "101 2nd Street, San Francisco, CA 94105, États-Unis",
    contact: "support@netlify.com",
    privacyUrl: "https://www.netlify.com/privacy/",
  },
  thirdParties: [
    {
      name: "Netlify, Inc. (États-Unis)",
      role: "hébergement du site et transmission des réponses",
      privacyUrl: "https://www.netlify.com/privacy/",
    },
    {
      name: "ngrok, Inc. (États-Unis)",
      role: "tunnel sécurisé qui achemine les réponses jusqu'à l'outil d'automatisation",
      privacyUrl: "https://ngrok.com/privacy",
    },
    {
      name: "Google (Google Sheets)",
      role: "stockage des réponses",
      privacyUrl: "https://policies.google.com/privacy?hl=fr",
    },
    {
      name: "Telegram",
      role: "simple notification interne d'une nouvelle participation, sans aucune coordonnée personnelle",
      privacyUrl: "https://telegram.org/privacy",
    },
  ],
  // Instance auto-hébergée (pas de prestataire). À compléter si n8n passe chez un hébergeur.
  n8nHosting: "instance installée et administrée par le responsable du traitement, sans hébergeur tiers",
  privacyLastUpdate: __LEGAL_LAST_UPDATE__,
  privacyValidated: true,
  privacyPolicyPath: "/confidentialite",
};
