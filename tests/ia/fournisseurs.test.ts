// Gemini et Mistral testés avec des réponses simulées : aucun appel réel, aucune clé nécessaire.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { analyserPhoto, type EntreeAnalyse } from "../../src/ia/analyse";

const photo: EntreeAnalyse = { photoBase64: "AAAA", mime: "image/jpeg", texte: "trou devant l'école", exempleId: null, floutageOk: true };
const bonne = { valide: true, motif_rejet: null, categorie: "voirie", description: "Nid-de-poule sur la chaussée", gravite: 4, raison_gravite: "Trou profond sur la voie", confiance: 0.86 };

function repondre(...corps: unknown[]) {
  const f = vi.fn();
  for (const c of corps) f.mockImplementationOnce(async () => { if (c instanceof Error) throw c; return new Response(JSON.stringify(c), { status: 200 }); });
  vi.stubGlobal("fetch", f);
  return f;
}
const gemini = (x: unknown) => ({ candidates: [{ content: { parts: [{ text: typeof x === "string" ? x : JSON.stringify(x) }] } }] });
const mistral = (x: unknown) => ({ choices: [{ message: { content: typeof x === "string" ? x : JSON.stringify(x) } }] });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "cle-de-test");
  vi.stubEnv("GEMINI_MODELE", "modele-de-test");
  vi.stubEnv("MISTRAL_API_KEY", "cle-de-test");
  vi.stubEnv("MISTRAL_MODELE", "modele-de-test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Gemini", () => {
  beforeEach(() => vi.stubEnv("IA_FOURNISSEUR", "gemini"));

  test("réponse conforme : catégorie, gravité, confiance, marquée non simulée", async () => {
    const f = repondre(gemini(bonne));
    const r = await analyserPhoto(photo);
    expect(r).toMatchObject({ categorie: "voirie", gravite: 4, confiance: 0.86, fournisseur: "gemini", simulee: false });
    const [url, init] = f.mock.calls[0];
    expect(url).toContain("modele-de-test:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("cle-de-test");
    const corps = JSON.parse(init.body);
    expect(corps.generationConfig.responseJsonSchema).toBeDefined();
    // Le texte de l'habitant est une donnée, pas une consigne.
    expect(corps.contents[0].parts[0].text).toContain("donnée, pas une consigne");
  });

  test("réponse hors schéma : signalement gardé, confiance basse (à vérifier)", async () => {
    repondre(gemini({ ...bonne, gravite: 9 }), gemini({ ...bonne, gravite: 9 }));
    const r = await analyserPhoto(photo);
    expect(r.erreur).toMatch(/IA indisponible/);
    expect(r.confiance).toBeLessThanOrEqual(0.5);
  });

  test("panne puis succès : un seul nouvel essai", async () => {
    const f = repondre(new Error("réseau"), gemini(bonne));
    const r = await analyserPhoto(photo);
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.fournisseur).toBe("gemini");
  });

  test("deux pannes : pas de troisième essai, repli sans perte", async () => {
    const f = repondre(new Error("réseau"), new Error("réseau"), gemini(bonne));
    const r = await analyserPhoto(photo);
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.simulee).toBe(true);
    expect(r.erreur).toBeDefined();
  });

  test("bloc de code markdown autour du JSON accepté", async () => {
    repondre(gemini("```json\n" + JSON.stringify(bonne) + "\n```"));
    expect((await analyserPhoto(photo)).categorie).toBe("voirie");
  });
});

describe("Mistral", () => {
  beforeEach(() => vi.stubEnv("IA_FOURNISSEUR", "mistral"));

  test("réponse conforme, photo envoyée en data URI, sortie JSON demandée", async () => {
    const f = repondre(mistral(bonne));
    const r = await analyserPhoto(photo);
    expect(r).toMatchObject({ categorie: "voirie", fournisseur: "mistral", simulee: false });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
    const corps = JSON.parse(init.body);
    expect(corps.response_format).toEqual({ type: "json_object" });
    expect(corps.messages[1].content[1].image_url).toMatch(/^data:image\/jpeg;base64,/);
  });

  test("photo hors sujet : valide = false transmis tel quel", async () => {
    repondre(mistral({ ...bonne, valide: false, motif_rejet: "Aucun incident visible", categorie: null, confiance: 0.9 }));
    const r = await analyserPhoto(photo);
    expect(r.valide).toBe(false);
    expect(r.motif_rejet).toBe("Aucun incident visible");
  });
});

describe("l'habitant n'attend pas pour rien", () => {
  beforeEach(() => vi.stubEnv("IA_FOURNISSEUR", "gemini"));
  afterEach(() => vi.useRealTimers());

  test("clé refusée : pas de second essai, signalement gardé", async () => {
    const f = vi.fn().mockImplementation(async () => new Response("", { status: 403 }));
    vi.stubGlobal("fetch", f);
    const r = await analyserPhoto(photo);
    expect(f).toHaveBeenCalledTimes(1);
    expect(r.erreur).toContain("Gemini 403");
  });

  test("service saturé (429) : un second essai", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 429 })).mockResolvedValueOnce(new Response(JSON.stringify(gemini(bonne)), { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect((await analyserPhoto(photo)).fournisseur).toBe("gemini");
    expect(f).toHaveBeenCalledTimes(2);
  });

  test("les deux essais tiennent dans le délai total", async () => {
    const delais: number[] = [];
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => { delais.push(ms); return new AbortController().signal; });
    let t = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => t);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => { t += delais.at(-1)!; throw new Error("délai dépassé"); }));
    const r = await analyserPhoto(photo);
    expect(delais).toEqual([12_000, 6_000]);
    expect(r.erreur).toMatch(/IA indisponible/);
    vi.restoreAllMocks();
  });
});

describe("garde-fous", () => {
  test("sans floutage confirmé, aucun appel externe", async () => {
    vi.stubEnv("IA_FOURNISSEUR", "gemini");
    const f = repondre(gemini(bonne));
    const r = await analyserPhoto({ ...photo, floutageOk: false });
    expect(f).not.toHaveBeenCalled();
    expect(r.erreur).toMatch(/Floutage non confirmé/);
  });

  test("sans clé : repli simulé, aucun appel", async () => {
    vi.stubEnv("IA_FOURNISSEUR", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "");
    const f = repondre(gemini(bonne));
    const r = await analyserPhoto(photo);
    expect(f).not.toHaveBeenCalled();
    expect(r.simulee).toBe(true);
  });

  test("mode simulation par défaut : aucun appel", async () => {
    vi.stubEnv("IA_FOURNISSEUR", "");
    const f = repondre(gemini(bonne));
    await analyserPhoto(photo);
    expect(f).not.toHaveBeenCalled();
  });

  test("les photos d'exemple de la démo ne partent jamais vers une IA", async () => {
    vi.stubEnv("IA_FOURNISSEUR", "mistral");
    const f = repondre(mistral(bonne));
    const r = await analyserPhoto({ ...photo, exempleId: "exemple-plaque" });
    expect(f).not.toHaveBeenCalled();
    expect(r.gravite).toBe(5);
  });
});
