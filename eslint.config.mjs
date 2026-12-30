import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Bibliothèques copiées telles quelles par scripts/preparer.ts.
    "public/vendor/**",
    // Site préparé par la commande de mise en ligne.
    ".netlify/**",
  ]),
]);

export default eslintConfig;
