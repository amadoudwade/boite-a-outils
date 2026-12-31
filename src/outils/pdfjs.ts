/* Lecture et affichage des PDF, avec pdf.js de Mozilla. Le moteur n'est téléchargé que si un outil en a besoin. */
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { base } from "./pagePdf";

export const moteur = async () => { // @ts-expect-error : la version pour anciens navigateurs n'est pas décrite, elle est identique à la principale
  const p = (await import("pdfjs-dist/legacy/build/pdf.min.mjs")) as typeof import("pdfjs-dist"); p.GlobalWorkerOptions.workerSrc = base("pdf/pdf.worker.min.js"); return p; };
export async function ouvrirPdf(o: ArrayBuffer | Blob, motDePasse?: string): Promise<PDFDocumentProxy> {
  const p = await moteur(), data = new Uint8Array(o instanceof Blob ? await o.arrayBuffer() : o.slice(0));
  return p.getDocument({ data, password: motDePasse, standardFontDataUrl: base("pdf/polices/"), wasmUrl: base("pdf/wasm/"), fontExtraProperties: true }).promise;
}
/** Dessine une page. « largeur » en pixels, ou une échelle : 1 vaut 72 points par pouce. */
export async function dessiner(page: PDFPageProxy, taille: { largeur?: number; echelle?: number }, toile = document.createElement("canvas")) {
  const v0 = page.getViewport({ scale: 1 }); let k = taille.echelle ?? (taille.largeur ?? 800) / v0.width; k = Math.min(k, Math.sqrt(16e6 / (v0.width * v0.height))); // au-delà, les téléphones refusent la toile
  const v = page.getViewport({ scale: k }); toile.width = Math.round(v.width); toile.height = Math.round(v.height); const g = toile.getContext("2d", { alpha: false })!; g.fillStyle = "#fff"; g.fillRect(0, 0, toile.width, toile.height);
  await page.render({ canvasContext: g, viewport: v, canvas: toile } as Parameters<PDFPageProxy["render"]>[0]).promise; return { toile, k, v };
}
export const protege = (e: unknown) => /password/i.test(String((e as Error)?.name) + String((e as Error)?.message));
