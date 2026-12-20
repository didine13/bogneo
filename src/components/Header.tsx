import { Logo } from "./Logo";

export function Header({ variant }: { variant: "landing" | "simple" }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a href="/" className="site-header__brand" aria-label="Bogneo – accueil">
          <Logo tone="light" />
        </a>
        {variant === "landing" ? (
          <nav aria-label="Navigation principale" className="site-header__nav">
            <ul>
              <li>
                <a href="#qui-suis-je">Qui suis-je</a>
              </li>
              <li>
                <a href="#difficultes">Le constat</a>
              </li>
              <li>
                <a href="#relation-client">Relation client</a>
              </li>
              <li>
                <a href="#questionnaire" className="btn btn--mint btn--small">
                  Participer
                </a>
              </li>
            </ul>
          </nav>
        ) : (
          <a href="/" className="site-header__back">
            ← Retour au questionnaire
          </a>
        )}
      </div>
    </header>
  );
}
