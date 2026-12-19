/**
 * Génère le workflow n8n importable (n8n/bogneo-workflow.json) et la ligne
 * d'en-têtes Google Sheets (n8n/entetes-google-sheets.tsv) à partir du schéma
 * partagé. À relancer après toute modification du questionnaire :
 *
 *   npm run build:n8n
 *
 * Les valeurs propres à l'instance (document Google Sheets, credential Google,
 * credential Telegram, chat ID, credential Header Auth) ne sont volontairement
 * PAS renseignées : elles se choisissent dans n8n après l'import (voir docs/n8n.md).
 *
 * Si le fichier n8n/instance.local.json existe (ignoré par Git), une seconde
 * version pré-remplie est générée : n8n/bogneo-workflow.local.json. Format :
 *   { "sheetUrl": "https://docs.google.com/…", "sheetTab": "Tests", "telegramChatId": "…" }
 * Les credentials restent à sélectionner dans n8n.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SHEET_COLUMNS } from "../shared/questionnaire";
import { SCHEMA_VERSION, VALIDATION_SCHEMA } from "../shared/validation";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "n8n");

export const WEBHOOK_PATH = "bogneo-questionnaire";
export const SHEET_TAB_NAME = "Réponses";
const SECRET_HEADER = "X-Bogneo-Secret";

/** UUID déterministe : les identifiants restent stables d'une génération à l'autre. */
function stableId(name: string): string {
  const h = createHash("sha256").update(`bogneo:${name}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// --- Code du nœud de validation -------------------------------------------
const core = readFileSync(resolve(root, "shared/validation-core.js"), "utf8");
const exportLine = /\nexport \{[^}]*\};?\s*$/;
if (!exportLine.test(core)) {
  throw new Error("validation-core.js doit se terminer par une ligne `export { ... };`.");
}
const coreBody = core.replace(exportLine, "\n");


const validationCode = `// Généré par scripts/build-n8n-workflow.ts — ne pas modifier à la main.
// Valide et normalise la participation reçue (mêmes règles que le site).
${coreBody}
const SCHEMA = ${JSON.stringify(VALIDATION_SCHEMA)};
// Version du questionnaire au moment de la génération (${SCHEMA_VERSION}).
const SCHEMA_VERSION = schemaFingerprint(SCHEMA);

const body = $input.first().json.body;
if (!body || body.schemaVersion !== SCHEMA_VERSION) {
  return [{ json: { valid: false, errors: { _schema: "Workflow n8n obsolète : réimporter le workflow généré." } } }];
}
const result = validateSubmission(body, SCHEMA);
if (!result.ok) {
  return [{ json: { valid: false, errors: result.errors } }];
}
const row = buildSheetRow(result.data, SCHEMA, new Date());
return [{
  json: {
    valid: true,
    submissionId: result.data.submissionId,
    row,
    notification: buildNotification(row, SCHEMA),
  },
}];
`;

const prepareRowCode = `// Transmet uniquement la ligne à écrire, colonne par colonne.
return [{ json: $('Valider et normaliser').first().json.row }];
`;

// --- Nœuds ------------------------------------------------------------------
interface InstanceConfig {
  sheetUrl: string;
  sheetTab: string;
  telegramChatId: string;
}

function buildNodes(instance: InstanceConfig) {
const sheetDocument = { __rl: true, mode: "url", value: instance.sheetUrl };
const sheetTab = { __rl: true, mode: "name", value: instance.sheetTab };

const respond = (
  name: string,
  status: number,
  success: boolean,
  message: string,
  x: number,
  y: number,
  withErrors = false,
) => ({
  id: stableId(name),
  name,
  type: "n8n-nodes-base.respondToWebhook",
  typeVersion: 1.1,
  position: [x, y],
  parameters: {
    respondWith: "json",
    // Les erreurs de validation ne contiennent que des noms de champs et des messages génériques.
    responseBody: withErrors
      ? `={{ JSON.stringify({ success: ${success}, message: ${JSON.stringify(message)}, errors: $json.errors }) }}`
      : JSON.stringify({ success, message }),
    options: { responseCode: status },
  },
});

const FAILURE = "Impossible d'enregistrer la réponse";

const nodes = [
  {
    id: stableId("webhook"),
    name: "Webhook Bogneo",
    type: "n8n-nodes-base.webhook",
    typeVersion: 2,
    position: [0, 300],
    webhookId: stableId("webhook-id"),
    parameters: {
      httpMethod: "POST",
      path: WEBHOOK_PATH,
      authentication: "headerAuth",
      responseMode: "responseNode",
      options: {},
    },
    notes: `Vérifie l'en-tête ${SECRET_HEADER} via un credential « Header Auth » (à sélectionner). Une requête sans le bon secret reçoit une erreur 403 et n'atteint pas la suite du workflow.`,
  },
  {
    id: stableId("validate"),
    name: "Valider et normaliser",
    type: "n8n-nodes-base.code",
    typeVersion: 2,
    position: [220, 300],
    parameters: { jsCode: validationCode },
  },
  {
    id: stableId("if-valid"),
    name: "Données valides ?",
    type: "n8n-nodes-base.if",
    typeVersion: 2,
    position: [440, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: "", typeValidation: "loose" },
        conditions: [
          {
            id: stableId("cond-valid"),
            leftValue: "={{ $json.valid }}",
            rightValue: "",
            operator: { type: "boolean", operation: "true", singleValue: true },
          },
        ],
        combinator: "and",
      },
      looseTypeValidation: true,
      options: {},
    },
  },
  {
    id: stableId("lookup"),
    name: "Rechercher un doublon",
    type: "n8n-nodes-base.googleSheets",
    typeVersion: 4.5,
    position: [660, 200],
    alwaysOutputData: true,
    onError: "continueErrorOutput",
    parameters: {
      operation: "read",
      documentId: sheetDocument,
      sheetName: sheetTab,
      filtersUI: {
        values: [
          {
            lookupColumn: "Identifiant de soumission",
            lookupValue: "={{ $json.submissionId }}",
          },
        ],
      },
      options: {},
    },
    notes:
      "Si une ligne porte déjà cet identifiant (nouvelle tentative après un délai dépassé, double clic…), on ne réécrit pas : on confirme simplement l'enregistrement.",
  },
  {
    id: stableId("if-duplicate"),
    name: "Déjà enregistrée ?",
    type: "n8n-nodes-base.if",
    typeVersion: 2,
    position: [880, 100],
    executeOnce: true,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: "", typeValidation: "loose" },
        conditions: [
          {
            id: stableId("cond-duplicate"),
            leftValue: '={{ String($json["Identifiant de soumission"] ?? "") }}',
            rightValue: "",
            operator: { type: "string", operation: "notEmpty", singleValue: true },
          },
        ],
        combinator: "and",
      },
      looseTypeValidation: true,
      options: {},
    },
  },
  {
    id: stableId("prepare-row"),
    name: "Préparer la ligne",
    type: "n8n-nodes-base.code",
    typeVersion: 2,
    position: [1100, 200],
    parameters: { jsCode: prepareRowCode },
  },
  {
    id: stableId("append"),
    name: "Ajouter la ligne",
    type: "n8n-nodes-base.googleSheets",
    typeVersion: 4.5,
    position: [1320, 200],
    onError: "continueErrorOutput",
    parameters: {
      operation: "appendOrUpdate",
      documentId: sheetDocument,
      sheetName: sheetTab,
      columns: {
        mappingMode: "autoMapInputData",
        value: {},
        matchingColumns: ["Identifiant de soumission"],
        schema: [],
      },
      options: { cellFormat: "RAW" },
    },
    notes:
      "Ajoute la ligne, ou la met à jour si une ligne porte déjà le même identifiant de soumission : deux envois simultanés de la même participation ne peuvent pas créer deux lignes. Les colonnes sont associées par leur en-tête, qui doit correspondre exactement à n8n/entetes-google-sheets.tsv. Écriture en RAW : aucune formule n'est interprétée.",
  },
  {
    id: stableId("telegram"),
    name: "Notifier Telegram",
    type: "n8n-nodes-base.telegram",
    typeVersion: 1.2,
    position: [1540, 100],
    onError: "continueRegularOutput",
    parameters: {
      chatId: instance.telegramChatId,
      text: "={{ $('Valider et normaliser').first().json.notification }}",
      additionalFields: { appendAttribution: false },
    },
    notes:
      "« Continue on fail » : si Telegram est indisponible, la participation reste enregistrée dans Google Sheets et le site affiche bien la confirmation. Aucune coordonnée personnelle n'est envoyée.",
  },
  respond("Répondre succès", 200, true, "Réponse enregistrée", 1760, 100),
  respond("Répondre déjà enregistrée", 200, true, "Réponse enregistrée", 1100, 0),
  respond("Répondre données invalides", 400, false, FAILURE, 660, 420, true),
  respond("Répondre échec Google Sheets", 500, false, FAILURE, 1540, 360),
];
return nodes;
}

const main = (...targets: Array<Array<string>>) => ({
  main: targets.map((names) => names.map((node) => ({ node, type: "main", index: 0 }))),
});

const connections = {
  "Webhook Bogneo": main(["Valider et normaliser"]),
  "Valider et normaliser": main(["Données valides ?"]),
  "Données valides ?": main(["Rechercher un doublon"], ["Répondre données invalides"]),
  "Rechercher un doublon": main(["Déjà enregistrée ?"], ["Répondre échec Google Sheets"]),
  "Déjà enregistrée ?": main(["Répondre déjà enregistrée"], ["Préparer la ligne"]),
  "Préparer la ligne": main(["Ajouter la ligne"]),
  "Ajouter la ligne": main(["Notifier Telegram"], ["Répondre échec Google Sheets"]),
  "Notifier Telegram": main(["Répondre succès"]),
};

function buildWorkflow(instance: InstanceConfig) {
  const nodes = buildNodes(instance);
  return {
    name: "Bogneo – Questionnaire",
    active: false,
    nodes,
    connections,
    settings: { executionOrder: "v1", saveDataSuccessExecution: "none" },
    pinData: {},
    meta: { templateCredsSetupCompleted: false },
    tags: [],
  };
}

const workflow = buildWorkflow({ sheetUrl: "", sheetTab: SHEET_TAB_NAME, telegramChatId: "" });
const nodes = workflow.nodes;

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "bogneo-workflow.json"), JSON.stringify(workflow, null, 2) + "\n");
writeFileSync(resolve(outDir, "entetes-google-sheets.tsv"), SHEET_COLUMNS.join("\t") + "\n");

const instancePath = resolve(outDir, "instance.local.json");
if (existsSync(instancePath)) {
  const raw = JSON.parse(readFileSync(instancePath, "utf8")) as Partial<InstanceConfig>;
  for (const key of ["sheetUrl", "sheetTab", "telegramChatId"] as const) {
    if (typeof raw[key] !== "string" || !raw[key]) {
      throw new Error(`n8n/instance.local.json : « ${key} » manquant.`);
    }
  }
  const local = buildWorkflow(raw as InstanceConfig);
  local.name = `Bogneo – Questionnaire (${raw.sheetTab})`;
  writeFileSync(resolve(outDir, "bogneo-workflow.local.json"), JSON.stringify(local, null, 2) + "\n");
  console.log(`Workflow pré-rempli : n8n/bogneo-workflow.local.json (onglet « ${raw.sheetTab} »)`);
}
console.log(`Workflow généré : n8n/bogneo-workflow.json (${nodes.length} nœuds)`);
console.log(`En-têtes Google Sheets : n8n/entetes-google-sheets.tsv (${SHEET_COLUMNS.length} colonnes)`);
