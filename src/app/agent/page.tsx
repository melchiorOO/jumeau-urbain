import type { Metadata } from "next";
import { EspaceAgent } from "./EspaceAgent";

export const metadata: Metadata = { title: "Agent municipal" };

export default function PageAgent() {
  return <EspaceAgent />;
}
