/* Recompose un PDF page par page : ordre, rotation, pages blanches, plusieurs fichiers à la fois. Les pages supprimées disparaissent vraiment du nouveau fichier. */
import type { PDFDocument, PDFPage } from "pdf-lib";

export type Source = { id: number; nom: string; genre: "pdf" | "image"; octets: ArrayBuffer; pages: number };
/** « src » vaut 0 pour une page blanche ; « l » et « h » sont alors sa taille en points. */
export type Marges = { h: number; d: number; b: number; g: number };
/** « rogne » : la part à couper de chaque côté, sur la page d'origine, avant « tour ». */
export type Page = { cle: number; src: number; n: number; tour: number; l: number; h: number; rogne?: Marges };
/** Les mêmes marges, vues après une rotation de la page vers la droite. */
export const tourneMarges = (m: Marges, a: number): Marges => { let r = m; for (let i = 0; i < ((((a / 90) % 4) + 4) % 4); i++) r = { h: r.g, d: r.h, b: r.d, g: r.b }; return r; };

export async function composer(P: Page[], S: Source[], titre: string, avance?: (p: number) => void): Promise<Blob> {
  const { PDFDocument, PDFName, degrees } = await import("pdf-lib"), d: PDFDocument = await PDFDocument.create(), copies = new Map<number, Awaited<ReturnType<PDFDocument["copyPages"]>>>(), rang = new Map<number, number>(), utiles = S.filter((s) => P.some((p) => p.src === s.id));
  for (const [i, s] of utiles.entries()) {
    avance?.(i / (utiles.length + 1)); if (s.genre === "image") continue;
    const o = await PDFDocument.load(s.octets, { updateMetadata: false });
    // Un formulaire rempli garderait ses cases mais perdrait ses réponses à la copie : on fixe d'abord ce qui est écrit.
    try { const f = o.getForm(); if (f.getFields().length) f.flatten(); } catch { /* formulaire illisible : les pages sont copiées telles quelles */ }
    copies.set(s.id, await d.copyPages(o, P.filter((p) => p.src === s.id).map((p) => p.n)));
    if (!d.getTitle()) { const t = (() => { try { return o.getTitle(); } catch { return ""; } })(); if (t) d.setTitle(t); }
  }
  /** Réduit la partie visible. Les marges sont comptées comme on lit la page, donc on les ramène au sens du papier. */
  const rogner = (q: PDFPage, m?: Marges) => { if (!m || !(m.h || m.d || m.b || m.g)) return; const t = tourneMarges(m, -q.getRotation().angle), c = q.getCropBox(), x = c.x + c.width * t.g, y = c.y + c.height * t.b, w = c.width * (1 - t.g - t.d), h = c.height * (1 - t.h - t.b); for (const k of ["BleedBox", "TrimBox", "ArtBox"]) q.node.delete(PDFName.of(k)); q.setMediaBox(x, y, w, h); q.setCropBox(x, y, w, h); };
  for (const p of P) {
    if (!p.src) { const q = d.addPage([p.l, p.h]); if (p.tour) q.setRotation(degrees(p.tour)); continue; }
    const s = S.find((x) => x.id === p.src)!;
    if (s.genre === "image") { const i = await d.embedJpg(s.octets), q = d.addPage([p.l, p.h]), k = Math.min(p.l / i.width, p.h / i.height), w = i.width * k, h = i.height * k; q.drawImage(i, { x: (p.l - w) / 2, y: (p.h - h) / 2, width: w, height: h }); rogner(q, p.rogne); if (p.tour) q.setRotation(degrees(p.tour)); continue; }
    const r = rang.get(p.src) ?? 0; rang.set(p.src, r + 1); const q = d.addPage(copies.get(p.src)![r]); rogner(q, p.rogne); if (p.tour) q.setRotation(degrees((((q.getRotation().angle + p.tour) % 360) + 360) % 360));
  }
  if (!d.getTitle()) d.setTitle(titre); d.setProducer("Boîte à outils"); d.setCreator("Boîte à outils"); avance?.(1);
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
