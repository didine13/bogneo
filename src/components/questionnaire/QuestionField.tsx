import type { ReactNode } from "react";
import type { Choice, Question } from "../../../shared/questionnaire";
import { toggleChoice } from "../../lib/formState";
import { errorId } from "./fieldIds";

interface Props {
  question: Question;
  /** Intitulé à afficher (peut dépendre des réponses précédentes). */
  label: string;
  /** Choix proposés (certains dépendent des réponses précédentes). */
  choices: Choice[];
  value: string | string[] | undefined;
  other: string;
  error?: string;
  otherError?: string;
  onChange: (value: string | string[]) => void;
  onOtherChange: (value: string) => void;
  /** Contenu déplié sous les choix (ex. coordonnées à la question 10). */
  children?: ReactNode;
}

function RequiredMark({ required }: { required: boolean }) {
  return required ? (
    <span className="required-mark">
      <span aria-hidden="true">*</span>
      <span className="visually-hidden"> (obligatoire)</span>
    </span>
  ) : (
    <span className="optional-mark">Facultatif</span>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path d="M12 7v6M12 16.5v.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {message}
    </p>
  );
}

export function QuestionField({ question: q, label, choices, value, other, error, otherError, onChange, onOtherChange, children }: Props) {
  const hintId = `${q.id}-hint`;
  const errId = errorId(q.id);
  const describedBy = [q.hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;

  if (q.type === "text") {
    return (
      <div className={`question ${error ? "question--error" : ""}`}>
        <label htmlFor={q.id} className="question__label">
          <span className="question__number">Question {q.number}</span>
          <span className="question__text">
            {label} <RequiredMark required={q.required} />
          </span>
        </label>
        <textarea
          id={q.id}
          name={q.id}
          className="input input--textarea"
          rows={4}
          maxLength={q.maxLength}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={error ? errId : undefined}
          aria-invalid={error ? true : undefined}
        />
        <p className="field-counter" aria-hidden="true">
          {(typeof value === "string" ? value.length : 0)} / {q.maxLength}
        </p>
        <FieldError id={errId} message={error} />
      </div>
    );
  }

  const selected = Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];
  const otherChoice = choices.find((c) => c.other);
  const limitReached = q.maxSelections !== undefined && selected.length >= q.maxSelections;
  const otherSelected = otherChoice ? selected.includes(otherChoice.id) : false;
  const inputType = q.type === "single" ? "radio" : "checkbox";
  const otherId = `${q.id}-other`;
  const otherErrId = errorId(otherId);

  return (
    <>
    <fieldset
      className={`question ${q.showIf ? "question--revealed" : ""} ${error ? "question--error" : ""}`}
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      role={q.type === "single" ? "radiogroup" : undefined}
      aria-required={q.type === "single" && q.required ? true : undefined}
    >
      <legend className="question__label">
        <span className="question__number">Question {q.number}</span>
        <span className="question__text">
          {label} <RequiredMark required={q.required} />
        </span>
      </legend>
      {q.hint && (
        <p id={hintId} className="question__hint">
          {q.hint}
        </p>
      )}

      <div className={choices.every((c) => c.label.length <= 22) ? "choices choices--compact" : "choices"}>
        {choices.map((choice) => {
          const id = `${q.id}-${choice.id}`;
          const checked = selected.includes(choice.id);
          const disabled = !checked && limitReached;
          return (
            <div
              key={choice.id}
              className={`choice ${checked ? "choice--checked" : ""} ${disabled ? "choice--disabled" : ""}`}
            >
              <input
                type={inputType}
                id={id}
                name={q.id}
                value={choice.id}
                checked={checked}
                disabled={disabled}
                className={`choice__input choice__input--${inputType}`}
                onChange={(e) =>
                  onChange(
                    q.type === "single" ? choice.id : toggleChoice(q, selected, choice.id, e.target.checked),
                  )
                }
              />
              <label htmlFor={id} className="choice__label">
                <span className={`choice__control choice__control--${inputType}`} aria-hidden="true" />
                {choice.label}
              </label>
            </div>
          );
        })}
      </div>

      {otherChoice && otherSelected && (
        <div className="other-field">
          <label htmlFor={otherId} className="other-field__label">
            Précisez <span className="optional-mark">Facultatif</span>
          </label>
          <input
            type="text"
            id={otherId}
            name={otherId}
            className="input"
            maxLength={q.maxLength}
            value={other}
            onChange={(e) => onOtherChange(e.target.value)}
            aria-describedby={otherError ? otherErrId : undefined}
            aria-invalid={otherError ? true : undefined}
          />
          <FieldError id={otherErrId} message={otherError} />
        </div>
      )}

      <FieldError id={errId} message={error} />
    </fieldset>
    {children}
    </>
  );
}

export { FieldError, RequiredMark };
