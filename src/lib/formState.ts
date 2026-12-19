import { CONTACT_TRIGGER, QUESTIONS, conditionMet, type Choice, type Question } from "../../shared/questionnaire";
import type { SubmissionPayload } from "../../shared/validation";

export interface ContactState {
  fullName: string;
  company: string;
  email: string;
  phone: string;
}

export interface FormValues {
  answers: Record<string, string | string[]>;
  others: Record<string, string>;
  contact: ContactState;
  /** Champ piège anti-robots, invisible pour les humains. */
  website: string;
}

export const INITIAL_VALUES: FormValues = {
  answers: {},
  others: {},
  contact: { fullName: "", company: "", email: "", phone: "" },
  website: "",
};

/** Applique la sélection d'un choix multiple en respectant les choix exclusifs. */
export function toggleChoice(question: Question, current: string[], choiceId: string, checked: boolean): string[] {
  if (!checked) return current.filter((id) => id !== choiceId);
  const choice = question.choices?.find((c) => c.id === choiceId);
  if (choice?.exclusive) return [choiceId];
  const exclusiveIds = new Set(question.choices?.filter((c) => c.exclusive).map((c) => c.id));
  return [...current.filter((id) => !exclusiveIds.has(id)), choiceId];
}

export function isAnswered(question: Question, values: FormValues): boolean {
  const value = values.answers[question.id];
  if (question.type === "multiple") return Array.isArray(value) && value.length > 0;
  return typeof value === "string" && value.trim() !== "";
}

/** La personne a-t-elle accepté l'échange (question 10) ? Les coordonnées sont alors demandées. */
export function wantsContact(values: FormValues): boolean {
  return conditionMet(CONTACT_TRIGGER, values.answers);
}

/** La question est-elle affichée, compte tenu des réponses en cours ? */
export function isVisible(question: Question, values: FormValues): boolean {
  return conditionMet(question.showIf, values.answers);
}

export function visibleChoices(question: Question, values: FormValues): Choice[] {
  return (question.choices ?? []).filter((c) => conditionMet(c.showIf, values.answers));
}

export function questionLabel(question: Question, values: FormValues): string {
  return question.labelIf && conditionMet(question.labelIf.when, values.answers)
    ? question.labelIf.label
    : question.label;
}

export function requiredVisible(values: FormValues): Question[] {
  return QUESTIONS.filter((q) => q.required && isVisible(q, values));
}

export function countRequiredAnswered(values: FormValues): number {
  return requiredVisible(values).filter((q) => isAnswered(q, values)).length;
}

/** Construit le payload envoyé à /api/submit. Les coordonnées ne partent que si le recontact est accepté. */
export function toPayload(values: FormValues, submissionId: string): SubmissionPayload {
  const { contact } = values;
  // Les questions masquées et les choix devenus indisponibles ne sont pas envoyés.
  const answers: Record<string, string | string[]> = {};
  const others: Record<string, string> = {};
  for (const q of QUESTIONS) {
    if (!isVisible(q, values) || values.answers[q.id] === undefined) continue;
    const value = values.answers[q.id];
    const allowed = new Set(visibleChoices(q, values).map((c) => c.id));
    answers[q.id] = Array.isArray(value) ? value.filter((id) => allowed.has(id)) : value;
    if (values.others[q.id]) others[q.id] = values.others[q.id];
  }
  return {
    submissionId,
    answers,
    others,
    contact: wantsContact(values) ? { ...contact, optIn: true } : { optIn: false },
    website: values.website,
  };
}

/** Identifiant de soumission (UUID v4), conservé d'une tentative à l'autre. */
export function newSubmissionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
