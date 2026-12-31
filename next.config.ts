import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aucune image du site ne passe par l'optimiseur : fermé, il ne peut pas servir une photo réservée.
  images: { unoptimized: true },
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite embarque son propre moteur WebAssembly : on le laisse hors du bundle serveur.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Fichiers lus au moment de la requête : à emporter avec le serveur en ligne.
  outputFileTracingIncludes: { "/**": ["./villes/**/*.json", "./villes/**/*.geojson", "./src/donnees/migrations/**/*"] },
  outputFileTracingExcludes: { "/**": ["./.env*", "./.donnees/**/*", "./docs/**/*", "./tests/**/*", "./journal-nuit/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Caméra, position, mouvement et micro (dictée de l'agent) : seulement pour ce site.
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), accelerometer=(self), gyroscope=(self), microphone=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
