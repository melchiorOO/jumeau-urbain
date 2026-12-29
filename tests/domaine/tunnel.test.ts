import { expect, test } from "vitest";
import { adresseTunnel, cheminCloudflared, dureeMaxHeures } from "../../scripts/tunnel";

test("lit l'adresse du tunnel dans la sortie de cloudflared", () => {
  const sortie = "2026-12-29T23:10:00Z INF |  https://calm-river-word-test.trycloudflare.com                     |";
  expect(adresseTunnel(sortie)).toBe("https://calm-river-word-test.trycloudflare.com");
  expect(adresseTunnel("INF Starting tunnel")).toBeNull();
});

test("trouve cloudflared installé par winget", () => {
  const vu = "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe";
  expect(cheminCloudflared({ "ProgramFiles(x86)": "C:\\Program Files (x86)", PATH: "" }, (p) => p === vu)).toBe(vu);
  expect(cheminCloudflared({ PATH: "" }, () => false)).toBeNull();
});

test("le tunnel se ferme tout seul : 2 h par défaut, 8 h au plus", () => {
  expect(dureeMaxHeures([])).toBe(2);
  expect(dureeMaxHeures(["--heures", "1"])).toBe(1);
  expect(dureeMaxHeures(["--heures", "50"])).toBe(8);
});
