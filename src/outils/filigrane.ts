/* Le filigrane et les numéros de page. On écrit dans le sens où la page se lit, même si c'est un scan tourné. */
import type { PDFDocument, PDFFont, PDFImage } from "pdf-lib";
import { base } from "./pagePdf";

export type Police = "arial" | "calibri" | "times" | "cambria" | "courier";
export type Place = "hg" | "hc" | "hd" | "mg" | "mc" | "md" | "bg" | "bc" | "bd" | "partout";
export type Marque = { genre: "texte" | "image"; texte: string; image: Blob | null; police: Police; gras: boolean; couleur: string; /** part de la largeur de la page, de 5 à 100 */ taille: number; /** de 5 à 100 */ opacite: number; travers: boolean; place: Place };
export class Signe extends Error {}

/** « seule » : ne rend que cette page, pour l'aperçu. « pages » : où poser le filigrane, toutes si vide. */
export async function marquer(source: PDFDocument, m: Marque | null, numeros: boolean, pages: number[] | null, seule?: number): Promise<Uint8Array> {
  const { PDFDocument, rgb, degrees } = await import("pdf-lib"), total = source.getPageCount(); let d = source;
  if (seule !== undefined) { d = await PDFDocument.create(); d.addPage((await d.copyPages(source, [seule]))[0]); }
  d.registerFontkit((await import("@pdf-lib/fontkit")).default);
  const police = async (n: string) => { const r = await fetch(base(`polices/${n}.ttf`)); if (!r.ok) throw new Error("police"); return d.embedFont(await r.arrayBuffer(), { subset: true }); };
  let F: PDFFont | null = null, I: PDFImage | null = null; const texte = m?.texte.trim() ?? "";
  if (m?.genre === "texte" && texte) { F = await police(`${m.police}-${m.gras ? "gras" : "normal"}`); const S = new Set(F.getCharacterSet()), x = [...texte].find((c) => !S.has(c.codePointAt(0)!)); if (x) throw new Signe(x); }
  if (m?.genre === "image" && m.image) I = m.image.type === "image/jpeg" ? await d.embedJpg(await m.image.arrayBuffer()) : await d.embedPng(await m.image.arrayBuffer());
  const N = numeros ? await police("arial-normal") : null, [r, g, b] = m ? [1, 3, 5].map((i) => parseInt(m.couleur.slice(i, i + 2), 16) / 255) : [0, 0, 0];
  for (const [k, p] of d.getPages().entries()) {
    const i = seule ?? k, tour = ((p.getRotation().angle % 360) + 360) % 360, c = p.getCropBox(), couche = tour % 180 !== 0, W = couche ? c.height : c.width, H = couche ? c.width : c.height;
    const ici = (x: number, y: number) => (tour === 90 ? { x: c.x + c.width - y, y: c.y + x } : tour === 180 ? { x: c.x + c.width - x, y: c.y + c.height - y } : tour === 270 ? { x: c.x + y, y: c.y + c.height - x } : { x: c.x + x, y: c.y + y });
    if (m && (F || I) && (!pages || pages.includes(i))) {
      const a = m.travers ? Math.atan2(H, W) : 0, cos = Math.cos(a), sin = Math.sin(a), marge = Math.min(W, H) * 0.045; let w = ((m.travers ? Math.hypot(W, H) * 0.8 : W) * m.taille) / 100, h: number, corps = 0;
      const mesure = () => { if (F) { corps = w / F.widthOfTextAtSize(texte, 1); h = corps * 0.72; } else h = (w * I!.height) / I!.width; }; mesure();
      const l = () => w * cos + h * sin, t = () => w * sin + h * cos, trop = Math.max(l() / (W - 2 * marge), t() / (H - 2 * marge)); if (trop > 1) { w /= trop; mesure(); }
      const L = l(), T = t(), pose = (cx: number, cy: number) => { const q = { ...ici(cx - (w / 2) * cos + (h / 2) * sin, cy - (w / 2) * sin - (h / 2) * cos), rotate: degrees((a * 180) / Math.PI + tour), opacity: m.opacite / 100 }; if (F) p.drawText(texte, { ...q, size: corps, font: F, color: rgb(r, g, b) }); else p.drawImage(I!, { ...q, width: w, height: h }); };
      if (m.place === "partout") { const dx = L + W * 0.07, dy = T + H * 0.06, nx = Math.ceil(W / dx) + 1, ny = Math.ceil(H / dy) + 1; if (nx * ny < 900) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) pose(W / 2 + (x - (nx - 1) / 2) * dx + (y % 2 ? dx / 2 : 0), H / 2 + (y - (ny - 1) / 2) * dy); }
      else pose(m.place[1] === "g" ? marge + L / 2 : m.place[1] === "d" ? W - marge - L / 2 : W / 2, m.place[0] === "h" ? H - marge - T / 2 : m.place[0] === "b" ? marge + T / 2 : H / 2);
    }
    if (N) { const s = `${i + 1} / ${total}`; p.drawText(s, { ...ici(W / 2 - N.widthOfTextAtSize(s, 10) / 2, 22), size: 10, font: N, color: rgb(0.25, 0.3, 0.38), rotate: degrees(tour) }); }
  }
  return d.save();
}
