/* Alléger un PDF : on réduit les images qu'il contient, le texte reste intact et sélectionnable. */
import type { PDFDict as Dico } from "pdf-lib";
import { dessiner, ouvrirPdf } from "./pdfjs";

const niveaux = [{ px: 2000, q: 0.76 }, { px: 1500, q: 0.62 }, { px: 1150, q: 0.5 }, { px: 850, q: 0.4 }, { px: 620, q: 0.34 }];
const jpeg = (c: HTMLCanvasElement, q: number) => new Promise<Uint8Array | null>((ok) => c.toBlob(async (b) => ok(b ? new Uint8Array(await b.arrayBuffer()) : null), "image/jpeg", q));

/** Annule les « prédicteurs » PNG, une astuce qui prépare les images à la compression. */
function depredire(o: Uint8Array, col: number, comp: number, bits: number) {
  const bpp = Math.max(1, (comp * bits) >> 3), l = Math.ceil((col * comp * bits) / 8), n = Math.floor(o.length / (l + 1)), r = new Uint8Array(l * n);
  for (let y = 0; y < n; y++) { const t = o[y * (l + 1)], s = y * (l + 1) + 1, d = y * l; for (let x = 0; x < l; x++) { const a = x >= bpp ? r[d + x - bpp] : 0, b = y ? r[d + x - l] : 0, c = x >= bpp && y ? r[d + x - l - bpp] : 0; let p = 0; if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1; else if (t === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } r[d + x] = o[s + x] + p; } }
  return r;
}
async function reduire(o: Uint8Array, { px, q }: { px: number; q: number }, avance?: (p: number) => void) {
  const { PDFDocument, PDFName, PDFRawStream, PDFNumber, PDFDict, PDFArray, decodePDFRawStream } = await import("pdf-lib"), d = await PDFDocument.load(o, { updateMetadata: false }), N = (s: string) => PDFName.of(s), X = d.context, tout = X.enumerateIndirectObjects(); let faits = 0;
  for (const [i, [ref, s]] of tout.entries()) {
    if (i % 25 === 0) { avance?.(i / tout.length); await new Promise((ok) => setTimeout(ok)); }
    if (!(s instanceof PDFRawStream) || s.dict.lookup(N("Subtype")) !== N("Image")) continue; const D = s.dict, nb = (k: string) => { const v = D.lookup(N(k)); return v instanceof PDFNumber ? v.asNumber() : 0; }, W = nb("Width"), H = nb("Height"); if (W * H < 9000 || D.has(N("ImageMask"))) continue;
    let F = D.lookup(N("Filter")); if (F instanceof PDFArray) { if (F.size() !== 1) continue; F = F.lookup(0); } let cs = D.lookup(N("ColorSpace")), comp = 0;
    if (cs instanceof PDFArray && cs.lookup(0) === N("ICCBased")) { const p = cs.lookup(1) as { dict?: Dico }, n = p?.dict?.lookup(N("N")); comp = n instanceof PDFNumber ? n.asNumber() : 0; } else if (cs === N("DeviceRGB") || (cs instanceof PDFArray && cs.lookup(0) === N("CalRGB"))) comp = 3; else if (cs === N("DeviceGray") || (cs instanceof PDFArray && cs.lookup(0) === N("CalGray"))) comp = 1; if (comp !== 1 && comp !== 3) continue; cs = undefined;
    const c = document.createElement("canvas"), k = Math.min(1, px / Math.max(W, H)); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high";
    try {
      if (F === N("DCTDecode")) { const b = await createImageBitmap(new Blob([s.contents as BlobPart], { type: "image/jpeg" })); g.drawImage(b, 0, 0, c.width, c.height); b.close(); }
      else if (F === N("FlateDecode") && nb("BitsPerComponent") === 8) { let u = decodePDFRawStream(s).decode(); let P = D.lookup(N("DecodeParms")); if (P instanceof PDFArray) P = P.lookup(0); const pr = P instanceof PDFDict ? P.lookup(N("Predictor")) : 0; if (pr instanceof PDFNumber && pr.asNumber() >= 10) u = depredire(u, W, comp, 8); else if (pr instanceof PDFNumber && pr.asNumber() === 2) continue; if (u.length < W * H * comp) continue; const im = new ImageData(W, H), e = im.data; for (let a = 0, b = 0; a < W * H * comp; a += comp, b += 4) { e[b] = u[a]; e[b + 1] = u[a + (comp === 3 ? 1 : 0)]; e[b + 2] = u[a + (comp === 3 ? 2 : 0)]; e[b + 3] = 255; } const t = document.createElement("canvas"); t.width = W; t.height = H; t.getContext("2d")!.putImageData(im, 0, 0); g.drawImage(t, 0, 0, c.width, c.height); t.width = 0; }
      else continue;
      const j = await jpeg(c, q); if (!j || j.length > s.contents.length * 0.92) continue;
      const E = X.obj({ Type: "XObject", Subtype: "Image", Width: c.width, Height: c.height, ColorSpace: "DeviceRGB", BitsPerComponent: 8, Filter: "DCTDecode" }) as Dico; for (const z of ["SMask", "Mask", "Interpolate", "Intent", "OC"]) { const v = D.get(N(z)); if (v && !(z === "Mask" && v instanceof PDFArray)) E.set(N(z), v); } X.assign(ref, PDFRawStream.of(E, j)); faits++;
    } catch { /* image d'un format rare : on la laisse telle quelle */ } finally { c.width = 0; }
  }
  d.catalog.delete(N("Metadata")); d.catalog.delete(N("PieceInfo")); for (const p of d.getPages()) { p.node.delete(N("Thumb")); p.node.delete(N("PieceInfo")); p.node.delete(N("Metadata")); }
  return { o: await d.save({ useObjectStreams: true }), faits };
}
/** Dernier recours : chaque page devient une image. Le poids baisse toujours, mais le texte n'est plus sélectionnable. */
async function aplatir(f: Blob, { px, q }: { px: number; q: number }) {
  const { PDFDocument } = await import("pdf-lib"), s = await ouvrirPdf(f), d = await PDFDocument.create();
  for (let n = 1; n <= s.numPages; n++) { const p = await s.getPage(n), v = p.getViewport({ scale: 1 }), { toile } = await dessiner(p, { largeur: Math.min(px, 1700) }), j = await jpeg(toile, q); toile.width = 0; p.cleanup(); if (!j) throw new Error("image"); const i = await d.embedJpg(j), g = d.addPage([v.width, v.height]); g.drawImage(i, { x: 0, y: 0, width: v.width, height: v.height }); }
  await s.loadingTask.destroy(); return d.save({ useObjectStreams: true });
}
export type But = { niveau: number } | { octets: number; images: boolean };
export async function alleger(f: File, but: But, avance?: (p: number) => void): Promise<{ blob: Blob; aplati: boolean; atteint: boolean }> {
  const o: Uint8Array = new Uint8Array(await f.arrayBuffer()), B = (x: Uint8Array) => new Blob([x as BlobPart], { type: "application/pdf" }); let m: Uint8Array = o, ap = false;
  if ("niveau" in but) { const r = (await reduire(o, niveaux[but.niveau], avance)).o; if (r.length < m.length) m = r; return { blob: B(m), aplati: false, atteint: true }; }
  for (const [i, n] of niveaux.entries()) { if (m.length <= but.octets) break; const r = await reduire(o, n, (p) => avance?.((i + p) / niveaux.length)); if (r.o.length < m.length) m = r.o; if (!r.faits) break; }
  if (m.length > but.octets && but.images) for (const n of [{ px: 1400, q: 0.6 }, { px: 1150, q: 0.45 }, { px: 900, q: 0.35 }, { px: 720, q: 0.28 }]) { const r = await aplatir(f, n); if (r.length < m.length) { m = r; ap = true; } if (m.length <= but.octets) break; }
  return { blob: B(m), aplati: ap, atteint: m.length <= but.octets };
}
/** Chaque page en image, dans un dossier compressé s'il y en a plusieurs. */
export async function enImages(f: Blob, pages: number[] | null, type: "image/jpeg" | "image/png", largeur: number, avance?: (n: number, sur: number) => void) {
  const d = await ouvrirPdf(f), L = pages ?? Array.from({ length: d.numPages }, (_, i) => i), r: { nom: string; blob: Blob }[] = [];
  for (const [i, n] of L.entries()) { avance?.(i + 1, L.length); const p = await d.getPage(n + 1), { toile } = await dessiner(p, { largeur }), b = await new Promise<Blob | null>((ok) => toile.toBlob(ok, type, 0.9)); toile.width = 0; p.cleanup(); if (!b) throw new Error("image"); r.push({ nom: `page-${String(n + 1).padStart(String(d.numPages).length, "0")}.${type === "image/png" ? "png" : "jpg"}`, blob: b }); }
  await d.loadingTask.destroy(); if (r.length === 1) return { images: r, zip: null }; const z = new (await import("jszip")).default(); for (const x of r) z.file(x.nom, x.blob); return { images: r, zip: await z.generateAsync({ type: "blob" }) };
}
