"use client";
// Installation facultative. Chrome et Edge donnent un vrai bouton ; ailleurs (iPhone), on montre le geste.
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

interface Invitation extends Event {
  prompt: () => Promise<unknown>;
}

export function Installer() {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [installee, setInstallee] = useState(false);
  useEffect(() => {
    const proposer = (e: Event) => { e.preventDefault(); setInvitation(e as Invitation); };
    const fini = () => { setInstallee(true); setInvitation(null); };
    window.addEventListener("beforeinstallprompt", proposer);
    window.addEventListener("appinstalled", fini);
    return () => {
      window.removeEventListener("beforeinstallprompt", proposer);
      window.removeEventListener("appinstalled", fini);
    };
  }, []);
  if (installee) return <p role="status" className="font-semibold">C&apos;est installé. L&apos;icône est avec vos autres applications.</p>;
  if (invitation) return <button className="bouton-secondaire" onClick={() => { void invitation.prompt(); setInvitation(null); }}><Download aria-hidden size={18} /> Ajouter l&apos;icône</button>;
  return (
    <ul className="space-y-1.5 text-texte-2">
      <li><strong className="text-texte">iPhone :</strong> Partager, puis « Sur l&apos;écran d&apos;accueil ».</li>
      <li><strong className="text-texte">Android :</strong> menu du navigateur, puis « Ajouter à l&apos;écran d&apos;accueil ».</li>
    </ul>
  );
}
