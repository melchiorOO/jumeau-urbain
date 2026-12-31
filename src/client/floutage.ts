// Floutage dans le navigateur, avant tout envoi à une IA externe (section 9 de la mission).
// Visages : détecteur MediaPipe (Apache-2.0), exécuté sur le téléphone ; l'original ne le quitte pas.
// Plaques : pas de détecteur léger à licence compatible trouvé ; l'habitant peut « masquer une zone » au doigt.
// Le floutage n'est pas parfait. S'il échoue, ok = false et la photo ne part vers aucune IA externe.

export interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

type Detecteur = { detect: (image: HTMLCanvasElement) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number } }[] } };
let detecteur: Promise<Detecteur> | null = null;

function chargerDetecteur(): Promise<Detecteur> {
  detecteur ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
    const fichiers = await FilesetResolver.forVisionTasks("/vendor/mediapipe");
    return (await FaceDetector.createFromOptions(fichiers, {
      baseOptions: { modelAssetPath: "/modeles/blaze_face_short_range.tflite", delegate: "CPU" },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.4,
    })) as unknown as Detecteur;
  })().catch((e) => {
    detecteur = null;
    throw e;
  });
  return detecteur;
}

/** Pixellise une zone (agrandie de 20 %) : irréversible, contrairement à un flou léger. */
export function pixelliser(c: HTMLCanvasElement, z: Zone, marge = 0.2) {
  const x = Math.max(0, Math.floor(z.x - z.l * marge));
  const y = Math.max(0, Math.floor(z.y - z.h * marge));
  const l = Math.min(c.width - x, Math.ceil(z.l * (1 + 2 * marge)));
  const h = Math.min(c.height - y, Math.ceil(z.h * (1 + 2 * marge)));
  if (l <= 0 || h <= 0) return;
  const ctx = c.getContext("2d")!;
  const petit = document.createElement("canvas");
  // Toujours peu de carreaux : un grand visage ou une plaque de près restent illisibles.
  const carreau = Math.max(14, Math.max(l, h) / 8);
  petit.width = Math.max(1, Math.round(l / carreau));
  petit.height = Math.max(1, Math.round(h / carreau));
  petit.getContext("2d")!.drawImage(c, x, y, l, h, 0, 0, petit.width, petit.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(petit, 0, 0, petit.width, petit.height, x, y, l, h);
  ctx.imageSmoothingEnabled = true;
}

function morceau(c: HTMLCanvasElement, x: number, y: number, l: number, h: number) {
  const m = document.createElement("canvas");
  m.width = l;
  m.height = h;
  m.getContext("2d")!.drawImage(c, x, y, l, h, 0, 0, l, h);
  return m;
}

/** Détection sur l'image entière puis sur 4 quarts qui se chevauchent : les visages lointains sont petits. */
export async function detecterVisages(c: HTMLCanvasElement): Promise<Zone[]> {
  const d = await chargerDetecteur();
  const zones: Zone[] = [];
  const ajouter = (ox: number, oy: number, img: HTMLCanvasElement) => {
    for (const r of d.detect(img).detections) if (r.boundingBox) zones.push({ x: ox + r.boundingBox.originX, y: oy + r.boundingBox.originY, l: r.boundingBox.width, h: r.boundingBox.height });
  };
  ajouter(0, 0, c);
  const l = Math.round(c.width * 0.6), h = Math.round(c.height * 0.6);
  for (const [ox, oy] of [[0, 0], [c.width - l, 0], [0, c.height - h], [c.width - l, c.height - h]]) ajouter(ox, oy, morceau(c, ox, oy, l, h));
  return zones;
}

export async function flouterPourEnvoi(canevas: HTMLCanvasElement): Promise<{ canevas: HTMLCanvasElement; ok: boolean; visages: number }> {
  try {
    const zones = await detecterVisages(canevas);
    for (const z of zones) pixelliser(canevas, z);
    return { canevas, ok: true, visages: zones.length };
  } catch {
    // Détecteur indisponible (vieux navigateur, fichier manquant) : rien ne partira vers une IA externe.
    return { canevas, ok: false, visages: 0 };
  }
}
