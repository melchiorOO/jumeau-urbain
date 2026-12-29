import type { Metadata } from "next";
import { EnTete } from "@/composants/EnTete";
import { Signaler } from "./Signaler";

export const metadata: Metadata = { title: "Signaler un problème" };

export default function PageSignaler() {
  return (
    <>
      <EnTete espace="Habitant" compact />
      <Signaler />
    </>
  );
}
