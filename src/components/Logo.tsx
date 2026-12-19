/**
 * Logo Bogneo : symbole « B » formé de deux boucles reliées par un nœud
 * (circulation de l'information) + logotype en Manrope.
 * Le même tracé est utilisé pour public/favicon.svg et public/og-image.svg.
 */
interface LogoProps {
  /** `light` : sur fond bleu profond ; `dark` : sur fond clair. */
  tone?: "light" | "dark";
  withWordmark?: boolean;
  className?: string;
}

export function LogoMark({ tone = "dark", size = 32 }: { tone?: "light" | "dark"; size?: number }) {
  const ink = tone === "light" ? "#FFFFFF" : "#202B46";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M11 7V33" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
      <path
        d="M11 7H20.5a6.5 6.5 0 0 1 0 13H11"
        stroke={ink}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 20H23.5a6.5 6.5 0 0 1 0 13H11"
        stroke="#7AE0C3"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11" cy="20" r="4.2" fill="#A6A1F8" />
    </svg>
  );
}

export function Logo({ tone = "dark", withWordmark = true, className }: LogoProps) {
  return (
    <span className={`logo logo--${tone} ${className ?? ""}`}>
      <LogoMark tone={tone} />
      {withWordmark && <span className="logo__wordmark">Bogneo</span>}
    </span>
  );
}
