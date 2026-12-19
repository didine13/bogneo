import { CONTACT_FIELDS, type ContactField } from "../../../shared/questionnaire";
import type { ContactState } from "../../lib/formState";
import { SITE } from "../../config/site";
import { FieldError, RequiredMark } from "./QuestionField";
import { errorId } from "./fieldIds";

interface Props {
  contact: ContactState;
  errors: Record<string, string>;
  onChange: (field: keyof ContactState, value: string) => void;
}

const INPUTS: Record<ContactField, { type: string; autoComplete: string; inputMode?: "email" | "tel" }> = {
  fullName: { type: "text", autoComplete: "name" },
  company: { type: "text", autoComplete: "organization" },
  email: { type: "email", autoComplete: "email", inputMode: "email" },
  phone: { type: "tel", autoComplete: "tel", inputMode: "tel" },
};

/** Encadré des coordonnées, déplié sous la question 10 lorsque la personne accepte l'échange. */
export function ContactFields({ contact, errors, onChange }: Props) {
  return (
    <div id="recontact" className="contact-fields">
      <p className="contact-fields__intro">Vos coordonnées pour organiser cet échange :</p>
      <div className="contact-grid">
        {(Object.keys(CONTACT_FIELDS) as ContactField[]).map((field) => {
          const def = CONTACT_FIELDS[field];
          const key = `contact.${field}`;
          const id = `contact-${field}`;
          const error = errors[key];
          return (
            <div key={field} className={`contact-field ${error ? "question--error" : ""}`}>
              <label htmlFor={id} className="contact-field__label">
                {def.label} <RequiredMark required={def.required} />
              </label>
              <input
                id={id}
                name={field}
                className="input"
                type={INPUTS[field].type}
                autoComplete={INPUTS[field].autoComplete}
                inputMode={INPUTS[field].inputMode}
                maxLength={def.maxLength}
                required={def.required}
                value={contact[field]}
                onChange={(e) => onChange(field, e.target.value)}
                aria-describedby={error ? errorId(key) : undefined}
                aria-invalid={error ? true : undefined}
              />
              <FieldError id={errorId(key)} message={error} />
            </div>
          );
        })}
      </div>
      <p className="form-section__note">
        Ces coordonnées servent uniquement à organiser cet échange et à vous tenir informé de l'évolution du
        projet Bogneo. Pas de démarchage. Vous pouvez demander leur suppression à tout moment. Voir la{" "}
        <a href={SITE.privacyPolicyPath} target="_blank" rel="noopener">
          politique de confidentialité
        </a>
        .
      </p>
    </div>
  );
}
