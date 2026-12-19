/**
 * Plafond d'envois par adresse IP, en mémoire.
 *
 * Complète la règle de limitation de Netlify (déclarée dans `config.rateLimit`
 * des fonctions, appliquée en production avant même l'exécution) : il fonctionne
 * aussi en local et impose une fenêtre plus longue. En mémoire, il est propre à
 * chaque instance de la fonction ; c'est une seconde barrière, pas la seule.
 * Les adresses IP ne sont conservées que sous forme d'empreinte, et pas plus
 * longtemps que la fenêtre.
 */
import { createHash } from "node:crypto";

export interface Limiter {
  /** Enregistre une tentative ; renvoie le délai d'attente en secondes si le plafond est atteint. */
  hit(ip: string, now?: number): { allowed: true } | { allowed: false; retryAfter: number };
  reset(): void;
}

export function createLimiter(maxHits: number, windowMs: number): Limiter {
  const hits = new Map<string, number[]>();
  return {
    hit(ip, now = Date.now()) {
      const id = createHash("sha256").update(ip).digest("base64url").slice(0, 16);
      const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= maxHits) {
        hits.set(id, recent);
        return { allowed: false, retryAfter: Math.ceil((recent[0] + windowMs - now) / 1000) };
      }
      recent.push(now);
      hits.set(id, recent);
      if (hits.size > 10_000) {
        for (const [k, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(k);
      }
      return { allowed: true };
    },
    reset() {
      hits.clear();
    },
  };
}
