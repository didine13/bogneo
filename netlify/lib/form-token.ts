/**
 * Jeton anti-robots du formulaire.
 *
 * Délivré par GET /api/form-token au chargement du questionnaire, puis renvoyé
 * avec la participation. Il est signé (HMAC) avec une clé dérivée de
 * N8N_WEBHOOK_SECRET : impossible à fabriquer sans le secret. Il impose :
 *  - d'avoir chargé la page (un script qui poste directement n'en a pas) ;
 *  - un délai minimal entre l'affichage et l'envoi (un robot remplit tout
 *    instantanément ; une personne met bien plus que quelques secondes) ;
 *  - une durée de validité maximale (un jeton ne se réutilise pas indéfiniment).
 * Aucun cookie, aucun service tiers, aucune donnée personnelle.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Délai minimal entre l'affichage du formulaire et l'envoi. */
export const MIN_FILL_MS = 8_000;
/** Durée de validité d'un jeton. */
export const MAX_TOKEN_AGE_MS = 24 * 60 * 60 * 1000;

function key(secret: string): Buffer {
  return createHash("sha256").update(`bogneo-form-token:${secret}`).digest();
}

function sign(issuedAt: number, secret: string): string {
  return createHmac("sha256", key(secret)).update(String(issuedAt)).digest("base64url");
}

export function issueFormToken(secret: string, issuedAt = Date.now()): string {
  return `${issuedAt}.${sign(issuedAt, secret)}`;
}

export type TokenCheck = { ok: true } | { ok: false; reason: "missing" | "invalid" | "too-fast" | "expired" };

export function checkFormToken(token: unknown, secret: string, now = Date.now()): TokenCheck {
  if (typeof token !== "string" || token === "") return { ok: false, reason: "missing" };
  const match = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return { ok: false, reason: "invalid" };
  const issuedAt = Number(match[1]);
  const expected = Buffer.from(sign(issuedAt, secret));
  const given = Buffer.from(match[2]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "invalid" };
  }
  const age = now - issuedAt;
  if (age < MIN_FILL_MS) return { ok: false, reason: "too-fast" };
  if (age > MAX_TOKEN_AGE_MS) return { ok: false, reason: "expired" };
  return { ok: true };
}
