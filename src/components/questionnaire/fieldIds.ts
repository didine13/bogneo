import { QUESTIONS } from "../../../shared/questionnaire";

/** Identifiant DOM du premier élément focalisable associé à une clé d'erreur. */
export function fieldIdForError(key: string): string {
  if (key.startsWith("contact.")) return `contact-${key.slice("contact.".length)}`;
  if (key.endsWith("-other")) return key;
  const question = QUESTIONS.find((q) => q.id === key);
  if (question?.choices?.length) return `${question.id}-${question.choices[0].id}`;
  return key;
}

export const errorId = (key: string) => `${key.replace(/\./g, "-")}-error`;
