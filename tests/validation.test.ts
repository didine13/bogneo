import { describe, expect, it } from "vitest";
import { buildNotification, buildSheetRow, validateSubmission } from "../shared/validation";
import { SHEET_COLUMNS } from "../shared/questionnaire";
import { validPayload, withContact } from "./fixtures";

function expectErrors(input: unknown) {
  const result = validateSubmission(input);
  if (result.ok) throw new Error("La validation aurait dû échouer.");
  return result.errors;
}

describe("validateSubmission", () => {
  it("accepte une participation complète sans coordonnées", () => {
    const result = validateSubmission(validPayload());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.contact).toEqual({ optIn: false, fullName: "", company: "", email: "", phone: "" });
    }
  });

  it("signale chaque question obligatoire manquante", () => {
    const payload = validPayload();
    delete payload.answers.q2;
    payload.answers.q5 = [];
    const errors = expectErrors(payload);
    expect(errors.q2).toMatch(/choisir une réponse/);
    expect(errors.q5).toMatch(/au moins une réponse/);
  });

  it("laisse la question ouverte (q9) facultative", () => {
    const payload = validPayload();
    delete payload.answers.q9;
    expect(validateSubmission(payload).ok).toBe(true);
  });

  it("refuse un choix inconnu", () => {
    const payload = validPayload();
    payload.answers.q2 = "1000-personnes";
    expect(expectErrors(payload).q2).toBe("Réponse invalide.");
  });

  it("refuse un tableau pour une question à choix unique", () => {
    const payload = validPayload();
    payload.answers.q2 = ["2-5"];
    expect(expectErrors(payload).q2).toBe("Réponse invalide.");
  });

  it("limite le nombre de réponses (q5 : 3 maximum)", () => {
    const payload = validPayload();
    payload.answers.q5 = ["preparer-devis", "relancer", "organiser-rdv", "administratif"];
    expect(expectErrors(payload).q5).toMatch(/au maximum 3 réponses/);
  });

  it("exige la question 4 bis adaptée à l'usage de l'IA", () => {
    const payload = validPayload();
    delete payload.answers.q4a;
    expect(expectErrors(payload).q4a).toMatch(/au moins une réponse/);

    const sansIa = validPayload();
    sansIa.answers.q4 = "non";
    delete sansIa.answers.q4a;
    const errors = expectErrors(sansIa);
    expect(errors.q4b).toMatch(/au moins une réponse/);
    expect(errors.q4a).toBeUndefined();
  });

  it("ignore la réponse d'une question non affichée", () => {
    const payload = validPayload();
    payload.answers.q4 = "non";
    payload.answers.q4b = ["fiabilite"];
    // q4a reste dans le payload alors qu'elle n'est plus affichée.
    const result = validateSubmission(payload);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.answers.q4a).toEqual([]);
      expect(buildSheetRow(result.data)["Tâches réalisées avec l'IA"]).toBe("");
      expect(buildSheetRow(result.data)["Freins à l'utilisation de l'IA"]).toBe("Doutes sur la fiabilité");
    }
  });

  it("ignore le choix « Formulaire de mon site » sans site avec formulaire", () => {
    const payload = validPayload();
    payload.answers.q3 = "non";
    payload.answers.q6 = ["formulaire-site"];
    expect(expectErrors(payload).q6).toMatch(/au moins une réponse/);

    payload.answers.q6 = ["email", "formulaire-site"];
    const result = validateSubmission(payload);
    expect(result.ok && result.data.answers.q6).toEqual(["email"]);
  });

  it("ignore la précision « Autre » si « Autre » n'est pas coché", () => {
    const payload = validPayload();
    payload.answers.q1 = ["peinture"];
    const result = validateSubmission(payload);
    expect(result.ok && result.data.others.q1).toBeFalsy();
  });

  it("limite la longueur des champs libres", () => {
    const payload = validPayload();
    payload.answers.q9 = "x".repeat(1001);
    expect(expectErrors(payload).q9).toMatch(/1000 caractères/);
  });

  it("exige nom, prénom et email valides si le recontact est demandé", () => {
    const errors = expectErrors(withContact({ email: "pas-un-email" }));
    expect(errors["contact.fullName"]).toBeDefined();
    expect(errors["contact.email"]).toMatch(/email valide/);
  });

  it("accepte des coordonnées valides, entreprise et téléphone facultatifs", () => {
    const result = validateSubmission(
      withContact({ fullName: "[TEST] Camille Test", email: "Test@Exemple.fr" }, "oui-en-savoir-plus"),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.contact.email).toBe("test@exemple.fr");
  });

  it("ignore les coordonnées si l'échange est refusé, même si optIn est forcé", () => {
    const result = validateSubmission(
      validPayload({ contact: { optIn: true, fullName: "X", email: "x@exemple.fr" } }),
    );
    expect(result.ok && result.data.contact).toMatchObject({ optIn: false, email: "" });
  });

  it("refuse un téléphone invalide", () => {
    const errors = expectErrors(
      withContact({ fullName: "A", email: "a@exemple.fr", phone: "abc" }),
    );
    expect(errors["contact.phone"]).toBeDefined();
  });

  it("refuse un identifiant de soumission invalide", () => {
    expect(expectErrors(validPayload({ submissionId: "123" }))._form).toBeDefined();
  });

  it("refuse les soumissions dont le champ piège est rempli", () => {
    expect(expectErrors(validPayload({ website: "http://spam" }))._form).toBeDefined();
  });

  it("refuse les formats non objets", () => {
    expect(expectErrors(null)._form).toBeDefined();
    expect(expectErrors("texte")._form).toBeDefined();
  });
});

