"use client";
// Écran de code pour les espaces agent et mairie. Le contrôle réel est fait côté serveur, sur chaque route.
import { useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { appeler, ErreurAppel } from "@/client/api";

type Role = "agent" | "mairie";

export function AccesProtege({ role, children }: { role: Role; children: (session: { role: Role }) => ReactNode }) {
  const [session, setSession] = useState<{ role: Role } | null | undefined>(undefined);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    appeler<{ role: Role } | null>("/api/session")
      .then(setSession)
      .catch(() => setSession(null));
  }, []);

  const suffisant = session && (role === "agent" || session.role === "mairie");
  if (session === undefined) return <p className="p-8 text-center text-texte-2">Chargement…</p>;
  if (suffisant) return <>{children(session)}</>;

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setMessage(null);
    try {
      const s = await appeler<{ role: Role }>("/api/session", { method: "POST", json: { code } });
      if (role === "mairie" && s.role !== "mairie") setMessage("Ce code ouvre l'espace agent, pas l'espace mairie.");
      setSession(s);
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
          <h1 className="text-xl">Espace {role === "agent" ? "agent municipal" : "mairie"}</h1>
        </div>
        <p className="text-texte-2">Saisissez le code de démonstration donné par l&apos;équipe. Sur votre ordinateur, il s&apos;affiche dans le terminal au lancement (<code>npm run v1</code>).</p>
        <label className="block">
          <span className="mb-1 block font-semibold">Code d&apos;accès</span>
          <input className="champ text-lg tracking-widest" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        {message && <p role="alert" className="text-danger">{message}</p>}
        <button className="bouton-principal w-full" disabled={envoi || !code}>Entrer</button>
      </form>
    </main>
  );
}
