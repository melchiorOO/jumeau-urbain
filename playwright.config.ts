// Tests de bout en bout : site construit (npm run build) lancé sur le port 3100, avec une base et des codes à part.
import { defineConfig, devices } from "@playwright/test";

// PORT_E2E et BASE_E2E : pour lancer deux parties en même temps, chacune avec son serveur et sa base.
const PORT = Number(process.env.PORT_E2E ?? 3100);
export const CODES = { agent: "e2e-agent-0000", mairie: "e2e-mairie-0000" };

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 }, // carte 3D sans carte graphique : l'écran peut répondre lentement
  workers: 1, // une seule base PGlite : les tests s'enchaînent
  reporter: [["list"]],
  globalSetup: "./tests/e2e/preparation.ts",
  use: { baseURL: `http://localhost:${PORT}`, locale: "fr-FR", timezoneId: "Europe/Paris" },
  projects: [
    { name: "bureau", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /telephone/ },
    { name: "telephone", use: { ...devices["iPhone 13"], browserName: "chromium", geolocation: { longitude: 5.4474, latitude: 43.5297 }, permissions: ["geolocation"] }, testMatch: /telephone/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { PGLITE_DIR: process.env.BASE_E2E ?? ".donnees/e2e", ACCES_LIBRE: "0", IA_FOURNISSEUR: "simulation", CODE_AGENT: CODES.agent, CODE_MAIRIE: CODES.mairie, SECRET_SESSION: "e2e-secret-de-test-uniquement-0123456789abcdef" },
  },
});
