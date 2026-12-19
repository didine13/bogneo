interface Stage {
  id: string;
  step: string;
  title: string;
  tone: "violet" | "mint" | "blue";
  items: string[];
}

const STAGES: Stage[] = [
  {
    id: "avant",
    step: "01",
    title: "Avant le devis",
    tone: "violet",
    items: [
      "Réception des demandes.",
      "Réponse aux premières sollicitations.",
      "Qualification du besoin.",
      "Collecte des informations et des photos.",
      "Organisation des visites et rendez-vous.",
      "Gestion des demandes qui n'aboutissent pas.",
    ],
  },
  {
    id: "pendant",
    step: "02",
    title: "Pendant le devis",
    tone: "mint",
    items: [
      "Préparation du devis.",
      "Échanges avec le client.",
      "Demandes d'informations complémentaires.",
      "Envoi du devis.",
      "Gestion des modifications.",
      "Suivi de la décision.",
      "Relances.",
    ],
  },
  {
    id: "apres",
    step: "03",
    title: "Après le devis",
    tone: "blue",
    items: [
      "Gestion des devis acceptés ou refusés.",
      "Communication avant les travaux.",
      "Information du client pendant l'intervention.",
      "Suivi après l'intervention.",
      "Récolte des avis clients.",
      "Fidélisation.",
    ],
  },
];

export function CustomerJourney() {
  return (
    <section id="relation-client" className="section" aria-labelledby="relation-client-title">
      <div className="container">
        <header className="section__header">
          <p className="eyebrow">Le cœur du projet</p>
          <h2 id="relation-client-title" className="section__title">
            La relation client ne s'arrête pas à l'envoi du devis.
          </h2>
          <p className="section__intro">
            Nous étudions l'ensemble du parcours, du premier contact jusqu'au suivi après les travaux. Ces
            étapes décrivent ce que nous cherchons à comprendre : il ne s'agit pas de fonctionnalités
            existantes ou proposées à la vente.
          </p>
        </header>

        <ol className="journey">
          {STAGES.map((stage) => (
            <li key={stage.id} className={`journey__stage journey__stage--${stage.tone}`}>
              <div className="journey__marker" aria-hidden="true">
                <span>{stage.step}</span>
              </div>
              <div className="journey__card">
                <h3 className="journey__title">{stage.title}</h3>
                <ul className="journey__items">
                  {stage.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
