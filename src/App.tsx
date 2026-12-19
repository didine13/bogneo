import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Difficulties } from "./components/Difficulties";
import { CustomerJourney } from "./components/CustomerJourney";
import { Questionnaire } from "./components/questionnaire/Questionnaire";
import { Footer } from "./components/Footer";
import { PrivacyPage } from "./components/PrivacyPage";
import { SITE } from "./config/site";

/** Page unique ; seule la politique de confidentialité a sa propre adresse. */
export default function App() {
  const isPrivacyPage = window.location.pathname.replace(/\/+$/, "") === SITE.privacyPolicyPath;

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
