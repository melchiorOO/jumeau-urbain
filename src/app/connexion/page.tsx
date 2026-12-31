import type { Metadata } from "next";
import { EnTetePublic } from "../accueil/EnTetePublic";
import { Connexion } from "./Connexion";

export const metadata: Metadata = { title: "Connexion agents et mairie" };

export default function PageConnexion() {
  return (
    <>
      <EnTetePublic connexion={false} />
      <Connexion />
    </>
  );
}
