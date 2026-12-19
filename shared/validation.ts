/**
 * Point d'entrée typé de la validation partagée (navigateur + fonction Vercel).
 * La logique elle-même vit dans validation-core.js (également copiée dans n8n).
 */
import { CONTACT_FIELDS, CONTACT_TRIGGER, MULTI_SEPARATOR, NOTIFICATION_FIELDS, QUESTIONS } from "./questionnaire.js";
import {
  buildNotification as buildNotificationCore,
  buildSheetRow as buildSheetRowCore,
  schemaFingerprint,
  toForwardPayload as toForwardPayloadCore,
  validateSubmission as validateCore,
  type NormalizedSubmission,
  type ValidationResult,
  type ValidationSchema,
} from "./validation-core.js";

export type { NormalizedSubmission, ValidationResult, ValidationSchema };

export const VALIDATION_SCHEMA: ValidationSchema = {
  questions: QUESTIONS,
  contact: CONTACT_FIELDS,
  separator: MULTI_SEPARATOR,
  notification: NOTIFICATION_FIELDS,
  contactIf: CONTACT_TRIGGER,
};

/** Données brutes envoyées par le formulaire. */
export interface SubmissionPayload {
  submissionId: string;
  answers: Record<string, string | string[]>;
  others: Record<string, string>;
  /** Coordonnées : prises en compte seulement si la réponse à la question 10 est un « Oui ». */
  contact: {
    optIn?: boolean;
    fullName?: string;
    company?: string;
    email?: string;
    phone?: string;
  };
  /** Champ piège anti-robots, doit rester vide. */
  website?: string;
  /** Jeton anti-robots signé, obtenu via GET /api/form-token au chargement du formulaire. */
  formToken?: string;
}

/** Réponse JSON renvoyée par /api/submit. */
export interface SubmitResponse {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
  /** Délai (secondes) à respecter avant un nouvel essai. */
  retryAfter?: number;
}

export function validateSubmission(input: unknown): ValidationResult {
  return validateCore(input, VALIDATION_SCHEMA);
}

export function buildSheetRow(data: NormalizedSubmission, receivedAt?: Date): Record<string, string> {
  return buildSheetRowCore(data, VALIDATION_SCHEMA, receivedAt);
}

export function buildNotification(row: Record<string, string>): string {
  return buildNotificationCore(row, VALIDATION_SCHEMA);
}

/** Version du questionnaire : transmise à n8n, qui refuse un envoi si son workflow n'est pas à jour. */
export const SCHEMA_VERSION = schemaFingerprint(VALIDATION_SCHEMA);

export function toForwardPayload(data: NormalizedSubmission) {
  return { ...toForwardPayloadCore(data, VALIDATION_SCHEMA), schemaVersion: SCHEMA_VERSION };
}
