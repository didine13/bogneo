import { HeroVisual } from "./HeroVisual";

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__inner">
        <div className="hero__content">
          <p className="eyebrow eyebrow--light">Projet en cours d'exploration</p>
          <h1 id="hero-title" className="hero__title">
            Et si votre quotidien d'artisan était <span className="hero__highlight">plus simple</span>&nbsp;?
          </h1>
          <p className="hero__lead">
            Demandes clients, devis, relances, suivi des échanges… Nous cherchons à comprendre ce qui vous
            fait perdre du temps pour imaginer des solutions réellement utiles aux professionnels du BTP.
          </p>
          <p className="hero__text">
            Bogneo est un projet en cours d'exploration. Votre expérience peut nous aider à construire une
            solution adaptée à la réalité de votre métier.
          </p>
          <div className="hero__actions">
            <a href="#questionnaire" className="btn btn--mint btn--large">
              Participer au questionnaire
            </a>
            <p className="hero__notice">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Questionnaire sans engagement. Aucune offre commerciale à acheter.
            </p>
          </div>
        </div>
        <div className="hero__visual">
          <HeroVisual />
        </div>
      </div>
    </section>
  );
}
