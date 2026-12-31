"use client";
// Écran de code pour les espaces agent et mairie. Le contrôle réel est fait côté serveur, sur chaque route.
import { useEffect, useState, type ReactNode } from "react";
import { appeler } from "@/client/api";
import { FormulaireCode, type RoleVille } from "./FormulaireCode";

export function AccesProtege({ role, children }: { role: RoleVille; children: (session: { role: RoleVille }) => ReactNode }) {
  const [session, setSession] = useState<{ role: RoleVille } | null | undefined>(undefined);

  useEffect(() => {
    appeler<{ role: RoleVille } | null>("/api/session")
      .then(setSession)
      .catch(() => setSession(null));
  }, []);

  const suffisant = session && (role === "agent" || session.role === "mairie");
  if (session === undefined) return <p className="p-8 text-center text-texte-2">Chargement…</p>;
  if (suffisant) return <>{children(session)}</>;

  return (
    <FormulaireCode
      titre={`Espace ${role === "agent" ? "agent municipal" : "mairie"}`}
      onSession={(s) => {
        setSession(s);
        return role === "mairie" && s.role !== "mairie" ? "Ce code ouvre l'espace agent, pas l'espace mairie." : null;
      }}
    />
  );
}
