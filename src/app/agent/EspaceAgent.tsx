"use client";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";

export function EspaceAgent() {
  return (
    <>
      <EnTete espace="Agent municipal" compact />
      <AccesProtege role="agent">{() => <main className="p-4">Espace agent</main>}</AccesProtege>
    </>
  );
}
