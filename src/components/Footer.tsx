import { Logo } from "./Logo";
import { SITE } from "../config/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Logo tone="light" />
          <p>
            Bogneo est un projet en phase d'exploration. Aucun service n'est commercialisé : ce site sert
            uniquement à mieux comprendre les besoins des professionnels du BTP.
          </p>
        </div>
        <nav aria-label="Liens de pied de page">
          <ul className="site-footer__links">
            <li>
              <a href="/#questionnaire">Participer au questionnaire</a>
            </li>
            <li>
              <a href={SITE.privacyPolicyPath}>Mentions légales et confidentialité</a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
