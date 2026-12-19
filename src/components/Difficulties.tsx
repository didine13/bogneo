import type { ReactNode } from "react";

interface Situation {
  title: string;
  icon: ReactNode;
  tone: "mint" | "violet";
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Situations présentées comme des hypothèses à vérifier, pas comme des constats. */
const SITUATIONS: Situation[] = [
  {
    title: "Les demandes clients arrivent par différents canaux.",
    tone: "mint",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path {...stroke} d="M3 5h5M3 12h5M3 19h5M8 5c4 0 4 7 8 7M8 19c4 0 4-7 8-7M8 12h8" />
        <circle {...stroke} cx="19" cy="12" r="2.5" />
      </svg>
    ),
  },
  {
    title: "Les informations nécessaires pour établir un devis sont parfois incomplètes.",
    tone: "violet",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path {...stroke} d="M6 3h8l4 4v14H6z" />
        <path {...stroke} d="M9 11h6M9 15h2" />
        <path {...stroke} strokeDasharray="2 2.5" d="M13 15h2" />
      </svg>
    ),
  },
  {
    title: "Les échanges avec les clients sont dispersés.",
    tone: "mint",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect {...stroke} x="2.5" y="3.5" width="9" height="6.5" rx="2" />
        <rect {...stroke} x="12.5" y="8.5" width="9" height="6.5" rx="2" />
        <rect {...stroke} x="4.5" y="14" width="8" height="6.5" rx="2" />
      </svg>
    ),
  },
  {
    title: "Les devis envoyés nécessitent des relances.",
    tone: "violet",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path {...stroke} d="M20 12a8 8 0 1 1-2.35-5.65" />
        <path {...stroke} d="M20 4v4h-4" />
        <path {...stroke} d="M12 8v4l2.5 2" />
      </svg>
    ),
  },
  {
    title: "Les avis clients, décisifs pour être choisi, sont rarement demandés après un chantier.",
    tone: "mint",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path {...stroke} d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" />
        <path {...stroke} d="m12 6.6 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" />
      </svg>
    ),
  },
  {
    title: "Le suivi des demandes manque parfois de visibilité.",
    tone: "violet",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path {...stroke} d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
        <circle {...stroke} cx="19" cy="6" r="2.5" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    title: "Les tâches administratives prennent du temps sur le travail métier.",
    tone: "mint",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect {...stroke} x="4" y="4" width="16" height="5" rx="1.5" />
        <rect {...stroke} x="4" y="11" width="16" height="5" rx="1.5" />
        <path {...stroke} d="M8 20h8" />
      </svg>
    ),
  },
];

export function Difficulties() {
  return (
    <section id="difficultes" className="section section--pearl" aria-labelledby="difficultes-title">
      <div className="container">
        <header className="section__header">
          <p className="eyebrow">Ce que nous cherchons à comprendre</p>
          <h2 id="difficultes-title" className="section__title">
            Où perdez-vous le plus de temps dans votre activité&nbsp;?
          </h2>
          <p className="section__intro">
            Voici quelques situations que nous souhaitons vérifier auprès des professionnels. Elles ne
            concernent pas forcément tout le monde : c'est justement votre retour qui nous dira ce qui
            compte vraiment.
          </p>
        </header>

        <ul className="situations">
          {SITUATIONS.map((s) => (
            <li key={s.title} className="situation">
              <span className={`situation__icon situation__icon--${s.tone}`}>{s.icon}</span>
              <p className="situation__title">{s.title}</p>
            </li>
          ))}
        </ul>

        <p className="section__aside">
          Vous vous reconnaissez dans certaines situations, ou pas du tout ?{" "}
          <a href="#questionnaire">Dites-le-nous dans le questionnaire.</a>
        </p>
      </div>
    </section>
  );
}
