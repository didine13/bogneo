/**
 * Source unique du questionnaire Bogneo.
 *
 * Utilisée par :
 *  - le formulaire React (affichage, validation côté navigateur) ;
 *  - la Netlify Function (validation côté serveur) ;
 *  - le générateur du workflow n8n (scripts/build-n8n-workflow.ts), qui
 *    embarque ce schéma dans le nœud de validation et définit les colonnes
 *    Google Sheets.
 *
 * Toute modification ici doit être suivie de `npm run build:n8n` puis d'une
 * ré-importation du workflow dans n8n (et d'une mise à jour des en-têtes de la
 * feuille). Version validée par le porteur du projet le 19/12/2026 : ne pas
 * ajouter ni modifier de question sans accord.
 */

export type QuestionType = "single" | "multiple" | "text";

/**
 * Condition d'affichage : visible si la réponse à `question` (question
 * précédente, à choix) contient l'un des identifiants `anyOf`.
 */
export interface Condition {
  question: string;
  anyOf: string[];
}

export interface Choice {
  id: string;
  label: string;
  /** Choix « Autre » : ouvre un champ « à préciser ». */
  other?: boolean;
  /** Choix exclusif (ex. « Aucune ») : incompatible avec les autres. */
  exclusive?: boolean;
  /** Choix proposé seulement si la condition est remplie. */
  showIf?: Condition;
}

export interface Question {
  /** Identifiant technique stable, utilisé dans le payload. */
  id: string;
  /** Numéro affiché (« 4 », « 4 bis »…). */
  number: string;
  label: string;
  /** Intitulé de remplacement lorsque la condition est remplie. */
  labelIf?: { when: Condition; label: string };
  type: QuestionType;
  /** Obligatoire lorsque la question est affichée. */
  required: boolean;
  /** Question affichée seulement si la condition est remplie (sinon ignorée et vide dans Sheets). */
  showIf?: Condition;
  /** Indication affichée sous l'intitulé. */
  hint?: string;
  choices?: Choice[];
  /** Nombre maximal de réponses (questions à choix multiples). */
  maxSelections?: number;
  /** Longueur maximale pour les champs texte (réponse libre ou « Autre »). */
  maxLength?: number;
  /** Intitulé de la colonne Google Sheets. */
  column: string;
  /**
   * Si défini, la précision « Autre » est stockée dans cette colonne dédiée.
   * Sinon elle est intégrée à la cellule de la réponse : « Autre : … ».
   */
  otherColumn?: string;
}

export interface Section {
  id: string;
  letter: string;
  title: string;
  questions: Question[];
}

export const OTHER_MAX_LENGTH = 200;
export const FREE_TEXT_MAX_LENGTH = 1000;

/** Séparateur des réponses multiples dans une cellule Google Sheets. */
export const MULTI_SEPARATOR = " | ";

const MULTI_HINT = "Plusieurs réponses possibles.";

const USES_AI: Condition = { question: "q4", anyOf: ["oui-regulierement", "oui-parfois"] };
const NO_AI: Condition = { question: "q4", anyOf: ["non-interesse", "non"] };

