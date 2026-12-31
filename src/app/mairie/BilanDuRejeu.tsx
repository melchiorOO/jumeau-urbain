// Avant / après d'un rejeu : la même file de demandes, dans l'ordre d'arrivée puis dans l'ordre MiCiud.
import type { BilanRejeu } from "@/domaine/rejeu";

const n = (x: number) => x.toLocaleString("fr-FR");

export function BilanDuRejeu({ bilan: b }: { bilan: BilanRejeu }) {
  const lignes: [string, string, string][] = [
    ...(b.rangDangerArrivee !== null && b.rangDangerMiciud !== null ? [["Place moyenne d'un danger", `${n(b.rangDangerArrivee)}ᵉ`, `${n(b.rangDangerMiciud)}ᵉ`] as [string, string, string]] : []),
    ["Trajet pour tout faire", `${n(Math.round(b.kmArrivee))} km`, `${n(Math.round(b.kmMiciud))} km`],
  ];
  return (
    <div className="space-y-3">
      <p className="rounded-[18px] bg-dock px-4 py-3 text-white"><strong className="chiffres text-3xl">{n(b.demandes)}</strong> demandes, <strong className="chiffres text-3xl">{n(b.problemes)}</strong> problèmes</p>
      <table className="w-full text-left">
        <thead><tr className="border-b border-bordure text-sm"><th className="py-2"><span className="sr-only">Mesure</span></th><th className="py-2 font-semibold">Ordre d&apos;arrivée</th><th className="py-2 font-semibold text-marine">MiCiud</th></tr></thead>
        <tbody>{lignes.map(([nom, avant, apres]) => <tr key={nom} className="border-b border-bordure/70"><th scope="row" className="py-2 pr-2 font-normal">{nom}</th><td className="chiffres pr-2">{avant}</td><td className="chiffres font-bold text-marine">{apres}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
