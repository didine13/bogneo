import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler, SECRET_HEADER, limiter, webhookCandidates } from "../api/submit";
import { issueFormToken, MIN_FILL_MS } from "../server/form-token";
import { SCHEMA_VERSION } from "../shared/validation";
import { validPayload } from "./fixtures";

const SECRET = "secret-de-test";
/** Jeton valide : délivré il y a une minute. */
const goodToken = () => issueFormToken(SECRET, Date.now() - 60_000);

const URL_TEST = "http://n8n.test/webhook/bogneo-questionnaire";

/** Requête POST ; un jeton valide est ajouté aux objets qui n'en ont pas. */
const JSON_HEADERS = { "Content-Type": "application/json" };

function post(body: unknown, headers: Record<string, string> = JSON_HEADERS) {
  const withToken =
    typeof body === "object" && body !== null && !("formToken" in body) ? { ...body, formToken: goodToken() } : body;
  return new Request("http://localhost/api/submit", {
    method: "POST",
    headers,
    body: typeof withToken === "string" ? withToken : JSON.stringify(withToken),
  });
}

function n8nReplies(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

beforeEach(() => {
  vi.stubEnv("N8N_WEBHOOK_URL", URL_TEST);
  vi.stubEnv("N8N_WEBHOOK_SECRET", SECRET);
  limiter.reset();
  vi.stubEnv("N8N_TIMEOUT_MS", "200");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/submit", () => {
  it("transmet à n8n avec le secret et confirme le succès", async () => {
    const fetchMock = n8nReplies(200, { success: true, message: "Réponse enregistrée" });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handler(post(validPayload()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, message: "Réponse enregistrée" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL_TEST);
    expect(init.headers[SECRET_HEADER]).toBe("secret-de-test");
    expect(JSON.parse(init.body)).not.toHaveProperty("website");
  });

  it("ne transmet à n8n que les champs attendus, avec la version du questionnaire", async () => {
    const fetchMock = n8nReplies(200, { success: true });
    vi.stubGlobal("fetch", fetchMock);
    const payload = validPayload();
    const res = await handler(
      post({
        ...payload,
        pad: "x".repeat(5000),
        answers: { ...payload.answers, q99: "inconnu", q4b: ["cout"] },
        others: { ...payload.others, q2: "précision sans objet" },
      }),
    );
    expect(res.status).toBe(200);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(Object.keys(sent).sort()).toEqual(["answers", "contact", "others", "schemaVersion", "submissionId"]);
    expect(sent.schemaVersion).toBe(SCHEMA_VERSION);
    expect(sent.answers).not.toHaveProperty("q99");
    expect(sent.answers).not.toHaveProperty("q4b"); // question non affichée (IA utilisée)
    expect(sent.others).not.toHaveProperty("q2");
    expect(sent.contact).toEqual({ optIn: false });
  });

  describe("adresse du webhook (production / test)", () => {
    it("essaie la production puis le test, quelle que soit la variante configurée", () => {
      const prod = "https://x.ngrok-free.dev/webhook/bogneo-questionnaire";
      const test = "https://x.ngrok-free.dev/webhook-test/bogneo-questionnaire";
      expect(webhookCandidates(prod)).toEqual([prod, test]);
      expect(webhookCandidates(test)).toEqual([prod, test]);
    });

    it("bascule sur l'adresse de test si le workflow n'est pas activé (404)", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response('{"message":"not registered"}', { status: 404 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }));
      vi.stubGlobal("fetch", fetchMock);
      const res = await handler(post(validPayload()));
      expect(res.status).toBe(200);
      expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
        "http://n8n.test/webhook/bogneo-questionnaire",
        "http://n8n.test/webhook-test/bogneo-questionnaire",
      ]);
      expect(warn.mock.calls.flat().join(" ")).toMatch(/pas activé/);
    });

    it("n'essaie pas une seconde adresse si la production a répondu", async () => {
      const fetchMock = n8nReplies(500, { success: false });
      vi.stubGlobal("fetch", fetchMock);
      expect((await handler(post(validPayload()))).status).toBe(502);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("protections anti-robots", () => {
    it("refuse un envoi sans jeton, sans appeler n8n", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      const res = await handler(post({ ...validPayload(), formToken: undefined }));
      expect(res.status).toBe(400);
      expect((await res.json()).errors._token).toBe("missing");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("refuse un jeton falsifié", async () => {
      const forged = issueFormToken("autre-secret", Date.now() - 60_000);
      const res = await handler(post({ ...validPayload(), formToken: forged }));
      expect((await res.json()).errors._token).toBe("invalid");
    });

    it("refuse un envoi trop rapide après l'affichage", async () => {
      const res = await handler(post({ ...validPayload(), formToken: issueFormToken(SECRET, Date.now() - MIN_FILL_MS / 2) }));
      expect((await res.json()).errors._token).toBe("too-fast");
    });

    it("refuse un jeton expiré", async () => {
      const old = issueFormToken(SECRET, Date.now() - 25 * 60 * 60 * 1000);
      const res = await handler(post({ ...validPayload(), formToken: old }));
      expect((await res.json()).errors._token).toBe("expired");
    });

    it("plafonne les envois par adresse IP (429 + Retry-After)", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 })));
      const statuses: number[] = [];
      for (let i = 0; i < 9; i++) {
        const res = await handler(
          post({ ...validPayload(), submissionId: crypto.randomUUID() }, { ...JSON_HEADERS, "x-real-ip": "203.0.113.7" }),
        );
        statuses.push(res.status);
        if (res.status === 429) expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
      }
      expect(statuses.slice(0, 8).every((s) => s === 200)).toBe(true);
      expect(statuses[8]).toBe(429);
      // Une autre adresse n'est pas affectée.
      const other = await handler(post(validPayload(), { ...JSON_HEADERS, "x-forwarded-for": "198.51.100.2, 10.0.0.1" }));
      expect(other.status).toBe(200);
    });
  });

  it("refuse les méthodes autres que POST", async () => {
    const res = await handler(new Request("http://localhost/api/submit"));
    expect(res.status).toBe(405);
  });

  it("refuse un type de contenu non JSON", async () => {
    const res = await handler(post("a=b", { "Content-Type": "application/x-www-form-urlencoded" }));
    expect(res.status).toBe(415);
  });

  it("refuse un JSON mal formé", async () => {
    const res = await handler(post("{pas du json"));
    expect(res.status).toBe(400);
  });

  it("refuse une requête trop volumineuse", async () => {
    const res = await handler(post(validPayload({ others: { q1: "x".repeat(40_000) } })));
    expect(res.status).toBe(413);
  });

  it("renvoie les erreurs par champ sans appeler n8n", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const payload = validPayload();
    delete payload.answers.q10;

    const res = await handler(post(payload));
    expect(res.status).toBe(400);
    expect((await res.json()).errors.q10).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("signale une configuration manquante sans prétendre avoir enregistré", async () => {
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(500);
    expect((await res.json()).success).toBe(false);
  });

  it("signale une URL de webhook invalide (ex. inversée avec le secret) sans afficher sa valeur", async () => {
    vi.stubEnv("N8N_WEBHOOK_URL", "a1b2c3d4e5f6");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("inversée");
    expect(logged).not.toContain("a1b2c3d4e5f6");
  });

  it("renvoie 502 si n8n refuse le secret", async () => {
    vi.stubGlobal("fetch", n8nReplies(403, { message: "Authorization data is wrong!" }));
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(502);
    expect((await res.json()).success).toBe(false);
  });

  it("renvoie 502 si n8n répond 200 sans confirmer l'enregistrement", async () => {
    vi.stubGlobal("fetch", n8nReplies(200, { message: "Workflow was started" }));
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(502);
  });

  it("renvoie 502 si l'écriture Google Sheets a échoué", async () => {
    vi.stubGlobal("fetch", n8nReplies(500, { success: false, message: "Impossible d'enregistrer la réponse" }));
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(502);
  });

  it("signale clairement un workflow n8n obsolète", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", n8nReplies(400, { success: false, errors: { _schema: "obsolète" } }));
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(502);
    expect(errorLog.mock.calls.flat().join(" ")).toMatch(/workflow n8n n'est pas à jour/);
  });

  it("renvoie 502 si n8n est injoignable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(502);
  });

  it("renvoie 504 si n8n ne répond pas à temps", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_, reject) => {
            init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      ),
    );
    const res = await handler(post(validPayload()));
    expect(res.status).toBe(504);
    expect(res.headers.get("Retry-After")).toBe("15");
  });

  it("refuse un second envoi simultané de la même soumission", async () => {
    let release!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => (release = resolve))));

    const first = handler(post(validPayload()));
    await new Promise((r) => setTimeout(r, 10));
    const second = await handler(post(validPayload()));
    expect(second.status).toBe(409);

    release(new Response(JSON.stringify({ success: true }), { status: 200 }));
    expect((await first).status).toBe(200);
  });
});
