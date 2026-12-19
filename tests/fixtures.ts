import type { SubmissionPayload } from "../shared/validation";

/** Participation fictive complète, clairement identifiable comme un test. */
/** Participation qui accepte l'échange (question 10) et laisse ses coordonnées. */
export function withContact(
  contact: SubmissionPayload["contact"],
  answer: "oui-recontact" | "oui-en-savoir-plus" = "oui-recontact",
): SubmissionPayload {
  const payload = validPayload({ contact });
  payload.answers.q10 = answer;
  return payload;
}

export function validPayload(overrides: Partial<SubmissionPayload> = {}): SubmissionPayload {
  return {
    submissionId: "0b6f1c2e-3d4a-4b5c-8d6e-7f8091a2b3c4",
    answers: {
      q1: ["plomberie-chauffage", "autre"],
      q2: "2-5",
      q3: "avec-formulaire",
      q4: "oui-parfois",
      q4a: ["emails-messages", "devis"],
      q5: ["preparer-devis", "relancer"],
      q6: ["telephone", "formulaire-site"],
      q7: "rarement-aimerais",
      q8: ["centraliser-demandes", "automatiser-relances"],
      q9: "[TEST] Ne plus perdre de demandes",
      q10: "non",
    },
    others: { q1: "[TEST] Carrelage" },
    contact: { optIn: false },
    website: "",
    ...overrides,
  };
}
