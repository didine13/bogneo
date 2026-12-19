import type { Condition, ContactField, Question } from "./questionnaire";

export interface ValidationSchema {
  questions: Question[];
  contact: Record<ContactField, { label: string; required: boolean; maxLength: number; column: string }>;
  separator: string;
  /** Condition qui déclenche la demande de coordonnées. */
  contactIf: Condition;
  /** Réponses résumées dans la notification Telegram. */
  notification: Array<{ question: string; label: string }>;
}

/** Données d'une soumission validée et normalisée. */
export interface NormalizedSubmission {
  submissionId: string;
  /** Pour les questions à choix : liste d'identifiants (dans l'ordre du questionnaire). Pour les champs texte : texte. */
  answers: Record<string, string[] | string>;
  /** Précisions « Autre », par identifiant de question. */
  others: Record<string, string>;
  contact: {
    optIn: boolean;
    fullName: string;
    company: string;
    email: string;
    phone: string;
  };
}

export type ValidationResult =
  | { ok: true; data: NormalizedSubmission }
  | { ok: false; errors: Record<string, string> };

export function validateSubmission(input: unknown, schema: ValidationSchema): ValidationResult;
export function buildSheetRow(
  data: NormalizedSubmission,
  schema: ValidationSchema,
  receivedAt?: Date,
): Record<string, string>;
export function buildNotification(row: Record<string, string>, schema: ValidationSchema): string;
export function schemaFingerprint(schema: ValidationSchema): string;
/** Champs à transmettre à n8n, reconstruits depuis une soumission validée. */
export function toForwardPayload(
  data: NormalizedSubmission,
  schema: ValidationSchema,
): {
  submissionId: string;
  answers: Record<string, string | string[]>;
  others: Record<string, string>;
  contact: { optIn: boolean; fullName?: string; company?: string; email?: string; phone?: string };
};
