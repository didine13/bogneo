/*
 * Cœur de validation et de normalisation des soumissions Bogneo.
 *
 * Ce fichier est volontairement en JavaScript pur, sans import ni dépendance :
 * le générateur `scripts/build-n8n-workflow.ts` copie son contenu tel quel dans
 * le nœud Code du workflow n8n. Ainsi le navigateur, la Netlify Function et n8n
 * appliquent exactement les mêmes règles.
 *
 * Contraintes : pas d'import, pas d'API spécifique au navigateur ou à Node,
 * et la ligne `export { ... }` doit rester la dernière ligne du fichier.
 * Les types sont décrits dans validation-core.d.ts.
 */

var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
var PHONE_RE = /^[+0-9 ().-]+$/;

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Supprime les caractères de contrôle (hors retours à la ligne), les caractères
 * invisibles ou d'inversion de sens d'écriture (utilisés pour masquer du contenu)
 * et les espaces superflus ; normalise l'Unicode (NFC).
 */
function cleanText(value) {
  if (typeof value !== "string") return "";
  var text = value.replace(/\r\n?/g, "\n");
  if (typeof text.normalize === "function") text = text.normalize("NFC");
  return text
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, "")
    .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g, "")
    .trim();
}

/**
 * Neutralise les formules de tableur (injection CSV / Google Sheets / Excel) :
 * un texte saisi qui commence par = + - @ (ou leurs équivalents pleine chasse),
 * une tabulation ou un retour chariot est préfixé d'une apostrophe, ce qui le
 * force à rester du texte, y compris après un export CSV ouvert dans Excel.
 */
var FORMULA_START = /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/;
function neutralizeFormula(value) {
  return typeof value === "string" && FORMULA_START.test(value) ? "'" + value : value;
}

/** Empreinte courte et stable du schéma (FNV-1a 32 bits), pour détecter un workflow n8n obsolète. */
function schemaFingerprint(schema) {
  var text = JSON.stringify(schema);
  var hash = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return ("0000000" + hash.toString(16)).slice(-8);
}

/**
 * Reconstruit, à partir d'une soumission validée, exactement les champs à
 * transmettre (format d'entrée de validateSubmission) : aucun champ inconnu,
 * aucune question masquée, coordonnées seulement si l'échange est accepté.
 */
function toForwardPayload(data, schema) {
  var answers = {};
  for (var i = 0; i < schema.questions.length; i++) {
    var q = schema.questions[i];
    var value = data.answers[q.id];
    if (q.type === "text") {
      if (value) answers[q.id] = value;
    } else if (Array.isArray(value) && value.length > 0) {
      answers[q.id] = q.type === "single" ? value[0] : value.slice();
    }
  }
  var others = {};
  for (var key in data.others) {
    if (Object.prototype.hasOwnProperty.call(data.others, key)) others[key] = data.others[key];
  }
  var contact = { optIn: data.contact.optIn };
  if (data.contact.optIn) {
    contact.fullName = data.contact.fullName;
    contact.company = data.contact.company;
    contact.email = data.contact.email;
    contact.phone = data.contact.phone;
  }
  return { submissionId: data.submissionId, answers: answers, others: others, contact: contact };
}

function cleanLine(value) {
  return cleanText(value).replace(/\s+/g, " ");
}

/** Condition d'affichage remplie ? (`answers` : réponses déjà normalisées, en tableaux d'ids.) */
function conditionMet(condition, answers) {
  if (!condition) return true;
  var selected = answers[condition.question];
  if (!Array.isArray(selected)) return false;
  for (var i = 0; i < selected.length; i++) {
    if (condition.anyOf.indexOf(selected[i]) !== -1) return true;
  }
  return false;
}

/**
 * Valide et normalise une soumission brute.
 * @returns {{ ok: true, data: object } | { ok: false, errors: Record<string, string> }}
 */
