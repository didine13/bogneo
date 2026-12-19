/**
 * Fonction Vercel — GET /api/form-token
 * Délivre le jeton anti-robots du formulaire (voir server/form-token.ts).
 */
import { issueFormToken } from "../server/form-token.js";

export async function handler(req: Request): Promise<Response> {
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

/** Point d'entrée Vercel. Les autres méthodes reçoivent 405 de Vercel. */
export function GET(req: Request): Promise<Response> {
  return handler(req);
}
