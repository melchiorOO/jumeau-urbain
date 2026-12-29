import { describe, expect, it } from "vitest";
import { majEnv, masquer } from "@/serveur/fichier-env";

describe("majEnv", () => {
  it("remplace une clé existante et garde le reste", () => {
    const t = "# commentaire\nCODE_AGENT=123456\nGEMINI_API_KEY=\nIA_FOURNISSEUR=simulation   # mode\n";
    const r = majEnv(t, { GEMINI_API_KEY: "abc_DEF-123", IA_FOURNISSEUR: "gemini" });
    expect(r).toBe("# commentaire\nCODE_AGENT=123456\nGEMINI_API_KEY=abc_DEF-123\nIA_FOURNISSEUR=gemini\n");
  });
  it("ajoute une clé absente à la fin", () => {
    expect(majEnv("A=1", { GEMINI_MODELE: "gemini-flash" })).toBe("A=1\nGEMINI_MODELE=gemini-flash\n");
  });
  it("part d'un fichier vide", () => {
    expect(majEnv("", { IA_FOURNISSEUR: "simulation" })).toBe("IA_FOURNISSEUR=simulation\n");
  });
});

describe("masquer", () => {
  it("ne laisse voir que les 4 derniers caractères", () => {
    expect(masquer("AIzaSyXXXXXXXX1234")).toBe("••••1234");
    expect(masquer("")).toBeNull();
    expect(masquer(undefined)).toBeNull();
  });
});
