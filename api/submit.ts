/**
 * Fonction Vercel — POST /api/submit
 *
 * Reçoit une participation au questionnaire, la valide (mêmes règles que le
 * navigateur et que n8n), puis la transmet au webhook n8n avec le secret partagé.
 * Le navigateur ne connaît jamais l'URL ni le secret du webhook.
 *
 * Variables d'environnement :
 *   N8N_WEBHOOK_URL     URL complète du webhook n8n (obligatoire)
 *   N8N_WEBHOOK_SECRET  secret partagé, envoyé dans l'en-tête X-Bogneo-Secret (obligatoire)
 *   N8N_TIMEOUT_MS      délai d'attente maximal de n8n, en ms (facultatif, défaut 8000)
 *
 * Protections : plafond par adresse IP (pare-feu Vercel + mémoire), jeton anti-robots
 * signé avec délai minimal de remplissage, champ piège, taille maximale,
 * validation stricte, et transmission à n8n des seuls champs attendus.
 *
 * Codes de réponse :
 *   200 enregistrement confirmé par n8n (après écriture Google Sheets)
 *   400 données invalides (détail par champ dans `errors`) ou jeton anti-robots refusé
 *   405 méthode non autorisée · 413 requête trop volumineuse · 415 type de contenu invalide
 *   409 la même soumission est déjà en cours de traitement
 *   429 trop d'envois depuis la même adresse IP (en-tête Retry-After)
 *   500 configuration serveur manquante
 *   502 n8n injoignable ou a refusé / échoué l'enregistrement
 *   504 n8n n'a pas répondu à temps
 */
// Imports avec extension .js : Vercel exécute ces fichiers en modules ES Node,
// qui exigent l'extension (TypeScript fait correspondre .js au fichier .ts).
import { toForwardPayload, validateSubmission, type SubmitResponse } from "../shared/validation.js";
import { checkFormToken } from "../server/form-token.js";
import { createLimiter } from "../server/rate-limit.js";

export const SECRET_HEADER = "X-Bogneo-Secret";
const MAX_BODY_BYTES = 32 * 1024;
const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Soumissions en cours de traitement sur cette instance. Empêche deux envois
 * simultanés du même identifiant ; la déduplication durable (entre instances
 * et entre tentatives) est assurée par n8n à partir de l'identifiant.
 */
const inFlight = new Set<string>();

/**
 * Au plus 8 envois par adresse IP sur 15 minutes (une personne n'en fait qu'un,
 * plus quelques réessais). En mémoire : propre à chaque instance de la fonction
 * (Vercel réutilise une instance pour de nombreux appels) ; la barrière principale
 * est la règle de limitation du pare-feu Vercel (docs/deploiement-vercel.md).
 */
export const limiter = createLimiter(8, 15 * 60 * 1000);

