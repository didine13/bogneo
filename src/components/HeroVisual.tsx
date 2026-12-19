/**
 * Visuel abstrait : une information circule d'une demande client vers un devis,
 * puis vers le suivi. Formes géométriques uniquement (pas d'icône métier).
 * L'animation est désactivée si l'utilisateur préfère réduire les animations.
 */
export function HeroVisual() {
  return (
    <svg
      className="hero-visual"
      viewBox="0 0 520 460"
      role="img"
      aria-labelledby="hero-visual-title"
      focusable="false"
    >
      <title id="hero-visual-title">
        Illustration : une demande client circule vers un devis, puis vers le suivi du client.
      </title>

      {/* Flux reliant les trois étapes (dessiné sous les cartes, visible entre elles) */}
      {[
        "M150 184 C 150 226, 200 228, 262 228",
        "M380 288 C 380 336, 330 362, 274 362",
      ].map((d) => (
        <g key={d}>
          <path className="hero-visual__track" d={d} fill="none" />
          <path className="hero-visual__flow" d={d} fill="none" />
        </g>
      ))}

      {/* 1. Demande client */}
      <g className="hero-visual__card hero-visual__card--1">
        <rect x="24" y="52" width="250" height="132" rx="22" className="hero-visual__panel" />
        <circle cx="64" cy="92" r="18" fill="#A6A1F8" />
        <path d="M56 86h16a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-9l-6 5v-5h-1a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z" fill="#202B46" />
        <text x="94" y="89" className="hero-visual__label">Demande client</text>
        <text x="94" y="108" className="hero-visual__sub">Besoin · photos · adresse</text>
        <rect x="46" y="132" width="88" height="24" rx="12" className="hero-visual__chip" />
        <rect x="142" y="132" width="64" height="24" rx="12" className="hero-visual__chip" />
        <circle cx="62" cy="144" r="4" fill="#A6A1F8" />
        <circle cx="158" cy="144" r="4" fill="#7AE0C3" />
        <rect x="72" y="140" width="50" height="8" rx="4" className="hero-visual__line" />
        <rect x="168" y="140" width="28" height="8" rx="4" className="hero-visual__line" />
      </g>

      {/* 2. Devis */}
      <g className="hero-visual__card hero-visual__card--2">
        <rect x="262" y="168" width="234" height="120" rx="22" className="hero-visual__panel hero-visual__panel--accent" />
        <circle cx="302" cy="206" r="18" fill="#7AE0C3" />
        <rect x="294" y="196" width="16" height="20" rx="3" fill="#202B46" />
        <rect x="298" y="201" width="8" height="2.5" rx="1.25" fill="#7AE0C3" />
        <rect x="298" y="206" width="8" height="2.5" rx="1.25" fill="#7AE0C3" />
        <text x="332" y="203" className="hero-visual__label">Devis</text>
        <text x="332" y="222" className="hero-visual__sub">Préparé · envoyé · suivi</text>
        <rect x="284" y="246" width="190" height="10" rx="5" className="hero-visual__line" />
        <rect x="284" y="246" width="124" height="10" rx="5" fill="#7AE0C3" className="hero-visual__progress" />
      </g>

      {/* 3. Suivi */}
      <g className="hero-visual__card hero-visual__card--3">
        <rect x="24" y="300" width="250" height="124" rx="22" className="hero-visual__panel" />
        <circle cx="64" cy="340" r="18" fill="#FFFFFF" />
        <path d="m56 340 5.5 5.5 10-11" fill="none" stroke="#202B46" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <text x="94" y="337" className="hero-visual__label">Suivi client</text>
        <text x="94" y="356" className="hero-visual__sub">Avant · pendant · après</text>
        <circle cx="58" cy="392" r="6" fill="#A6A1F8" />
        <circle cx="96" cy="392" r="6" fill="#7AE0C3" />
        <circle cx="134" cy="392" r="6" className="hero-visual__dot-empty" />
        <rect x="64" y="390" width="26" height="4" rx="2" className="hero-visual__line" />
        <rect x="102" y="390" width="26" height="4" rx="2" className="hero-visual__line" />
      </g>

      {/* Nœuds de passage, posés sur le bord des cartes */}
      <circle className="hero-visual__node hero-visual__node--violet" cx="150" cy="184" r="7" />
      <circle className="hero-visual__node" cx="262" cy="228" r="7" />
      <circle className="hero-visual__node" cx="380" cy="288" r="7" />
      <circle className="hero-visual__node hero-visual__node--violet" cx="274" cy="362" r="7" />
    </svg>
  );
}
