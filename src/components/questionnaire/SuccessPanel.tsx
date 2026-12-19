import { forwardRef } from "react";

/** Affiché uniquement après confirmation de l'enregistrement par le serveur. */
export const SuccessPanel = forwardRef<HTMLDivElement, { optedIn: boolean }>(function SuccessPanel(
  { optedIn },
  ref,
) {
  return (
    <div ref={ref} className="success" role="status" tabIndex={-1}>
      <span className="success__icon" aria-hidden="true">
        <svg width="36" height="36" viewBox="0 0 24 24" focusable="false">
          <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h3 className="success__title">Merci pour votre participation !</h3>
      <p>
        Vos réponses ont bien été prises en compte et vont nous aider à mieux comprendre les besoins des
        professionnels du BTP.
      </p>
      <p>L'équipe Bogneo vous remercie pour votre contribution.</p>
      {optedIn && <p className="success__extra">Nous reviendrons vers vous prochainement pour organiser cet échange.</p>}
    </div>
  );
});
