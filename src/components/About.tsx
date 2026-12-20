import { SITE } from "../config/site";

/**
 * Présentation de la porteuse du projet. Uniquement ce qu'elle a indiqué elle-même
 * (activité de conseil en automatisation et IA, solutions sur mesure) : aucun client,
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
  const name = SITE.dataController ?? "";
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section id="qui-suis-je" className="section about" aria-labelledby="about-title">
      <div className="container about__inner">
        <div className="about__intro">
          <span className="about__avatar" aria-hidden="true">
            {initials}
          </span>
          <div>
            <p className="eyebrow">Qui suis-je&nbsp;?</p>
            <h2 id="about-title" className="section__title about__title">
              {name}
            </h2>
            <p className="about__role">Conseil en automatisation et intelligence artificielle</p>
          </div>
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
