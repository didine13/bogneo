import { useEffect, useRef, useState, type FormEvent } from "react";
import { CONTACT_TRIGGER, QUESTIONS, SECTIONS } from "../../../shared/questionnaire";
import { validateSubmission } from "../../../shared/validation";
import {
  INITIAL_VALUES,
  countRequiredAnswered,
  isAnswered,
  isVisible,
  newSubmissionId,
  questionLabel,
  requiredVisible,
  visibleChoices,
  wantsContact,
  toPayload,
  type ContactState,
  type FormValues,
} from "../../lib/formState";
import { fetchFormToken, submitParticipation } from "../../lib/submit";
import { SITE } from "../../config/site";
import { QuestionField } from "./QuestionField";
import { ContactFields } from "./ContactSection";
import { SuccessPanel } from "./SuccessPanel";
import { fieldIdForError } from "./fieldIds";

type Status = "idle" | "submitting" | "error" | "success";

export function Questionnaire() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [serverMessage, setServerMessage] = useState("");
  const [showSummary, setShowSummary] = useState(false);

  /** Conservé entre les tentatives : permet à n8n d'ignorer un doublon. */
  const submissionIdRef = useRef<string | null>(null);
  /** Verrou synchrone contre les doubles clics (l'état React est asynchrone). */
  const lockRef = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [optedIn, setOptedIn] = useState(false);
  /** Jeton anti-robots délivré par le serveur au chargement. */
  const tokenRef = useRef<string | null>(null);
  /** Réessai bloqué jusqu'à cette date (ms), après un dépassement de délai ou un plafond atteint. */
  const [retryUntil, setRetryUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const waitSeconds = Math.max(0, Math.ceil((retryUntil - now) / 1000));

  useEffect(() => {
    void fetchFormToken().then((token) => {
      tokenRef.current = token;
    });
  }, []);

  useEffect(() => {
    if (retryUntil <= Date.now()) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= retryUntil) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [retryUntil]);

  const answered = countRequiredAnswered(values);
  const requiredCount = requiredVisible(values).length;
  const progress = Math.round((answered / requiredCount) * 100);

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
    if (status === "error") alertRef.current?.focus();
  }, [status]);

  useEffect(() => {
    if (showSummary) summaryRef.current?.focus();
  }, [showSummary]);

  const clearError = (...keys: string[]) =>
    setErrors((prev) => {
      if (!keys.some((k) => k in prev)) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });

  const setAnswer = (questionId: string, value: string | string[]) => {
    setValues((v) => ({ ...v, answers: { ...v.answers, [questionId]: value } }));
    clearError(questionId);
    if (questionId === CONTACT_TRIGGER.question) {
      clearError("contact.fullName", "contact.company", "contact.email", "contact.phone");
    }
  };

  const setOther = (questionId: string, value: string) => {
    setValues((v) => ({ ...v, others: { ...v.others, [questionId]: value } }));
    clearError(`${questionId}-other`);
  };

  const setContact = (field: keyof ContactState, value: string) => {
    setValues((v) => ({ ...v, contact: { ...v.contact, [field]: value } }));
    clearError(`contact.${field}`);
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lockRef.current || waitSeconds > 0) return;

    submissionIdRef.current ??= newSubmissionId();
    const payload = toPayload(values, submissionIdRef.current);

    // 1. Vérification locale (mêmes règles que le serveur).
    const check = validateSubmission(payload);
    if (!check.ok) {
      setErrors(check.errors);
      setServerMessage("");
      setStatus("idle");
      setShowSummary(false);
      // Relance l'effet de focus même si le récapitulatif était déjà affiché.
      requestAnimationFrame(() => setShowSummary(true));
      return;
    }

    // 2. Envoi.
    lockRef.current = true;
    setErrors({});
    setShowSummary(false);
    setServerMessage("");
    setStatus("submitting");

    // Jeton manquant (réseau coupé au chargement) : on en redemande un ; le serveur
    // indiquera s'il faut patienter quelques secondes.
    tokenRef.current ??= await fetchFormToken();
    payload.formToken = tokenRef.current ?? undefined;
    const outcome = await submitParticipation(payload);
    lockRef.current = false;

    if (outcome.ok) {
      setOptedIn(wantsContact(values));
      setStatus("success");
      return;
    }

    const { _token: tokenProblem, ...fieldErrors } = outcome.errors ?? {};
    if (tokenProblem && tokenProblem !== "too-fast") {
      tokenRef.current = await fetchFormToken();
    }
    const waitMs = (outcome.retryAfter ?? (tokenProblem ? 8 : 0)) * 1000;
    if (waitMs > 0) {
      setNow(Date.now());
      setRetryUntil(Date.now() + waitMs);
    }
    setErrors(fieldErrors);
    setServerMessage(outcome.message);
    setStatus("error");
  }

  const errorEntries = Object.entries(errors).filter(([key]) => key !== "_form");

  return (
    <section id="questionnaire" className="section section--pearl questionnaire" aria-labelledby="questionnaire-title">
      <div className="container">
        <header className="section__header">
          <p className="eyebrow">Votre avis compte</p>
          <h2 id="questionnaire-title" className="section__title">
            Le questionnaire
          </h2>
          <p className="section__intro">
            Une dizaine de questions courtes en 3 thèmes, la plupart en un clic. Vos réponses servent uniquement à
            étudier les besoins des professionnels du BTP dans le cadre du projet Bogneo.{" "}
            <a href={SITE.privacyPolicyPath}>En savoir plus sur l'utilisation de vos réponses</a>.
          </p>
        </header>

        {status === "success" ? (
          <SuccessPanel ref={successRef} optedIn={optedIn} />
        ) : (
          <div className="questionnaire__layout">
            <aside className="questionnaire__aside" aria-label="Progression du questionnaire">
              <div className="progress">
                <p className="progress__label">
                  <strong>
                    {answered} / {requiredCount}
                  </strong>{" "}
                  questions obligatoires
                </p>
                <div
                  className="progress__bar"
                  role="progressbar"
                  aria-label="Questions obligatoires répondues"
                  aria-valuemin={0}
                  aria-valuemax={requiredCount}
                  aria-valuenow={answered}
                  aria-valuetext={`${answered} sur ${requiredCount}`}
                >
                  <span className="progress__fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
              <ol className="section-nav">
                {SECTIONS.map((section) => {
                  const required = section.questions.filter((q) => q.required && isVisible(q, values));
                  const done = required.every((q) => isAnswered(q, values));
                  return (
                    <li key={section.id}>
                      <a href={`#section-${section.id}`} className={done ? "section-nav__link--done" : undefined}>
                        <span className="section-nav__letter" aria-hidden="true">
                          {done ? "✓" : section.letter}
                        </span>
                        <span>
                          {section.title}
                          {done && <span className="visually-hidden"> (complété)</span>}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </aside>

            <form className="questionnaire__form" onSubmit={handleSubmit} noValidate aria-busy={status === "submitting"}>
              <p className="form-legend">
                Les réponses marquées d'un <span aria-hidden="true">*</span>
                <span className="visually-hidden">astérisque</span> sont obligatoires. Les questions ouvertes
                sont facultatives.
              </p>

              {showSummary && errorEntries.length > 0 && (
                <div ref={summaryRef} className="alert alert--error" role="alert" tabIndex={-1}>
                  <p className="alert__title">
                    {errorEntries.length === 1
                      ? "Une réponse est à compléter :"
                      : `${errorEntries.length} réponses sont à compléter :`}
                  </p>
                  <ul>
                    {errorEntries.map(([key, message]) => (
                      <li key={key}>
                        <a href={`#${fieldIdForError(key)}`}>{describeErrorKey(key)}</a> — {message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {SECTIONS.map((section) => {
                const shown = section.questions.filter((q) => isVisible(q, values));
                return (
                <section
                  key={section.id}
                  id={`section-${section.id}`}
                  className="form-section"
                  aria-labelledby={`section-${section.id}-title`}
                >
                  <header className="form-section__header">
                    <span className="form-section__badge" aria-hidden="true">
                      {section.letter}
                    </span>
                    <div>
                      <p className="form-section__kicker">
                        Section {section.letter} · questions {shown[0].number} à {shown[shown.length - 1].number}
                      </p>
                      <h3 id={`section-${section.id}-title`} className="form-section__title">
                        {section.title}
                      </h3>
                    </div>
                  </header>

                  {shown.map((question) => (
                    <QuestionField
                      key={question.id}
                      question={question}
                      label={questionLabel(question, values)}
                      choices={visibleChoices(question, values)}
                      value={values.answers[question.id]}
                      other={values.others[question.id] ?? ""}
                      error={errors[question.id]}
                      otherError={errors[`${question.id}-other`]}
                      onChange={(value) => setAnswer(question.id, value)}
                      onOtherChange={(value) => setOther(question.id, value)}
                    >
                      {question.id === CONTACT_TRIGGER.question && wantsContact(values) && (
                        <ContactFields contact={values.contact} errors={errors} onChange={setContact} />
                      )}
                    </QuestionField>
                  ))}
                </section>
                );
              })}

              {/* Champ piège : invisible et ignoré par les humains, souvent rempli par les robots. */}
              <div className="honeypot" aria-hidden="true">
                <label htmlFor="website">Ne pas remplir ce champ</label>
                <input
                  id="website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={values.website}
                  onChange={(e) => setValues((v) => ({ ...v, website: e.target.value }))}
                />
              </div>

              <div className="submit-area">
                {status === "error" && (
                  <div ref={alertRef} className="alert alert--error" role="alert" tabIndex={-1}>
                    <p className="alert__title">Votre participation n'a pas pu être envoyée.</p>
                    <p>{serverMessage}</p>
                    {errorEntries.length > 0 && (
                      <ul>
                        {errorEntries.map(([key, message]) => (
                          <li key={key}>
                            <a href={`#${fieldIdForError(key)}`}>{describeErrorKey(key)}</a> — {message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn--primary btn--large"
                  disabled={status === "submitting" || waitSeconds > 0}
                >
                  {status === "submitting" ? (
                    <>
                      <span className="spinner" aria-hidden="true" /> Envoi en cours…
                    </>
                  ) : status === "error" && waitSeconds > 0 ? (
                    `Réessayer dans ${waitSeconds} s`
                  ) : status === "error" ? (
                    "Réessayer l'envoi"
                  ) : (
                    "Envoyer mes réponses"
                  )}
                </button>
                <p className="submit-area__note">
                  Questionnaire sans engagement. Aucune offre commerciale à acheter.
                </p>
                <p className="visually-hidden" aria-live="polite">
                  {status === "submitting" ? "Envoi de vos réponses en cours." : ""}
                </p>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}

/** Libellé lisible d'une clé d'erreur pour le récapitulatif. */
function describeErrorKey(key: string): string {
  const contactLabels: Record<string, string> = {
    "contact.fullName": "Nom et prénom",
    "contact.company": "Nom de l'entreprise",
    "contact.email": "Adresse email",
    "contact.phone": "Téléphone",
  };
  if (contactLabels[key]) return contactLabels[key];
  const isOther = key.endsWith("-other");
  const question = QUESTIONS.find((q) => q.id === (isOther ? key.slice(0, -"-other".length) : key));
  if (question) return `Question ${question.number}${isOther ? " (précision « Autre »)" : ""}`;
  return "Formulaire";
}
