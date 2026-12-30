import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite embarque son propre moteur WebAssembly : on le laisse hors du bundle serveur.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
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
