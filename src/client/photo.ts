// Préparation de la photo dans le navigateur : position EXIF lue AVANT compression, réduction à 1600 px,
// recompression JPEG sous 400 Ko. Le passage par un canevas supprime les métadonnées EXIF.
export const COTE_MAX = 1600;
export const OCTETS_MAX = 400 * 1024;

export async function positionExif(fichier: Blob): Promise<[number, number] | null> {
  try {
    const exifr = (await import("exifr")).default;
    const gps = await exifr.gps(fichier);
    if (gps && Number.isFinite(gps.longitude) && Number.isFinite(gps.latitude)) return [gps.longitude, gps.latitude];
  } catch {
    /* pas d'EXIF, ou illisible */
  }
  return null;
}

export async function chargerImage(source: Blob | string): Promise<HTMLImageElement> {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    if (typeof source !== "string") setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function canevasDepuis(img: HTMLImageElement | HTMLCanvasElement, coteMax = COTE_MAX): HTMLCanvasElement {
  const w = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
  const h = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
  const k = Math.min(1, coteMax / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** JPEG sous 400 Ko : on baisse la qualité, puis la taille, jusqu'à passer. Renvoie le base64 sans préfixe. */
export async function versJpeg(canevas: HTMLCanvasElement): Promise<string> {
  let c = canevas;
  for (let tour = 0; tour < 6; tour++) {
    for (const q of [0.85, 0.75, 0.65, 0.55]) {
      const url = c.toDataURL("image/jpeg", q);
      const b64 = url.slice(url.indexOf(",") + 1);
      if ((b64.length * 3) / 4 <= OCTETS_MAX) return b64;
    }
    c = canevasDepuis(c, Math.round(Math.max(c.width, c.height) * 0.8));
  }
  throw new Error("Impossible de réduire la photo sous 400 Ko.");
}
