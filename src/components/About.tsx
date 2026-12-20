/**
 * Présentation de la porteuse du projet (prénom seul, sans photo ni initiales).
 * Uniquement ce qu'elle a indiqué elle-même : conseil en automatisation et IA,
 * solutions sur mesure, récolte d'avis clients mise en avant. Aucun client,
 * chiffre, diplôme ou référence n'est ajouté.
 */
const APPROACH = [
  {
    title: "Comprendre d'abord",
    text: "Partir de votre quotidien, de vos outils et de vos habitudes, avant toute solution.",
  },
  {
    title: "Concevoir sur mesure",
    text: "Des automatisations pensées pour votre façon de travailler, pas un outil générique de plus.",
  },
  {
    title: "Transformer les processus",
    text: "Moins de tâches répétitives, plus de temps pour votre métier et vos clients.",
  },
];

export function About() {
  return (
    <section id="qui-suis-je" className="section about" aria-labelledby="about-title">
      <div className="container about__inner">
        <div className="about__intro">
          <p className="eyebrow">Qui suis-je&nbsp;?</p>
          <h2 id="about-title" className="section__title about__title">
            Elodine
          </h2>
          <p className="about__role">Conseil en automatisation et intelligence artificielle</p>

          <aside className="about__highlight" aria-labelledby="about-highlight-title">
            <span className="about__highlight-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
                />
              </svg>
            </span>
            <div>
              <p id="about-highlight-title" className="about__highlight-title">
                Au cœur du projet : la récolte d'avis clients
              </p>
              <p className="about__highlight-text">
                Les avis de vos clients aident de nouveaux clients à vous choisir. Pourtant, après un chantier,
                on pense rarement à les demander. Faciliter et automatiser cette demande, au bon moment, fait
                partie des pistes que je veux explorer avec vous.
              </p>
            </div>
          </aside>
        </div>

        <div className="about__body">
          <p className="about__lead">
            J'accompagne les entreprises en automatisation et en IA&nbsp;: je conçois des solutions
            d'automatisation <strong>sur mesure</strong> qui transforment les processus.
          </p>
          <p>
            Avec Bogneo, je m'intéresse aux artisans et aux petites entreprises du BTP. Avant de proposer quoi
            que ce soit, je veux comprendre ce qui vous fait réellement perdre du temps&nbsp;: c'est tout
            l'objet de ce questionnaire.
          </p>

          <ul className="about__approach">
            {APPROACH.map((item, index) => (
              <li key={item.title}>
                <span className="about__step" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <p className="about__approach-title">{item.title}</p>
                  <p className="about__approach-text">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