describe("buildSheetRow", () => {
  it("produit exactement les colonnes attendues, réponses multiples séparées par « | »", () => {
    const result = validateSubmission(validPayload());
    if (!result.ok) throw new Error("payload invalide");
    const row = buildSheetRow(result.data, new Date("2026-12-19T13:00:00Z"));

    expect(Object.keys(row).sort()).toEqual([...SHEET_COLUMNS].sort());
    expect(row["Date et heure de réception"]).toBe("19/12/2026 14:00:00");
    expect(row["Métier"]).toBe("Plomberie / Chauffage | Autre");
    expect(row["Autre métier précisé"]).toBe("[TEST] Carrelage");
    expect(row["Tâches chronophages"]).toBe("Préparer les devis | Relancer après un devis");
    expect(row["Site internet"]).toBe("Oui, avec un formulaire de contact ou de demande de devis");
    expect(row["Utilisation de l'IA"]).toBe("Oui, de temps en temps");
    expect(row["Freins à l'utilisation de l'IA"]).toBe("");
    expect(row["Récolte des avis clients"]).toBe("Rarement ou jamais, mais j'aimerais en avoir plus");
    expect(row["Souhaite être recontacté"]).toBe("Non");
    expect(row["Email"]).toBe("");
  });

  it("intègre la précision « Autre » dans la cellule pour les autres questions", () => {
    const payload = validPayload();
    payload.answers.q6 = ["telephone", "autre"];
    payload.others.q6 = "Leboncoin";
    const result = validateSubmission(payload);
    if (!result.ok) throw new Error("payload invalide");
    expect(buildSheetRow(result.data)["Canaux de réception des demandes"]).toBe("Téléphone | Autre : Leboncoin");
  });
});

describe("protection contre les injections", () => {
  it("neutralise les formules dans toutes les cellules saisies librement", () => {
    const payload = withContact({ fullName: "=HYPERLINK(\"http://x\")", company: "+SUM(A1)", email: "a@b.fr" });
    payload.answers.q9 = "=IMPORTXML(\"http://x\",\"//a\")";
    payload.answers.q1 = ["autre"];
    payload.others.q1 = "@cmd";
    const result = validateSubmission(payload);
    if (!result.ok) throw new Error("payload invalide");
    const row = buildSheetRow(result.data);
    expect(row["Amélioration souhaitée"]).toBe("'=IMPORTXML(\"http://x\",\"//a\")");
    expect(row["Nom et prénom"]).toBe("'=HYPERLINK(\"http://x\")");
    expect(row["Nom de l'entreprise"]).toBe("'+SUM(A1)");
    expect(row["Autre métier précisé"]).toBe("'@cmd");
    // Aucune cellule ne commence par un caractère de formule.
    for (const value of Object.values(row)) expect(value).not.toMatch(/^[=+\-@]/);
  });

  it("supprime les caractères invisibles et d'inversion d'écriture", () => {
    const payload = validPayload();
    payload.answers.q9 = "abc\u202Edef\u200Bghi\u0007";
    const result = validateSubmission(payload);
    expect(result.ok && result.data.answers.q9).toBe("abcdefghi");
  });

  it("toForwardPayload reconstruit une soumission identique, sans champ superflu", async () => {
    const { toForwardPayload } = await import("../shared/validation");
    const first = validateSubmission({ ...withContact({ fullName: "A B", email: "a@b.fr" }), extra: "x" });
    if (!first.ok) throw new Error("payload invalide");
    const forwarded = toForwardPayload(first.data);
    expect(forwarded).not.toHaveProperty("extra");
    const second = validateSubmission(forwarded);
    expect(second.ok && second.data).toEqual(first.data);
  });
});

describe("buildNotification", () => {
  it("ne contient aucune coordonnée personnelle", () => {
    const result = validateSubmission(
      withContact({ fullName: "Camille", email: "camille@exemple.fr", phone: "0600000000" }),
    );
    if (!result.ok) throw new Error("payload invalide");
    const text = buildNotification(buildSheetRow(result.data));
    expect(text).toContain("Taille : 2 à 5 personnes");
    expect(text).toContain("Avis clients : Rarement ou jamais, mais j'aimerais en avoir plus");
    expect(text).toContain("Échange souhaité : Oui, je souhaite être recontacté");
    expect(text).toContain("IA : Oui, de temps en temps");
    expect(text).toContain("Souhaite être recontacté : Oui");
    expect(text).not.toMatch(/Camille|camille@exemple\.fr|0600000000/);
  });
});
