"use client";
// Saisie d'un code d'accès. Le code dit lui-même s'il ouvre l'espace agent ou mairie ; le contrôle est fait côté serveur.
import { useState } from "react";
import { Lock } from "lucide-react";
import { appeler, ErreurAppel } from "@/client/api";

export type RoleVille = "agent" | "mairie";

export function FormulaireCode({ titre, onSession, children }: { titre: string; onSession: (s: { role: RoleVille }) => string | null; children?: React.ReactNode }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setMessage(null);
    try {
      const session = await appeler<{ role: RoleVille }>("/api/session", { method: "POST", json: { code } });
      setCode(""); // le code ne reste pas dans la page
      setMessage(onSession(session));
    } catch (err) {
      setMessage(err instanceof ErreurAppel ? err.message : "Erreur inattendue.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-fond-2 p-4">
      <form onSubmit={valider} className="carte w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2 text-marine">
          <Lock aria-hidden size={22} />
          <h1 className="text-xl">{titre}</h1>
        </div>
        <p className="text-texte-2">Saisissez le code de démonstration donné par l&apos;équipe. Sur votre ordinateur, il s&apos;affiche dans le terminal au lancement (<code>npm run v1</code>).</p>
        <label className="block">
          <span className="mb-1 block font-semibold">Code d&apos;accès</span>
          <input className="champ text-lg tracking-widest" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        {message && <p role="alert" className="text-danger">{message}</p>}
        <button className="bouton-principal w-full" disabled={envoi || !code}>Entrer</button>
        {children}
      </form>
    </main>
  );
}
