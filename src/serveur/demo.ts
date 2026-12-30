// Données de démonstration (origine « synthetique ») : les retirer, puis les recharger si demandé.
import { base } from "../donnees/db";
import { chargerDemo, nombreIncidents, viderDemo } from "../donnees/demo";
import { ville } from "./ville";

export async function rejouerDemo(action: "charger" | "reinitialiser", aussiTerrain: boolean) {
  const db = await base();
  const retires = await viderDemo(db, aussiTerrain);
  if (action === "charger") await chargerDemo(db, await ville());
  return { action, retires, incidents: await nombreIncidents(db) };
}
