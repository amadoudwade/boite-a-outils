/* Protéger, déverrouiller et réparer un PDF, avec qpdf. Le moteur n'est téléchargé que si un outil en a besoin. */
import { dessiner, ouvrirPdf } from "./pdfjs";
import { base } from "./pagePdf";
import { morceaux, rebatir } from "./rebatir";

type Reponse = { code: number; dit: string; sortie: Uint8Array | null };
const enBlob = (o: Uint8Array) => new Blob([o as BlobPart], { type: "application/pdf" });
/** Lance qpdf une fois, dans un travailleur neuf : la mémoire est rendue à la fin. Code 0 : réussi, 3 : réussi avec des remarques. */
async function qpdf(f: Blob, args: string[]): Promise<Reponse> {
  const octets = new Uint8Array(await f.arrayBuffer()), w = new Worker(base("pdf/qpdf-travail.js"));
  try { const r = await new Promise<Reponse>((ok, non) => { w.onmessage = (m) => ok(m.data); w.onerror = () => non(new Error("moteur")); w.postMessage({ id: 1, args, octets }, [octets.buffer]); }); if (r.code === -1) throw new Error("moteur"); return r; } finally { w.terminate(); }
}
const reussi = (r: Reponse) => (r.code === 0 || r.code === 3) && r.sortie?.length ? enBlob(r.sortie) : null;

/** « libre » : aucun chiffrement. « ouverture » : un mot de passe pour l'ouvrir. « limites » : il s'ouvre, mais interdit certaines actions. */
export async function etatPdf(f: Blob): Promise<"libre" | "ouverture" | "limites" | "abime"> {
  const { code, dit } = await qpdf(f, ["--show-encryption", "/entree.pdf"]); if (/invalid password/.test(dit)) return "ouverture"; if (code !== 0 && code !== 3) return "abime"; return /not encrypted/.test(dit) ? "libre" : "limites";
}
export type Limites = { impression: boolean; copie: boolean; modification: boolean };
export async function proteger(f: Blob, motDePasse: string, non: Limites): Promise<Blob> {
  // Les interdictions ne valent que pour qui n'a pas le second mot de passe : on le tire au hasard, sinon il suffirait d'ouvrir le fichier pour les lever.
  const strict = non.impression || non.copie || non.modification, maitre = strict ? [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("") : motDePasse;
  const r = reussi(await qpdf(f, ["--encrypt", `--user-password=${motDePasse}`, `--owner-password=${maitre}`, "--bits=256", ...(non.impression ? ["--print=none"] : []), ...(non.copie ? ["--extract=n"] : []), ...(non.modification ? ["--modify=none"] : []), "--", "/entree.pdf", "/sortie.pdf"]));
  if (!r) throw new Error("illisible"); return r;
}
/** Retire la protection. Sans le bon mot de passe, rien n'est fait : pour un fichier qui s'ouvre mais interdit des actions, il faut celui de son auteur. */
export async function deverrouiller(f: Blob, motDePasse: string, limites: boolean): Promise<Blob | null> {
  const p = `--password=${motDePasse}`, vu = await qpdf(f, [p, "--show-encryption", "/entree.pdf"]);
  if (vu.code !== 0 && vu.code !== 3) return null; if (limites && !vu.dit.includes("Supplied password is owner password")) return null;
  return reussi(await qpdf(f, [p, "--decrypt", "/entree.pdf", "/sortie.pdf"]));
}

const pages = async (f: Blob) => { try { const d = await ouvrirPdf(f); let n = 0, vides = 0; for (let i = 1; i <= d.numPages; i++) { try { if ((await (await d.getPage(i)).getOperatorList()).fnArray.length < 3) vides++; n++; } catch { /* page perdue */ } } await d.loadingTask.destroy(); return { n, vides }; } catch { return { n: 0, vides: 0 }; } };
export type Sauve = { blob: Blob; pages: number; /** pages retrouvées mais sans contenu */ vides: number; images: boolean };
/** Plusieurs essais, du meilleur au moins bon : qpdf, puis la table refaite à partir des morceaux, puis chaque page redessinée en image. On garde celui qui sauve le plus de pages. */
export async function reparer(f: Blob, avance?: (p: number) => void): Promise<(Sauve & { sain: boolean }) | null> {
  const verif = await qpdf(f, ["--check", "/entree.pdf"]), sain = verif.code === 0; avance?.(0.2);
  let mieux: Sauve | null = null; const retient = async (b: Blob | null, images: boolean) => { if (!b) return; const { n, vides } = await pages(b), avant = mieux ? mieux.pages - mieux.vides / 2 : 0; if (n - vides / 2 > avant) mieux = { blob: b, pages: n, vides, images }; };
  await retient(reussi(await qpdf(f, ["/entree.pdf", "/sortie.pdf"])), false); avance?.(0.45);
  if (!sain) {
    // Cette version de qpdf s'arrête sur un fichier sans table : on la refait, puis il remet le tout au propre.
    try { const M = await morceaux(new Uint8Array(await f.arrayBuffer())); if (M) for (const aplat of [false, true]) { const o = rebatir(M, aplat); if (o) await retient(reussi(await qpdf(enBlob(o), ["/entree.pdf", "/sortie.pdf"])) ?? enBlob(o), false); } } catch { /* morceaux illisibles */ } avance?.(0.6);
    try { const { PDFDocument } = await import("pdf-lib"), s = await PDFDocument.load(await f.arrayBuffer(), { throwOnInvalidObject: false, updateMetadata: false }), d = await PDFDocument.create(); for (const i of s.getPageIndices()) try { d.addPage((await d.copyPages(s, [i]))[0]); } catch { /* page perdue */ } if (d.getPageCount()) await retient(enBlob(await d.save()), false); } catch { /* structure perdue */ } avance?.(0.7);
    try {
      const d = await ouvrirPdf(f); if (d.numPages > ((mieux as { pages: number } | null)?.pages ?? 0)) { const { PDFDocument } = await import("pdf-lib"), n = await PDFDocument.create(); for (let i = 1; i <= d.numPages; i++) try { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), { toile } = await dessiner(p, { echelle: 150 / 72 }), j = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/jpeg", 0.85)); toile.width = 0; if (j) n.addPage([v.width, v.height]).drawImage(await n.embedJpg(await j.arrayBuffer()), { x: 0, y: 0, width: v.width, height: v.height }); } catch { /* page perdue */ } if (n.getPageCount()) await retient(enBlob(await n.save()), true); }
      await d.loadingTask.destroy();
    } catch { /* illisible pour pdf.js aussi */ }
  }
  avance?.(1); return mieux && { ...(mieux as Sauve), sain };
}
