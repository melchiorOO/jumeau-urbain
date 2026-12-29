import type { Metadata } from "next";
import { EspaceMairie } from "./EspaceMairie";

export const metadata: Metadata = { title: "Mairie" };

export default function PageMairie() {
  return <EspaceMairie />;
}
