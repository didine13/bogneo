import type { SubmissionPayload, SubmitResponse } from "../../shared/validation";

export type SubmitOutcome =
  | { ok: true }
  | { ok: false; message: string; errors?: Record<string, string>; retryAfter?: number };

/** Jeton anti-robots signé par le serveur (null si indisponible). */
export async function fetchFormToken(): Promise<string | null> {
  try {
    const res = await fetch("/api/form-token", { cache: "no-store" });
    const body = (await res.json()) as { token?: unknown };
    return res.ok && typeof body.token === "string" ? body.token : null;
  } catch {
    return null;
  }
}

const ENDPOINT = "/api/submit";
/** Un peu plus long que le délai côté serveur, pour recevoir son message d'erreur. */
const CLIENT_TIMEOUT_MS = 15000;
const KEPT = "Vos réponses sont conservées : vous pouvez réessayer.";

/**
 * Envoie la participation. Ne renvoie `ok: true` que si le serveur confirme
 * explicitement l'enregistrement (`success: true`).
 */
export async function submitParticipation(payload: SubmissionPayload): Promise<SubmitOutcome> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      message: `Vous semblez hors connexion. Vérifiez votre connexion internet. ${KEPT}`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let body: Partial<SubmitResponse> | null = null;
    try {
      body = (await res.json()) as Partial<SubmitResponse>;
    } catch {
      body = null;
    }

    if (res.ok && body?.success === true) return { ok: true };

    const retryAfter =
      typeof body?.retryAfter === "number" ? body.retryAfter : Number(res.headers.get("Retry-After")) || undefined;
    return {
      retryAfter,
      ok: false,
      message:
        typeof body?.message === "string" && body.message
          ? body.message
          : `L'envoi n'a pas abouti (erreur ${res.status}). ${KEPT}`,
      errors: body?.errors,
    };
  } catch {
    if (controller.signal.aborted) {
      return { ok: false, message: `Le serveur met trop de temps à répondre. ${KEPT}`, retryAfter: 15 };
    }
    return {
      ok: false,
      message: `Connexion impossible avec le serveur. Vérifiez votre connexion internet. ${KEPT}`,
    };
  } finally {
    clearTimeout(timer);
  }
}
