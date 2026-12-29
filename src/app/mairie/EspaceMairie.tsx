"use client";
import { AccesProtege } from "@/composants/AccesProtege";
import { EnTete } from "@/composants/EnTete";

export function EspaceMairie() {
  return (
    <>
      <EnTete espace="Mairie" compact />
      <AccesProtege role="mairie">{() => <main className="p-4">Espace mairie</main>}</AccesProtege>
    </>
  );
}
