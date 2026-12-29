import type { Metadata, Viewport } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./globals.css";
import { NOM_PRODUIT } from "@/config/produit";
import { EnregistrementServiceWorker } from "@/composants/EnregistrementServiceWorker";

export const metadata: Metadata = {
  title: { default: NOM_PRODUIT, template: `%s · ${NOM_PRODUIT}` },
  description: "Prototype de jumeau numérique de l'état des rues et des équipements d'une ville.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#25457D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <EnregistrementServiceWorker />
      </body>
    </html>
  );
}
