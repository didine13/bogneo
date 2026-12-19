import type { ReactNode } from "react";
import { SITE } from "../config/site";
import { SHEET_COLUMNS } from "../../shared/questionnaire";

/** Affiche une valeur configurée, ou un emplacement visiblement à compléter. */
function Field({ value, label }: { value: string | null; label: string }): ReactNode {
  return value ? <>{value}</> : <mark className="placeholder">[À compléter : {label}]</mark>;
}

/** Lien externe ouvert dans un nouvel onglet, signalé aux lecteurs d'écran. */
function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> (nouvel onglet)</span>
    </a>
  );
}

/**
 * Politique de confidentialité — STRUCTURE PROVISOIRE.
 * Les informations juridiques manquantes sont des emplacements configurables
 * (src/config/site.ts). Ce texte doit être complété et validé par le
 * responsable du traitement avant la mise en ligne publique.
 */
export function PrivacyPage() {
  return (
    <article className="section legal">
      <div className="container container--narrow">
        {!SITE.privacyValidated && (
          <div className="alert alert--warning" role="note">
            <p className="alert__title">Document provisoire</p>
            <p>
              Ce document est en cours de rédaction : certaines informations restent à
              compléter et le texte doit encore être validé par le responsable du traitement.
            </p>
          </div>
        )}

        <h1 className="legal__title">Mentions légales et politique de confidentialité</h1>
        <p className="legal__meta">
          Dernière mise à jour : <Field value={SITE.privacyLastUpdate} label="date de mise à jour" />
        </p>

        <h2>Éditeur du site</h2>
        <p>
          <Field value={SITE.dataController} label="identité de l'éditeur" />
          <br />
          Contact : <Field value={SITE.contactEmail} label="adresse email de contact" />
        </p>

        <h2>Hébergeur du site</h2>
        <p>
          {SITE.siteHost.name}
          <br />
          {SITE.siteHost.address}
          <br />
          Contact : {SITE.siteHost.contact}
          <br />
          <ExternalLink href={SITE.siteHost.privacyUrl}>Politique de confidentialité de Netlify</ExternalLink>
        </p>

        <h2>Le projet</h2>
        <p>
          Bogneo est un projet numérique en phase d'exploration destiné aux artisans et petites entreprises
          du BTP. Aucun service n'est commercialisé. Ce site sert uniquement à recueillir l'avis des
          professionnels au moyen d'un questionnaire.
        </p>

        <h2>Responsable du traitement</h2>
        <p>
          <Field value={SITE.dataController} label="identité du responsable du traitement" />
          <br />
          Contact : <Field value={SITE.contactEmail} label="adresse email de contact" />
        </p>

        <h2>Données collectées</h2>
        <p>Le questionnaire recueille :</p>
        <ul>
          <li>
            vos réponses aux questions sur votre activité et votre organisation (métier, taille de
            l'entreprise, présence d'un site internet, utilisation de l'intelligence artificielle, tâches
            qui vous prennent du temps, canaux de réception des demandes, intérêt pour de nouvelles solutions) ;
          </li>
          <li>la date et l'heure d'envoi, ainsi qu'un identifiant technique de la participation.</li>
        </ul>
        <p>
          Uniquement si vous acceptez un échange (question 10) : vos nom et prénom, votre adresse email et, si vous les
          indiquez, le nom de votre entreprise et votre numéro de téléphone.
        </p>
        <p>
          Le site n'utilise ni cookie publicitaire ni outil de mesure d'audience. Les polices de caractères
          sont hébergées avec le site.
        </p>

        <h2>Finalités</h2>
        <ul>
          <li>
            Réponses au questionnaire : étudier les besoins et les difficultés des professionnels du BTP afin
            d'orienter le projet Bogneo.
          </li>
          <li>
            Coordonnées (facultatives) : vous recontacter pour organiser l'échange que vous avez accepté et
            vous tenir informé de l'évolution du projet. Elles ne servent pas à de la prospection
            commerciale et ne sont transmises à aucun tiers.
          </li>
        </ul>
        <p>
          Participer au questionnaire n'implique aucune prise de contact : vos coordonnées ne sont demandées
          que si vous acceptez l'échange.
        </p>

        <h2>Base légale</h2>
        <p>
          <Field value={SITE.legalBasis} label="base légale du traitement" />
        </p>

        <h2>Destinataires et outils utilisés</h2>
        <p>Les données sont transmises de façon chiffrée (HTTPS) et traitées au moyen des outils suivants :</p>
        <ul>
          {SITE.thirdParties.map((tp) => (
            <li key={tp.name}>
              {tp.name} : {tp.role} (
              <ExternalLink href={tp.privacyUrl}>politique de confidentialité</ExternalLink>) ;
            </li>
          ))}
          <li>
            n8n : outil d'automatisation qui reçoit les réponses et les enregistre (
            <Field value={SITE.n8nHosting} label="lieu d'hébergement de l'instance n8n" />). Aucune donnée
            n'est transmise à l'éditeur du logiciel.
          </li>
        </ul>
        <p>Vos données ne sont ni vendues, ni transmises à d'autres destinataires.</p>

        <h2>Transferts hors de l'Union européenne</h2>
        <p>
          Certains de ces prestataires sont établis aux États-Unis et peuvent y traiter des données. Ces
          transferts reposent sur les garanties prévues par le RGPD et décrites par chaque prestataire dans sa
          politique de confidentialité (liens ci-dessus), notamment le cadre de protection des données UE –
          États-Unis (Data Privacy Framework) pour Netlify et ngrok.
        </p>

        <h2>Durée de conservation</h2>
        <ul>
          <li>
            Réponses au questionnaire : <Field value={SITE.answersRetention} label="durée de conservation" />
          </li>
          <li>
            Coordonnées : <Field value={SITE.contactRetention} label="durée de conservation" />
          </li>
        </ul>

        <h2>Vos droits</h2>
        <p>
          Vous pouvez demander l'accès à vos données, leur rectification ou leur suppression, ainsi que
          retirer votre consentement, en écrivant à{" "}
          <Field value={SITE.contactEmail} label="adresse email de contact" />. Vous pouvez également
          introduire une réclamation auprès de la{" "}
          <ExternalLink href="https://www.cnil.fr/fr/plaintes">CNIL</ExternalLink>.
        </p>

        <details className="legal__details">
          <summary>Liste des informations enregistrées pour chaque participation</summary>
          <ul>
            {SHEET_COLUMNS.map((column) => (
              <li key={column}>{column}</li>
            ))}
          </ul>
        </details>

        <p>
          <a href="/" className="btn btn--primary">
            Retour au questionnaire
          </a>
        </p>
      </div>
    </article>
  );
}
