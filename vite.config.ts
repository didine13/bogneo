/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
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
 * l'interdiction d'affichage en iframe est assurée par X-Frame-Options (vercel.json).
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

/**
 * Développement local uniquement : sert /api/submit et /api/form-token en exécutant
 * les fonctions de api/ comme le fait Vercel en production (même code, mêmes
 * variables). Les variables N8N_* sont lues dans .env (à chaque appel) et ne restent que côté
 * serveur : Vite n'expose au navigateur que les variables préfixées VITE_.
 */
const LOCAL_API_ROUTES: Record<string, string> = {
  "/api/submit": "/api/submit.ts",
  "/api/form-token": "/api/form-token.ts",
};

function localApi(): Plugin {
  return {
    name: "bogneo-local-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = LOCAL_API_ROUTES[(req.url ?? "").split("?")[0]];
        if (!route) return next();
        try {
          // .env relu à chaque appel : une modification s'applique sans redémarrer.
          Object.assign(process.env, loadEnv(server.config.mode, server.config.root, "N8N_"));
          const mod = (await server.ssrLoadModule(route)) as Record<string, unknown>;
          const method = req.method ?? "GET";
          const fn = mod[method];
          if (typeof fn !== "function") {
            res.statusCode = 405;
            res.end();
            return;
          }
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
          }
          // Comme Vercel : l'adresse IP vient de la connexion, pas d'un en-tête envoyé par le client.
          headers.delete("x-forwarded-for");
          headers.set("x-real-ip", req.socket.remoteAddress ?? "local");
          const request = new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, {
            method,
            headers,
            body: method === "GET" || method === "HEAD" ? undefined : Buffer.concat(chunks),
          });
          const response = (await (fn as (r: Request) => Promise<Response>)(request)) as Response;
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          server.ssrFixStacktrace(error as Error);
          next(error);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy(), localApi()],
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
