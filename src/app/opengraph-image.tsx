import { ImageResponse } from "next/og";
import { NOM_PRODUIT } from "@/config/produit";

export const alt = `${NOM_PRODUIT} : l'état de chaque rue, tenu à jour par le terrain`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Image de partage : texte et un tracé de rues stylisé, sans logo ni blason. */
export default function Image() {
  const rues = [
    ["M60 470 L360 380 L620 420 L900 300 L1140 330", "#2E7D4F"],
    ["M120 560 L420 500 L700 540 L1000 470", "#D9730D"],
    ["M300 300 L520 360 L760 250 L1100 200", "#2E7D4F"],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "linear-gradient(180deg, #FFF0EB 0%, #F7F7FA 55%, #FFFFFF 100%)", padding: 72, fontFamily: "sans-serif" }}>
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", top: 0, left: 0 }}>
          {rues.map(([d, c]) => <path key={d} d={d} stroke={c} strokeWidth="10" fill="none" strokeLinecap="round" opacity="0.55" />)}
          <circle cx="900" cy="300" r="22" fill="#C8322F" />
          <circle cx="700" cy="540" r="16" fill="#D9730D" />
        </svg>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#1C1C24" }}>{NOM_PRODUIT}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 700, color: "#242424", lineHeight: 1.1, maxWidth: 900 }}>L&apos;état de chaque rue, tenu à jour par le terrain.</div>
          <div style={{ fontSize: 28, color: "#595959" }}>Prototype étudiant · Aix-en-Provence · sans lien officiel avec la Ville</div>
        </div>
      </div>
    ),
    size,
  );
}
