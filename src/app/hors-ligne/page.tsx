import { WifiOff } from "lucide-react";

export const metadata = { title: "Hors ligne" };

export default function HorsLigne() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <WifiOff aria-hidden size={40} className="text-marine" />
      <h1 className="text-2xl">Pas de réseau</h1>
      <p className="text-lg text-texte-2">Le site a besoin d&apos;une connexion pour envoyer un signalement. Votre photo et votre texte restent gardés sur la page de signalement : réessayez dès que le réseau revient.</p>
    </main>
  );
}
