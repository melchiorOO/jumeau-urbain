// Logo MiCiud : deux plots qui se croisent (l'habitant et l'agent) et forment un M. Versions fichiers : docs/identite/.
const MOT = "M6 80 19.6 10H29.7L46.8 54.9L63.8 10H73.9L87.5 80H75L66.7 36.7L50.9 78.4H42.6L26.8 36.7L18.4 80ZM95.7 24.9H111.9L109.2 7.0H98.4ZM97.7 30H109.9V80H97.7ZM152.5 81.3Q145.4 81.3 139.2 78.5Q132.9 75.7 128.2 70.7Q123.5 65.7 120.8 59.1Q118.1 52.5 118.1 45Q118.1 37.5 120.8 30.9Q123.5 24.3 128.2 19.3Q132.9 14.3 139.2 11.5Q145.4 8.7 152.5 8.7Q161 8.7 168.2 12.6Q175.3 16.6 180 23.1L169.1 29Q166.1 25.3 161.8 23.1Q157.4 20.9 152.5 20.9Q147.9 20.9 143.9 22.8Q139.8 24.7 136.8 28Q133.7 31.3 132 35.7Q130.3 40 130.3 45Q130.3 50 132 54.3Q133.7 58.7 136.8 62Q139.9 65.3 143.9 67.2Q147.9 69.1 152.5 69.1Q157.5 69.1 161.8 66.9Q166.2 64.6 169.1 61L180 66.9Q175.3 73.4 168.2 77.4Q161 81.3 152.5 81.3ZM187.2 24.9H203.4L200.7 7.0H189.9ZM189.2 30H201.4V80H189.2ZM209.6 61.5V30H221.8V58.3Q221.8 61.2 223.2 63.7Q224.7 66.1 227.1 67.5Q229.6 69 232.5 69Q235.4 69 237.8 67.5Q240.3 66.1 241.7 63.7Q243.1 61.2 243.1 58.3V30H255.3L255.4 80H243.2L243.1 75.4Q240.6 78.2 237 79.7Q233.5 81.3 229.4 81.3Q223.9 81.3 219.4 78.6Q214.9 76 212.3 71.5Q209.6 67 209.6 61.5ZM301.4 5H313.6V80H301.4V73.7Q299 77.1 295.3 79.2Q291.7 81.3 286.9 81.3Q281.5 81.3 276.7 79.2Q272 77.2 268.3 73.6Q264.7 70 262.7 65.2Q260.6 60.5 260.6 55Q260.6 49.5 262.7 44.8Q264.7 40 268.3 36.4Q272 32.8 276.7 30.7Q281.5 28.7 286.9 28.7Q291.7 28.7 295.3 30.8Q299 32.8 301.4 36.2ZM287 69.6Q290.9 69.6 293.9 67.6Q296.9 65.6 298.6 62.3Q300.3 59 300.3 55Q300.3 50.9 298.6 47.6Q296.9 44.3 293.9 42.4Q290.9 40.4 287 40.4Q283.2 40.4 280 42.4Q276.9 44.3 275 47.7Q273.1 51 273.1 55Q273.1 59.1 275 62.4Q276.9 65.7 280.1 67.6Q283.3 69.6 287 69.6Z";

const TEINTES = {
  sombre: { gauche: "#8fd0ff", droite: "#f7e7d0", croisement: "#3f7fb0", mot: "#f7e7d0" },
  clair: { gauche: "#4a2a1a", droite: "#3f7fb0", croisement: "#2b170d", mot: "#2b170d" },
};

/** `surFond` dit la couleur du fond. Les deux plots glissent et se croisent à l'arrivée (coupé si « réduire les animations »). */
export function Logo({ titre, surFond = "sombre", className = "" }: { titre: string; surFond?: keyof typeof TEINTES; className?: string }) {
  const t = TEINTES[surFond];
  return (
    <svg role="img" aria-label={titre} viewBox="0 0 440 100" className={`w-auto shrink-0 ${className}`}>
      <g transform="translate(-3 -2) scale(.4)">
        <path className="plot-gauche" fill={t.gauche} d="M68 36H112L172 220H8Z" />
        <path className="plot-droit" fill={t.droite} d="M144 36H188L248 220H84Z" />
        <path className="plot-croisement" fill={t.croisement} d="M128 85.1L172 220H84Z" />
      </g>
      <path fill={t.mot} transform="translate(112 6)" d={MOT} />
    </svg>
  );
}
