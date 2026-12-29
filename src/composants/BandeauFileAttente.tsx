"use client";
// Bandeau « 2 actions en attente de réseau », renvoyées automatiquement au retour du réseau.
import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { nombreEnAttente, surChangement, viderFile } from "@/client/file-attente";

export function BandeauFileAttente({ onEnvoye }: { onEnvoye?: () => void }) {
  const [n, setN] = useState(nombreEnAttente);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const maj = () => {
      setN(nombreEnAttente());
      if (navigator.onLine && nombreEnAttente() > 0)
        viderFile().then((r) => {
          setN(nombreEnAttente());
          if (r.envoyes) onEnvoye?.();
          if (r.envoyes || r.refuses.length) setMessage(`${r.envoyes} action(s) envoyée(s) au retour du réseau.${r.refuses.length ? ` Refusées : ${r.refuses.join(" ; ")}` : ""}`);
        });
    };
    const t = setTimeout(maj, 0);
    const arret = surChangement(maj);
    return () => {
      clearTimeout(t);
      arret();
    };
  }, [onEnvoye]);
  if (!n && !message) return null;
  return (
    <p role="status" className="flex items-center gap-2 bg-[#fdf3ea] px-3 py-2 text-sm font-semibold text-[#7a3f06]">
      <CloudOff aria-hidden size={18} />
      {n ? `${n} action(s) en attente de réseau : elles partiront toutes seules.` : message}
    </p>
  );
}