export const SECTIONS: Section[] = [
  {
    id: "entreprise",
    letter: "A",
    title: "Votre entreprise",
    questions: [
      {
        id: "q1",
        number: "1",
        label: "Quel est votre métier ?",
        type: "multiple",
        required: true,
        hint: MULTI_HINT,
        column: "Métier",
        otherColumn: "Autre métier précisé",
        maxLength: OTHER_MAX_LENGTH,
        choices: [
          { id: "plomberie-chauffage", label: "Plomberie / Chauffage" },
          { id: "electricite", label: "Électricité" },
          { id: "renovation", label: "Rénovation" },
          { id: "menuiserie", label: "Menuiserie" },
          { id: "couverture-toiture", label: "Couverture / Toiture" },
          { id: "maconnerie", label: "Maçonnerie" },
          { id: "peinture", label: "Peinture" },
          { id: "autre", label: "Autre", other: true },
        ],
      },
      {
        id: "q2",
        number: "2",
        label: "Quelle est la taille de votre entreprise ?",
        type: "single",
        required: true,
        column: "Taille de l'entreprise",
        choices: [
          { id: "seul", label: "Je travaille seul" },
          { id: "2-5", label: "2 à 5 personnes" },
          { id: "6-10", label: "6 à 10 personnes" },
          { id: "plus-10", label: "Plus de 10 personnes" },
        ],
      },
      {
        id: "q3",
        number: "3",
        label: "Avez-vous un site internet ?",
        type: "single",
        required: true,
        column: "Site internet",
        choices: [
          { id: "avec-formulaire", label: "Oui, avec un formulaire de contact ou de demande de devis" },
          { id: "sans-formulaire", label: "Oui, sans formulaire" },
          { id: "non-envisage", label: "Non, mais j'y pense" },
          { id: "non", label: "Non, je n'en ai pas besoin" },
        ],
      },
      {
        id: "q4",
        number: "4",
        label: "Utilisez-vous déjà l'intelligence artificielle dans votre activité ?",
        type: "single",
        required: true,
        hint: "Par exemple ChatGPT, ou un assistant intégré à l'un de vos logiciels.",
        column: "Utilisation de l'IA",
        choices: [
          { id: "oui-regulierement", label: "Oui, régulièrement" },
          { id: "oui-parfois", label: "Oui, de temps en temps" },
          { id: "non-interesse", label: "Non, mais cela m'intéresse" },
          { id: "non", label: "Non" },
        ],
      },
      {
        id: "q4a",
        number: "4 bis",
        label: "Pour quelles tâches utilisez-vous l'IA ?",
        type: "multiple",
        required: true,
        showIf: USES_AI,
        hint: MULTI_HINT,
        column: "Tâches réalisées avec l'IA",
        maxLength: OTHER_MAX_LENGTH,
        choices: [
          { id: "emails-messages", label: "Rédiger des emails ou messages" },
          { id: "devis", label: "Préparer des devis" },
          { id: "demandes-clients", label: "Répondre aux demandes clients" },
          { id: "contenu", label: "Créer du contenu (site, réseaux sociaux)" },
          { id: "administratif", label: "Administratif" },
          { id: "autre", label: "Autre", other: true },
        ],
      },
      {
        id: "q4b",
        number: "4 bis",
        label: "Qu'est-ce qui vous freine pour utiliser l'IA ?",
        type: "multiple",
        required: true,
        showIf: NO_AI,
        hint: MULTI_HINT,
        column: "Freins à l'utilisation de l'IA",
        choices: [
          { id: "par-ou-commencer", label: "Je ne sais pas par où commencer" },
          { id: "manque-temps", label: "Manque de temps pour m'y mettre" },
          { id: "fiabilite", label: "Doutes sur la fiabilité" },
          { id: "confidentialite", label: "Confidentialité des données" },
          { id: "cout", label: "Coût" },
          { id: "pas-utile", label: "Pas utile pour mon métier" },
        ],
      },
    ],
  },
  {
    id: "quotidien",
    letter: "B",
    title: "Votre quotidien",
    questions: [
      {
        id: "q5",
        number: "5",
        label: "Quelles tâches vous prennent le plus de temps ?",
        type: "multiple",
        required: true,
        maxSelections: 3,
        hint: "3 réponses maximum.",
        column: "Tâches chronophages",
        maxLength: OTHER_MAX_LENGTH,
        choices: [
          { id: "repondre-demandes", label: "Répondre aux demandes clients" },
          { id: "infos-avant-devis", label: "Obtenir les informations et photos avant un devis" },
          { id: "preparer-devis", label: "Préparer les devis" },
          { id: "relancer", label: "Relancer après un devis" },
          { id: "organiser-rdv", label: "Organiser les rendez-vous" },
          { id: "informer-avancement", label: "Informer les clients de l'avancement" },
          { id: "avis-clients", label: "Récolter les avis clients" },
          { id: "administratif", label: "Administratif" },
          { id: "autre", label: "Autre", other: true },
        ],
      },
      {
        id: "q6",
        number: "6",
        label: "Comment recevez-vous les nouvelles demandes de clients ?",
        type: "multiple",
        required: true,
        hint: MULTI_HINT,
        column: "Canaux de réception des demandes",
        maxLength: OTHER_MAX_LENGTH,
        choices: [
          { id: "telephone", label: "Téléphone" },
          { id: "email", label: "Email" },
          { id: "sms-whatsapp", label: "SMS / WhatsApp" },
          {
            id: "formulaire-site",
            label: "Formulaire de mon site internet",
            showIf: { question: "q3", anyOf: ["avec-formulaire"] },
          },
          { id: "plateformes", label: "Plateformes de mise en relation" },
          { id: "autre", label: "Autre", other: true },
        ],
      },
      {
        id: "q7",
        number: "7",
        label: "Comment récoltez-vous les avis de vos clients ?",
        type: "single",
        required: true,
        hint: "Par exemple des avis Google ou sur une plateforme, qui aident de nouveaux clients à vous choisir.",
        column: "Récolte des avis clients",
        choices: [
          { id: "systematiquement", label: "Je les demande après chaque chantier" },
          { id: "parfois", label: "Je les demande de temps en temps" },
          { id: "rarement-aimerais", label: "Rarement ou jamais, mais j'aimerais en avoir plus" },
          { id: "pas-priorite", label: "Ce n'est pas une priorité pour moi" },
        ],
      },
    ],
  },
  {
    id: "besoins",
    letter: "C",
    title: "Vos besoins",
    questions: [
      {
        id: "q8",
        number: "8",
        label: "Parmi les possibilités suivantes, lesquelles vous sembleraient les plus utiles ?",
        labelIf: {
          when: USES_AI,
          label:
            "Parmi les possibilités suivantes, lesquelles vous sembleraient les plus utiles, en complément de ce que vous utilisez déjà ?",
        },
        type: "multiple",
        required: true,
        hint: MULTI_HINT,
        column: "Solutions jugées utiles",
        choices: [
          { id: "centraliser-demandes", label: "Centraliser les demandes clients" },
          { id: "collecte-infos", label: "Faciliter la collecte des informations avant un devis" },
          { id: "suivre-devis", label: "Suivre les devis envoyés" },
          { id: "automatiser-relances", label: "Automatiser les relances" },
          { id: "avis-clients", label: "Récolter davantage d'avis clients" },
          { id: "informer-avancement", label: "Informer les clients de l'avancement" },
        ],
      },
      {
        id: "q9",
        number: "9",
        label:
          "Si vous pouviez simplifier une seule chose dans votre quotidien, laquelle choisiriez-vous ?",
        type: "text",
        required: false,
        hint: "Facultatif.",
        column: "Amélioration souhaitée",
        maxLength: FREE_TEXT_MAX_LENGTH,
      },
      {
        id: "q10",
        number: "10",
        label: "Seriez-vous intéressé par un échange pour identifier des pistes d'amélioration ?",
        type: "single",
        required: true,
        hint:
          "Bogneo se construit avec les professionnels du BTP : un échange court, sans engagement ni démarchage, pour parler de votre quotidien et des pistes qui pourraient vous faire gagner du temps.",
        column: "Intérêt pour un échange",
        choices: [
          { id: "oui-recontact", label: "Oui, je souhaite être recontacté" },
          { id: "oui-en-savoir-plus", label: "Oui, mais je souhaite d'abord en savoir plus" },
          { id: "non", label: "Non, pas pour le moment" },
        ],
      },
    ],
  },
];

