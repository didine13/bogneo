/**
 * Netlify Function — GET /api/form-token
 * Délivre le jeton anti-robots du formulaire (voir netlify/lib/form-token.ts).
 */
import { issueFormToken } from "../lib/form-token";

export default async function handler(req: Request): Promise<Response> {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ message: "Méthode non autorisée." }), {
      status: 405,
      headers: { ...headers, Allow: "GET" },
    });
  }
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[form-token] N8N_WEBHOOK_SECRET non défini.");
    return new Response(JSON.stringify({ message: "Service non configuré." }), { status: 500, headers });
  }
  return new Response(JSON.stringify({ token: issueFormToken(secret) }), { status: 200, headers });
}

export const config = {
  path: "/api/form-token",
  // Production : plafond appliqué par Netlify, par adresse IP.
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