function validateSubmission(input, schema) {
  var errors = {};

  if (!isPlainObject(input)) {
    return { ok: false, errors: { _form: "Format de données invalide." } };
  }

  // Champ piège invisible : rempli uniquement par les robots.
  if (typeof input.website === "string" && input.website.trim() !== "") {
    return { ok: false, errors: { _form: "Soumission refusée." } };
  }

  var submissionId = typeof input.submissionId === "string" ? input.submissionId.trim() : "";
  if (!UUID_RE.test(submissionId)) {
    errors._form = "Identifiant de soumission invalide.";
  }

  var rawAnswers = isPlainObject(input.answers) ? input.answers : {};
  var rawOthers = isPlainObject(input.others) ? input.others : {};
  var answers = {};
  var others = {};

  for (var i = 0; i < schema.questions.length; i++) {
    var q = schema.questions[i];
    var raw = rawAnswers[q.id];

    // Question non affichée (condition non remplie) : réponse ignorée, cellule vide.
    if (!conditionMet(q.showIf, answers)) {
      answers[q.id] = q.type === "text" ? "" : [];
      continue;
    }

    if (q.type === "text") {
      if (raw !== undefined && raw !== null && typeof raw !== "string") {
        errors[q.id] = "Réponse invalide.";
        continue;
      }
      var text = cleanText(raw);
      if (q.maxLength && text.length > q.maxLength) {
        errors[q.id] = "Votre réponse ne doit pas dépasser " + q.maxLength + " caractères.";
        continue;
      }
      if (q.required && text === "") {
        errors[q.id] = "Ce champ est obligatoire.";
        continue;
      }
      answers[q.id] = text;
      continue;
    }

    var validIds = {};
    var hiddenIds = {};
    var otherId = null;
    var exclusiveIds = {};
    for (var c = 0; c < q.choices.length; c++) {
      validIds[q.choices[c].id] = true;
      if (!conditionMet(q.choices[c].showIf, answers)) hiddenIds[q.choices[c].id] = true;
      if (q.choices[c].other) otherId = q.choices[c].id;
      if (q.choices[c].exclusive) exclusiveIds[q.choices[c].id] = q.choices[c].label;
    }

    var selected;
    if (q.type === "single") {
      if (raw === undefined || raw === null || raw === "") {
        selected = [];
      } else if (typeof raw === "string") {
        selected = [raw];
      } else {
        errors[q.id] = "Réponse invalide.";
        continue;
      }
    } else {
      if (raw === undefined || raw === null) {
        selected = [];
      } else if (Array.isArray(raw) && raw.every(function (v) { return typeof v === "string"; })) {
        selected = raw.filter(function (v, idx) { return raw.indexOf(v) === idx; });
      } else {
        errors[q.id] = "Réponse invalide.";
        continue;
      }
    }

    var unknown = selected.filter(function (v) { return !validIds[v]; });
    if (unknown.length > 0) {
      errors[q.id] = "Réponse invalide.";
      continue;
    }
    // Choix non proposé (sa condition n'est plus remplie) : ignoré.
    selected = selected.filter(function (v) { return !hiddenIds[v]; });

    if (selected.length === 0) {
      if (q.required) {
        errors[q.id] =
          q.type === "single"
            ? "Veuillez choisir une réponse."
            : "Veuillez sélectionner au moins une réponse.";
        continue;
      }
    }

    if (q.type === "multiple" && q.maxSelections && selected.length > q.maxSelections) {
      errors[q.id] = "Veuillez choisir au maximum " + q.maxSelections + " réponses.";
      continue;
    }

    if (q.type === "multiple" && selected.length > 1) {
      var exclusiveSelected = selected.filter(function (v) { return exclusiveIds[v]; });
      if (exclusiveSelected.length > 0) {
        errors[q.id] =
          "« " + exclusiveIds[exclusiveSelected[0]] + " » ne peut pas être combinée avec d'autres réponses.";
        continue;
      }
    }

    // Conserver l'ordre du questionnaire, quel que soit l'ordre de clic.
    answers[q.id] = q.choices
      .map(function (choice) { return choice.id; })
      .filter(function (id) { return selected.indexOf(id) !== -1; });

    if (otherId && selected.indexOf(otherId) !== -1) {
      var rawOther = rawOthers[q.id];
      if (rawOther !== undefined && rawOther !== null && typeof rawOther !== "string") {
        errors[q.id + "-other"] = "Précision invalide.";
        continue;
      }
      var precision = cleanLine(rawOther);
      if (precision.length > (q.maxLength || 200)) {
        errors[q.id + "-other"] =
          "Votre précision ne doit pas dépasser " + (q.maxLength || 200) + " caractères.";
        continue;
      }
      if (precision !== "") others[q.id] = precision;
    }
  }

  var rawContact = isPlainObject(input.contact) ? input.contact : {};
  // Le recontact découle de la réponse à la question d'échange, jamais d'un autre champ.
  var optIn = conditionMet(schema.contactIf, answers);
  var contact = { optIn: optIn, fullName: "", company: "", email: "", phone: "" };

  if (optIn) {
    var fields = ["fullName", "company", "email", "phone"];
    for (var f = 0; f < fields.length; f++) {
      var key = fields[f];
      var def = schema.contact[key];
      var value = rawContact[key];
      if (value !== undefined && value !== null && typeof value !== "string") {
        errors["contact." + key] = "Valeur invalide.";
        continue;
      }
      var cleaned = cleanLine(value);
      if (def.required && cleaned === "") {
        errors["contact." + key] = "Ce champ est obligatoire si vous souhaitez être recontacté.";
        continue;
      }
      if (cleaned.length > def.maxLength) {
        errors["contact." + key] = "Ce champ ne doit pas dépasser " + def.maxLength + " caractères.";
        continue;
      }
      contact[key] = cleaned;
    }

    if (contact.email && !errors["contact.email"] && !EMAIL_RE.test(contact.email)) {
      errors["contact.email"] = "Veuillez saisir une adresse email valide (ex. nom@domaine.fr).";
    }
    if (contact.phone && !errors["contact.phone"]) {
      var digits = contact.phone.replace(/\D/g, "");
      if (!PHONE_RE.test(contact.phone) || digits.length < 6 || digits.length > 15) {
        errors["contact.phone"] = "Veuillez saisir un numéro de téléphone valide.";
      }
    }
    if (contact.email) contact.email = contact.email.toLowerCase();
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors: errors };
  }

  return {
    ok: true,
    data: {
      submissionId: submissionId.toLowerCase(),
      answers: answers,
      others: others,
      contact: contact,
    },
  };
}

