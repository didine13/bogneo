import { useEffect } from "react";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { About } from "./components/About";
import { Difficulties } from "./components/Difficulties";
import { CustomerJourney } from "./components/CustomerJourney";
import { Questionnaire } from "./components/questionnaire/Questionnaire";
import { Footer } from "./components/Footer";
import { PrivacyPage } from "./components/PrivacyPage";
import { SITE } from "./config/site";

/** Page unique ; seule la politique de confidentialité a sa propre adresse. */
export default function App() {
  const isPrivacyPage = window.location.pathname.replace(/\/+$/, "") === SITE.privacyPolicyPath;

  // Arrivée depuis une autre page avec une ancre (ex. /#questionnaire) : le navigateur
  // cherche l'ancre avant que la page soit affichée ; on s'y rend une fois le contenu prêt.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <>
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <Header variant={isPrivacyPage ? "simple" : "landing"} />
      <main id="contenu" tabIndex={-1}>
        {isPrivacyPage ? (
          <PrivacyPage />
        ) : (
          <>
            <Hero />
            <About />
            <Difficulties />
            <CustomerJourney />
            <Questionnaire />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
