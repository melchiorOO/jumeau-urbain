// Avant les tests : données de démonstration fraîches dans la base de test (.donnees/e2e).
import { request } from "@playwright/test";
import { CODES } from "../../playwright.config";
import { fichierSession } from "./outils";

export default async function preparation() {
  const ctx = await request.newContext({ baseURL: `http://localhost:${process.env.PORT_E2E ?? 3100}` });
  const s = await ctx.post("/api/session", { data: { code: CODES.mairie } });
  if (!s.ok()) throw new Error(`Connexion mairie impossible : ${s.status()}`);
  const r = await ctx.post("/api/demo", { data: { action: "charger", aussiTerrain: true } });
  if (!r.ok()) throw new Error(`Chargement de la démo impossible : ${r.status()}`);
  // Sessions gardées pour les tests : le site limite à 10 connexions par minute.
  await ctx.storageState({ path: fichierSession("mairie") });
  await ctx.dispose();
  const agent = await request.newContext({ baseURL: `http://localhost:${process.env.PORT_E2E ?? 3100}` });
  const a = await agent.post("/api/session", { data: { code: CODES.agent } });
  if (!a.ok()) throw new Error(`Connexion agent impossible : ${a.status()}`);
  await agent.storageState({ path: fichierSession("agent") });
  await agent.dispose();
}