function formatParisDate(date) {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(date);
  } catch (e) {
    return date.toISOString();
  }
}

function labelsFor(q, ids) {
  return q.choices
    .filter(function (c) { return ids.indexOf(c.id) !== -1; })
    .map(function (c) { return c; });
}

/**
 * Transforme une soumission validée en ligne Google Sheets (objet colonne → texte).
 * Les réponses multiples sont jointes par `schema.separator`.
 */
function buildSheetRow(data, schema, receivedAt) {
  var row = {};
  row["Date et heure de réception"] = formatParisDate(receivedAt || new Date());
  row["Identifiant de soumission"] = data.submissionId;

  for (var i = 0; i < schema.questions.length; i++) {
    var q = schema.questions[i];
    var value = data.answers[q.id];

    if (q.type === "text") {
      row[q.column] = neutralizeFormula(value || "");
      continue;
    }

    var precision = data.others[q.id] || "";
    var parts = labelsFor(q, value || []).map(function (choice) {
      if (choice.other && precision && !q.otherColumn) {
        return choice.label + " : " + precision;
      }
      return choice.label;
    });
    row[q.column] = parts.join(schema.separator);
    if (q.otherColumn) row[q.otherColumn] = neutralizeFormula(precision);
  }

  row["Souhaite être recontacté"] = data.contact.optIn ? "Oui" : "Non";
  row[schema.contact.fullName.column] = data.contact.optIn ? neutralizeFormula(data.contact.fullName) : "";
  row[schema.contact.company.column] = data.contact.optIn ? neutralizeFormula(data.contact.company) : "";
  row[schema.contact.email.column] = data.contact.optIn ? neutralizeFormula(data.contact.email) : "";
  row[schema.contact.phone.column] = data.contact.optIn ? neutralizeFormula(data.contact.phone) : "";
  return row;
}

/** Texte de la notification Telegram : aucune coordonnée personnelle. */
function buildNotification(row, schema) {
  var lines = ["Nouvelle participation au questionnaire Bogneo", ""];
  for (var i = 0; i < schema.notification.length; i++) {
    var field = schema.notification[i];
    var question = schema.questions.filter(function (q) { return q.id === field.question; })[0];
    lines.push(field.label + " : " + ((question && row[question.column]) || "—"));
  }
  lines.push("Souhaite être recontacté : " + row["Souhaite être recontacté"]);
  lines.push("");
  lines.push("Nouvelle réponse ajoutée dans Google Sheets.");
  return lines.join("\n");
}

export { validateSubmission, buildSheetRow, buildNotification, schemaFingerprint, toForwardPayload };
