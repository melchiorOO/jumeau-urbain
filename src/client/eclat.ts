// Éclat au clic (idée : beUI click-burst) : quelques points partent du doigt puis s'effacent.
// Posé directement dans la page, hors de React, et retiré à la fin de l'animation.
const COULEURS = ["#6c5bb5", "#e0a526", "#3b2c7d", "#f7ebcb"];
const NOMBRE = 10;

export function lancerEclat(e: { clientX: number; clientY: number }, couleurs: string[] = COULEURS) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Un clic au clavier n'a pas de position : l'éclat part alors du centre de l'élément actif.
  let { clientX: x, clientY: y } = e;
  if (x === 0 && y === 0 && document.activeElement) {
    const r = document.activeElement.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  for (let i = 0; i < NOMBRE; i++) {
    const angle = (i / NOMBRE) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 28 + Math.random() * 26;
    const point = document.createElement("span");
    point.className = "eclat";
    point.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:100;background:${couleurs[i % couleurs.length]};--dx:${Math.cos(angle) * distance}px;--dy:${Math.sin(angle) * distance}px`;
    point.addEventListener("animationend", () => point.remove(), { once: true });
    document.body.appendChild(point);
  }
}
