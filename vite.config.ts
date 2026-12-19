/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

/**
 * Date de dernière mise à jour des mentions légales, calculée automatiquement :
 * date du dernier commit Git touchant les fichiers ci-dessous, ou à défaut (pas
 * encore de dépôt Git) leur date de dernière modification sur le disque.
 * Le texte, les informations juridiques et la liste des données collectées
 * vivent dans ces fichiers.
 */
const LEGAL_SOURCES = ["src/components/PrivacyPage.tsx", "src/config/site.ts", "shared/questionnaire.ts"];

function legalLastUpdate(): string {
  let date: Date | null = null;
  try {
    const iso = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...LEGAL_SOURCES], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (iso) date = new Date(iso);
  } catch {
    // Pas de dépôt Git : on se rabat sur les dates de modification.
  }
  date ??= new Date(Math.max(...LEGAL_SOURCES.map((f) => statSync(f).mtimeMs)));
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" }).format(date);
}

/**
 * Politique de sécurité du contenu : aucune ressource externe, aucun script inline.
 * Ajoutée uniquement au build de production (le serveur de dev de Vite a besoin
 * de scripts inline). `frame-ancestors` n'étant pas pris en charge en <meta>,
 * l'interdiction d'affichage en iframe est assurée par X-Frame-Options (netlify.toml).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

function contentSecurityPolicy(): Plugin {
  return {
    name: "bogneo-csp",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  define: {
    __LEGAL_LAST_UPDATE__: JSON.stringify(legalLastUpdate()),
  },
  build: {
    target: "es2020",
    cssCodeSplit: false,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
