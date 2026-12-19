/**
 * Informations éditoriales et juridiques configurables.
 *
 * Les valeurs `null` sont des informations NON FOURNIES : elles s'affichent
 * sur le site sous la forme « [À compléter : …] » et un bandeau signale que la
 * politique de confidentialité n'est pas finalisée. Ne jamais les remplacer par
 * des valeurs inventées : elles doivent être fournies par le porteur du projet.
 */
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
   * le 20/12/2026 sur https://vercel.com/legal/privacy-notice et
   * https://vercel.com/legal/terms ; Vercel ne publie pas de numéro de téléphone.
   */
  siteHost: { name: string; shortName: string; address: string; contact: string; privacyUrl: string };
  // Les autres prestataires ne sont volontairement pas nommés sur le site (destinataires
  // présentés par catégories, RGPD art. 13) : leur liste est fournie sur demande.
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
    name: "Vercel Inc.",
    shortName: "Vercel",
    address: "440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis",
    contact: "privacy@vercel.com",
    privacyUrl: "https://vercel.com/legal/privacy-notice",
  },
  privacyLastUpdate: __LEGAL_LAST_UPDATE__,
  privacyValidated: true,
  privacyPolicyPath: "/confidentialite",
};
