import type { Metadata, Viewport } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./globals.css";
import { NOM_PRODUIT } from "@/config/produit";
import { EnregistrementServiceWorker } from "@/composants/EnregistrementServiceWorker";
import { ActivationAppui } from "@/composants/ActivationAppui";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: NOM_PRODUIT, template: `%s · ${NOM_PRODUIT}` },
  description: "Prototype de jumeau numérique de l'état des rues et des équipements d'une ville : les habitants signalent, les agents confirment, la mairie décide.",
  openGraph: { type: "website", locale: "fr_FR", siteName: NOM_PRODUIT },
  icons: { icon: "/icone.svg", apple: "/icone-192.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-center" visibleToasts={3} gap={10} toastOptions={{ className: "!font-sans !text-base !font-semibold !shadow-forte" }} />
        <EnregistrementServiceWorker />
        <ActivationAppui />
      </body>
    </html>
  );
}
