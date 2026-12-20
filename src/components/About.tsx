/**
 * Présentation de la porteuse du projet (prénom seul, sans photo ni initiales).
 * Uniquement ce qu'elle a indiqué elle-même : conseil en automatisation et IA,
 * solutions sur mesure ; la récolte d'avis clients est citée parmi les préoccupations
 * des professionnels (pas comme une offre). Aucun client,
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
        </div>

        <div className="about__body">
          <p className="about__lead">
            J'accompagne les entreprises en automatisation et en IA&nbsp;: je conçois des solutions
            d'automatisation <strong>sur mesure</strong> qui transforment les processus.
          </p>
          <p>
            Avec Bogneo, je m'intéresse au quotidien des artisans et des petites entreprises du BTP&nbsp;:
            demandes clients, devis, relances, suivi des chantiers, sans oublier <strong>la récolte d'avis
            clients</strong>, qui compte tant pour être choisi par de nouveaux clients. Avant de proposer quoi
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