function json(status: number, body: SubmitResponse, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

/**
 * Adresses du webhook à essayer, dans l'ordre. n8n expose le même workflow sur
 * /webhook/… quand il est activé (production) et sur /webhook-test/… pendant un
 * test (« Execute workflow »). Quelle que soit la variante configurée dans
 * N8N_WEBHOOK_URL, on essaie d'abord la production, puis le test.
 */
export function webhookCandidates(configured: string): string[] {
  const match = /^(.*\/)webhook(?:-test)?(\/.*)$/.exec(configured);
  if (!match) return [configured];
  return [`${match[1]}webhook${match[2]}`, `${match[1]}webhook-test${match[2]}`];
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

const RETRY_HINT = "Vos réponses sont conservées : vous pouvez réessayer dans quelques instants.";

/**
 * Adresse IP du visiteur. Vercel remplace lui-même `x-real-ip` et
 * `x-forwarded-for` par l'adresse réelle : un visiteur ne peut pas les falsifier.
 */
function clientIp(req: Request): string {
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "inconnue"
  );
}

export async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return json(405, { success: false, message: "Méthode non autorisée." }, { Allow: "POST" });
  }

  const quota = limiter.hit(clientIp(req));
  if (!quota.allowed) {
    console.warn("[submit] plafond d'envois atteint pour une adresse IP.");
    return json(
      429,
      {
        success: false,
        message: "Trop d'envois depuis votre connexion. Merci de réessayer dans quelques minutes.",
        retryAfter: quota.retryAfter,
      },
      { "Retry-After": String(quota.retryAfter) },
    );
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json(415, { success: false, message: "Format de requête non pris en charge." });
  }

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json(413, { success: false, message: "Les données envoyées sont trop volumineuses." });
  }

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json(400, { success: false, message: "Format de données invalide." });
  }

  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!webhookUrl || !secret) {
    console.error("[submit] N8N_WEBHOOK_URL ou N8N_WEBHOOK_SECRET non défini.");
    return json(500, {
      success: false,
      message: "Le service d'enregistrement n'est pas configuré. " + RETRY_HINT,
    });
  }
  // Variable mal renseignée (souvent : URL et secret inversés). On n'affiche jamais
  // sa valeur dans le journal : elle pourrait contenir le secret.
  if (!isHttpUrl(webhookUrl)) {
    console.error(
      "[submit] N8N_WEBHOOK_URL n'est pas une adresse http(s) valide : vérifier qu'elle n'a pas été inversée avec N8N_WEBHOOK_SECRET, puis redéployer.",
    );
    return json(500, {
      success: false,
      message: "Le service d'enregistrement n'est pas configuré. " + RETRY_HINT,
    });
  }

  // Champ piège : rejet immédiat, avant tout autre traitement.
  const token = (input as { formToken?: unknown } | null)?.formToken;
  const result = validateSubmission(input);
  if (!result.ok && result.errors._form === "Soumission refusée.") {
    return json(400, { success: false, message: "Soumission refusée.", errors: result.errors });
  }

  const tokenCheck = checkFormToken(token, secret);
  if (!tokenCheck.ok) {
    console.warn(`[submit] jeton anti-robots refusé (${tokenCheck.reason}).`);
    const message =
      tokenCheck.reason === "too-fast"
        ? "Votre envoi a été trop rapide. Merci de patienter quelques secondes avant de réessayer."
        : "La page doit être rechargée avant l'envoi. " + RETRY_HINT;
    return json(400, { success: false, message, errors: { _token: tokenCheck.reason } }, {});
  }

  if (!result.ok) {
    return json(400, {
      success: false,
      message: "Certaines réponses sont incomplètes ou invalides.",
      errors: result.errors,
    });
  }

  const { submissionId } = result.data;
  if (inFlight.has(submissionId)) {
    return json(409, {
      success: false,
      message: "Votre participation est déjà en cours d'envoi. Merci de patienter quelques secondes.",
    });
  }

  const timeoutMs = Number(process.env.N8N_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  inFlight.add(submissionId);

  try {
    // Seuls les champs attendus, déjà validés et nettoyés, sont transmis (avec la
    // version du questionnaire) ; n8n refait la même validation avant d'écrire.
    const forwarded = toForwardPayload(result.data);
    let res!: Response;
    const candidates = webhookCandidates(webhookUrl);
    for (const [index, url] of candidates.entries()) {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", [SECRET_HEADER]: secret },
        body: JSON.stringify(forwarded),
        signal: controller.signal,
      });
      // 404 : webhook non enregistré dans n8n, donc rien n'a été écrit : on peut essayer l'autre adresse.
      if (res.status !== 404 || index === candidates.length - 1) {
        if (index > 0 && res.status !== 404) {
          console.warn(
            `[submit] ATTENTION : le workflow n8n n'est pas activé, envoi via l'adresse de test (${new URL(url).pathname}). Activez le workflow dans n8n.`,
          );
        }
        break;
      }
      await res.body?.cancel();
    }

    let body: { success?: unknown; errors?: unknown } | null = null;
    try {
      body = (await res.json()) as { success?: unknown; errors?: unknown };
    } catch {
      body = null;
    }

    if (res.ok && body?.success === true) {
      console.info(`[submit] ${submissionId} enregistrée.`);
      return json(200, { success: true, message: "Réponse enregistrée" });
    }

    const n8nErrors =
      body && typeof body.errors === "object" && body.errors !== null ? Object.keys(body.errors) : [];
    if (res.status === 401 || res.status === 403) {
      console.error(`[submit] ${submissionId} refusée par n8n (${res.status}) : vérifier le secret partagé.`);
    } else if (n8nErrors.includes("_schema")) {
      console.error(
        `[submit] ${submissionId} : le workflow n8n n'est pas à jour. Lancer npm run build:n8n puis réimporter le workflow dans n8n.`,
      );
    } else if (res.status === 404) {
      console.error(
        `[submit] ${submissionId} : webhook n8n introuvable (404) : le workflow n'est ni activé, ni en écoute (« Execute workflow »).`,
      );
    } else if (n8nErrors.length > 0) {
      console.error(`[submit] ${submissionId} : n8n a refusé les champs ${n8nErrors.join(", ")} (HTTP ${res.status}).`);
    } else {
      console.error(`[submit] ${submissionId} : échec n8n (HTTP ${res.status}).`);
    }
    return json(502, {
      success: false,
      message: "Impossible d'enregistrer votre réponse pour le moment. " + RETRY_HINT,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      console.error(`[submit] ${submissionId} : n8n n'a pas répondu en ${timeoutMs} ms.`);
      // n8n peut encore être en train d'enregistrer : on fait patienter avant un réessai.
      return json(
        504,
        {
          success: false,
          message: "Le service d'enregistrement met trop de temps à répondre. " + RETRY_HINT,
          retryAfter: 15,
        },
        { "Retry-After": "15" },
      );
    }
    // Seulement le type d'erreur réseau : le message brut peut reprendre l'adresse appelée.
    const code = (error as { cause?: { code?: unknown } }).cause?.code;
    console.error(`[submit] ${submissionId} : n8n injoignable (${typeof code === "string" ? code : (error as Error).name}).`);
    return json(502, {
      success: false,
      message: "Le service d'enregistrement est momentanément indisponible. " + RETRY_HINT,
    });
  } finally {
    clearTimeout(timer);
    inFlight.delete(submissionId);
  }
}

/** Point d'entrée Vercel. Les autres méthodes reçoivent 405 de Vercel. */
export function POST(req: Request): Promise<Response> {
  return handler(req);
}
