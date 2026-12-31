"use client";
// Retrouver un signalement par son code, sans compte.
import { useState } from "react";
import { useRouter } from "next/navigation";

export function FormulaireSuivi() {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();
  function ouvrir(e: React.FormEvent) {
    e.preventDefault();
    const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (propre.length !== 8) return setMessage("Le code compte 8 lettres et chiffres. Il est affiché à la fin du signalement.");
    router.push(`/suivi/${propre}`);
  }
  return (
    <form onSubmit={ouvrir} noValidate>
      <label htmlFor="code-suivi" className="mb-2 block font-semibold">Code de suivi</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="code-suivi" className="champ bg-white min-w-0 flex-1 text-lg uppercase tracking-[0.18em] placeholder:tracking-normal placeholder:normal-case" value={code} onChange={(e) => { setCode(e.target.value); setMessage(null); }} placeholder="8 caractères" maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="code-aide" aria-invalid={!!message} />
        <button className="bouton-principal">Voir le suivi</button>
      </div>
      <p id="code-aide" role="status" className="mt-2 text-sm text-danger empty:hidden">{message}</p>
    </form>
  );
}
