// Plan du centre d'Aix : les vraies rues (OpenStreetMap), avec des incidents et une tournée d'exemple.
import { iconeDe } from "@/composants/icones-categories";
import { ARRETS, TAILLE_PLAN, TRAJET } from "./plan";

const couleurs: Record<string, string> = { voirie: "var(--color-danger)", eclairage: "var(--color-attention)", dechets: "var(--color-attention)", espaces_verts: "var(--color-correct)" };

interface Props {
  /** Partie du plan montrée : x, y, largeur, hauteur. */
  cadre?: [number, number, number, number];
  /** Taille d'un repère, en unités du plan : à grossir quand le cadre est rendu en petit. */
  repere?: number;
  arrets?: number;
  trajet?: boolean;
  anime?: boolean;
  /** Rues claires sur violet, pour les fonds sombres. */
  nuit?: boolean;
  className?: string;
}

export function PlanAix({ cadre = [0, 0, TAILLE_PLAN.largeur, TAILLE_PLAN.hauteur], repere = 52, arrets = ARRETS.length, trajet = false, anime = false, nuit = false, className = "" }: Props) {
  return (
    <svg aria-hidden viewBox={cadre.join(" ")} preserveAspectRatio="xMidYMid slice" className={className}>
      <image href={nuit ? "/accueil/plan-aix-nuit.svg" : "/accueil/plan-aix.svg"} width={TAILLE_PLAN.largeur} height={TAILLE_PLAN.hauteur} />
      {trajet && <path d={TRAJET} pathLength={1} fill="none" stroke={nuit ? "#b9abf0" : "var(--color-route)"} strokeWidth={repere / 6.5} strokeLinecap="round" strokeLinejoin="round" className={anime ? "trajet-trace" : ""} />}
      {ARRETS.slice(0, arrets).map((a, i) => {
        const Icone = iconeDe(a.categorie);
        const t = repere * 0.52;
        return (
          <g key={a.categorie} className={anime ? "repere-pose" : ""} style={anime ? { animationDelay: `${250 + i * 140}ms` } : undefined}>
            <circle cx={a.x} cy={a.y} r={repere * 0.95} fill={couleurs[a.categorie]} opacity={nuit ? 0.32 : 0.16} />
            <circle cx={a.x} cy={a.y} r={repere / 2} fill={couleurs[a.categorie]} stroke="#fff" strokeWidth={repere / 13} />
            <Icone x={a.x - t / 2} y={a.y - t / 2} width={t} height={t} color="#fff" />
            {trajet && (
              // Numéro d'ordre, comme sur la carte de la mairie et de l'agent.
              <>
                <circle cx={a.x + repere * 0.46} cy={a.y - repere * 0.46} r={repere * 0.25} fill="var(--color-marine)" stroke="#fff" strokeWidth={repere / 20} />
                <text x={a.x + repere * 0.46} y={a.y - repere * 0.46} dy="0.36em" textAnchor="middle" fontSize={repere * 0.32} fontWeight={700} fill="#fff">{i + 1}</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
