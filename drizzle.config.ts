import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/donnees/schema.ts",
  out: "./src/donnees/migrations",
});
