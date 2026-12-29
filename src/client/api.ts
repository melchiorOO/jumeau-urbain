// Appel aux routes API depuis le navigateur, avec l'enveloppe { ok, data, erreur }.
export class ErreurAppel extends Error {
  constructor(readonly status: number, message: string, readonly details?: unknown) {
    super(message);
  }
}

export async function appeler<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...reste } = init ?? {};
  let r: Response;
  try {
    r = await fetch(url, {
      ...reste,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(reste.headers ?? {}) },
      body: json !== undefined ? JSON.stringify(json) : reste.body,
      credentials: "same-origin",
    });
  } catch {
    throw new ErreurAppel(0, "Pas de réseau. Vérifiez votre connexion puis réessayez.");
  }
  let corps: { ok: boolean; data: T; erreur: string | null; details?: unknown } | null = null;
  try {
    corps = await r.json();
  } catch {
    /* réponse non JSON */
  }
  if (!r.ok || !corps?.ok) throw new ErreurAppel(r.status, corps?.erreur ?? `Erreur ${r.status}`, corps?.details);
  return corps.data;
}
