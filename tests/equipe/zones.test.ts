import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { verdict, zoneDe, zones } from "../../scripts/equipe.mjs";

const suivis = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
type Zone = { id: string; chemins: string[]; partage?: boolean };
const zone = (id: string) => (zones as Zone[]).find((z) => z.id === id)!;

describe("découpage du projet", () => {
  test("chaque chemin existe, et chaque zone a son guide", () => {
    for (const z of zones as Zone[]) {
      expect(existsSync(`equipe/zones/${z.id}.md`), z.id).toBe(true);
      for (const c of z.chemins.filter(Boolean)) expect(suivis.some((f) => (c.endsWith("/") ? f.startsWith(c) : f === c)), `${z.id} : ${c}`).toBe(true);
    }
  });

  test("un chemin n'est jamais dans deux zones", () => {
    const tous = (zones as Zone[]).flatMap((z) => z.chemins);
    expect(new Set(tous).size).toBe(tous.length);
  });

  test("le chemin le plus précis l'emporte, y compris avec les barres de Windows", () => {
    expect(zoneDe("src/app/agent/MaTournee.tsx").id).toBe("agent");
    expect(zoneDe("src\\app\\agent\\conduite\\ModeConduite.tsx").id).toBe("conduite");
    expect(zoneDe("src/app/mairie/PanneauTournees.tsx").id).toBe("tournees");
    expect(zoneDe("package.json").id).toBe("socle");
  });

  test("les guides ne citent que des fichiers qui existent", () => {
    for (const z of zones as Zone[])
      for (const [, f] of readFileSync(`equipe/zones/${z.id}.md`, "utf8").matchAll(/`((?:src|tests|scripts|villes|docs|public)\/[^`\s<]*\.\w+)`/g)) expect(existsSync(f), `${z.id} : ${f}`).toBe(true);
  });
});

describe("garde avant modification", () => {
  test("zone prise par un autre : demander à l'utilisateur, avec son nom", () => {
    const v = verdict(zone("agent"), new Map([["agent", { qui: "lea", quoi: "brief" }]]), "sam");
    expect(v?.decision).toBe("ask");
    expect(v?.raison).toContain("lea");
  });
  test("zone libre : il faut la réserver ; zone à soi : rien à dire", () => {
    expect(verdict(zone("agent"), new Map(), "sam")?.decision).toBe("deny");
    expect(verdict(zone("agent"), new Map([["agent", { qui: "sam", quoi: "" }]]), "sam")).toBeNull();
  });
  test("socle : permis si on tient déjà une zone, sauf si quelqu'un d'autre tient le socle", () => {
    const mienne = ["agent", { qui: "sam", quoi: "" }] as const;
    expect(verdict(zone("socle"), new Map([mienne]), "sam")).toBeNull();
    expect(verdict(zone("socle"), new Map([mienne, ["socle", { qui: "lea", quoi: "" }]]), "sam")?.decision).toBe("ask");
  });
});
