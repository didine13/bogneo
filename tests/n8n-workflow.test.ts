import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SHEET_COLUMNS } from "../shared/questionnaire";

/** Vérifie que le workflow livré est bien à jour par rapport au schéma (npm run build:n8n). */
describe("workflow n8n généré", () => {
  const root = resolve(__dirname, "..");
  const workflow = JSON.parse(readFileSync(resolve(root, "n8n/bogneo-workflow.json"), "utf8"));
  const headers = readFileSync(resolve(root, "n8n/entetes-google-sheets.tsv"), "utf8").trim().split("\t");

  it("contient les en-têtes Google Sheets à jour", () => {
    expect(headers).toEqual(SHEET_COLUMNS);
  });

  it("embarque la version actuelle du code de validation", () => {
    const core = readFileSync(resolve(root, "shared/validation-core.js"), "utf8").replace(/\nexport \{[^}]*\};?\s*$/, "\n");
    const code = workflow.nodes.find((n: { name: string }) => n.name === "Valider et normaliser").parameters.jsCode;
    expect(code).toContain(core.trim());
  });

  it("écrit sans doublon possible (clé : identifiant), en RAW, et ne bloque pas sur Telegram", () => {
    const append = workflow.nodes.find((n: { name: string }) => n.name === "Ajouter la ligne");
    expect(append.parameters.operation).toBe("appendOrUpdate");
    expect(append.parameters.columns.matchingColumns).toEqual(["Identifiant de soumission"]);
    expect(append.parameters.options.cellFormat).toBe("RAW");
    const telegram = workflow.nodes.find((n: { name: string }) => n.name === "Notifier Telegram");
    expect(telegram.onError).toBe("continueRegularOutput");
  });

  it("le nœud de validation s'exécute réellement sur un exemple", async () => {
    const code: string = workflow.nodes.find((n: { name: string }) => n.name === "Valider et normaliser").parameters.jsCode;
    const { validPayload } = await import("./fixtures");
    const { toForwardPayload, validateSubmission } = await import("../shared/validation");
    const checked = validateSubmission(validPayload());
    if (!checked.ok) throw new Error("payload invalide");
    const run = (body: unknown) => new Function("$input", code)({ first: () => ({ json: { body } }) })[0].json;

    const out = run(toForwardPayload(checked.data));
    expect(out.valid).toBe(true);
    expect(out.row["Identifiant de soumission"]).toBe(validPayload().submissionId);
    expect(out.notification).toContain("Nouvelle participation au questionnaire Bogneo");

    // Envoi sans version (ou d'une autre version du questionnaire) : refus explicite.
    expect(run(validPayload()).errors._schema).toBeDefined();
    expect(run({ ...toForwardPayload(checked.data), schemaVersion: "00000000" }).errors._schema).toBeDefined();
  });

  it("renvoie le détail des champs refusés (sans donnée personnelle)", () => {
    const node = workflow.nodes.find((n: { name: string }) => n.name === "Répondre données invalides");
    expect(node.parameters.responseBody).toContain("$json.errors");
  });
});