export const QUESTIONS: Question[] = SECTIONS.flatMap((s) => s.questions);

/** Évalue une condition d'affichage à partir des réponses en cours. */
export function conditionMet(
  condition: Condition | undefined,
  answers: Record<string, string | string[] | undefined>,
): boolean {
  if (!condition) return true;
  const value = answers[condition.question];
  const selected = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return selected.some((id) => condition.anyOf.includes(id));
}

/**
 * Les coordonnées sont demandées (et enregistrées) uniquement si la personne
 * accepte l'échange proposé à la question 10.
 */
export const CONTACT_TRIGGER: Condition = { question: "q10", anyOf: ["oui-recontact", "oui-en-savoir-plus"] };

/** Champs résumés dans la notification Telegram (jamais de coordonnées). */
export const NOTIFICATION_FIELDS: Array<{ question: string; label: string }> = [
  { question: "q1", label: "Métier" },
  { question: "q2", label: "Taille" },
  { question: "q3", label: "Site internet" },
  { question: "q4", label: "IA" },
  { question: "q7", label: "Avis clients" },
  { question: "q10", label: "Échange souhaité" },
];

/** Coordonnées (affichées et enregistrées seulement si `CONTACT_TRIGGER` est rempli). */
export const CONTACT_FIELDS = {
  fullName: { label: "Nom et prénom", required: true, maxLength: 120, column: "Nom et prénom" },
  company: {
    label: "Nom de l'entreprise",
    required: false,
    maxLength: 120,
    column: "Nom de l'entreprise",
  },
  email: { label: "Adresse email", required: true, maxLength: 254, column: "Email" },
  phone: { label: "Téléphone", required: false, maxLength: 30, column: "Téléphone" },
} as const;

export type ContactField = keyof typeof CONTACT_FIELDS;

/** Ordre exact des colonnes de la feuille Google Sheets. */
export const SHEET_COLUMNS: string[] = [
  "Date et heure de réception",
  "Identifiant de soumission",
  ...QUESTIONS.flatMap((q) => (q.otherColumn ? [q.column, q.otherColumn] : [q.column])),
  "Souhaite être recontacté",
  CONTACT_FIELDS.fullName.column,
  CONTACT_FIELDS.company.column,
  CONTACT_FIELDS.email.column,
  CONTACT_FIELDS.phone.column,
];
