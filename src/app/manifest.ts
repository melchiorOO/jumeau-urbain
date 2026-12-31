import type { MetadataRoute } from "next";
import { NOM_PRODUIT } from "@/config/produit";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NOM_PRODUIT,
    short_name: NOM_PRODUIT,
    description: "Signaler un problème dans la rue, suivre l'état de la ville.",
    // id garde l'identité des installations déjà faites ; l'icône ouvre le signalement, qui marche aussi hors ligne.
    id: "/",
    start_url: "/signaler",
    display: "standalone",
    background_color: "#f7ebcb",
    theme_color: "#f7ebcb",
    lang: "fr",
    icons: [
      { src: "/icone.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
