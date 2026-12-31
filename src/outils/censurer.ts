/* Censurer pour de bon : la page devient une image, zones noircies comprises. Un simple rectangle laisserait le texte dessous, prêt à être copié. */
import { dessiner, ouvrirPdf } from "./pdfjs";
import { balayer } from "./retoucher";

/** « f » porte déjà les rectangles, dessinés par « appliquer ». Seules les pages citées sont transformées. */
export async function figer(f: Blob, pages: number[]): Promise<Blob> {
  const { PDFDocument, PDFName, PDFDict, PDFArray } = await import("pdf-lib"), d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }), vue = await ouvrirPdf(f), N = (s: string) => PDFName.of(s), X = d.context;
  for (const n of pages) {
    const q = await vue.getPage(n + 1), v = q.getViewport({ scale: 1 }), { toile } = await dessiner(q, { echelle: 200 / 72 }), rend = (type: string, k?: number) => new Promise<Blob | null>((ok) => toile.toBlob(ok, type, k)), [png, jpg] = [await rend("image/png"), await rend("image/jpeg", 0.9)]; toile.width = 0; if (!png || !jpg) throw new Error("image");
    const i = png.size < jpg.size * 1.3 ? await d.embedPng(await png.arrayBuffer()) : await d.embedJpg(await jpg.arrayBuffer()), p = d.getPage(n);
    for (const k of p.node.keys()) if (![N("Type"), N("Parent")].includes(k)) p.node.delete(k); // rien de l'ancienne page ne reste : ni texte, ni commentaire, ni champ de formulaire
    p.node.set(N("Resources"), X.obj({})); p.node.set(N("MediaBox"), X.obj([0, 0, v.width, v.height])); p.node.set(N("Rotate"), X.obj(0)); p.drawImage(i, { x: 0, y: 0, width: v.width, height: v.height });
  }
  await vue.loadingTask.destroy();
  // Ce qui, ailleurs dans le fichier, pourrait répéter le texte censuré
  for (const k of ["StructTreeRoot", "MarkInfo", "Metadata", "Outlines", "PieceInfo", "AcroForm", "OpenAction", "AA", "Names", "Dests", "AF"]) d.catalog.delete(N(k));
  for (const p of d.getPages()) { p.node.delete(N("Thumb")); p.node.delete(N("PieceInfo")); const A = p.node.lookup(N("Annots")); if (A instanceof PDFArray) for (let i = 0; i < A.size(); i++) { const a = A.lookup(i); if (a instanceof PDFDict) { a.delete(N("Parent")); a.delete(N("Popup")); } } }
  for (const s of [d.setTitle, d.setSubject, d.setAuthor]) s.call(d, ""); d.setKeywords([]);
  await d.flush(); await balayer(d);
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
