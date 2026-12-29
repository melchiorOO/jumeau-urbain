// Avant les tests : données de démonstration fraîches dans la base de test (.donnees/e2e).
import { request } from "@playwright/test";
import { CODES } from "../../playwright.config";

export default async function preparation() {
  const ctx = await request.newContext({ baseURL: "http://localhost:3100" });
  const s = await ctx.post("/api/session", { data: { code: CODES.mairie } });
  if (!s.ok()) throw new Error(`Connexion mairie impossible : ${s.status()}`);
  const r = await ctx.post("/api/demo", { data: { action: "charger", aussiTerrain: true } });
  if (!r.ok()) throw new Error(`Chargement de la démo impossible : ${r.status()}`);
  await ctx.dispose();
}
