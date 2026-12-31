/* Lit le texte d'une photo ou d'un scan avec Tesseract, sur l'appareil. Le moteur et la langue sont téléchargés une seule fois. */
import { flou } from "./detourer";
import { base } from "./pagePdf";

type Mot = { text: string; confidence: number };
type Donnees = { text: string; confidence: number; blocks: { paragraphs: { lines: { text: string; words: Mot[] }[] }[] }[] | null };
type Lecteur = { recognize: (i: HTMLCanvasElement, o: object, s: object) => Promise<{ data: Donnees }>; setParameters: (p: object) => Promise<unknown>; terminate: () => Promise<unknown> };
export type Lu = { texte: string; paragraphes: string; sur: number; mots: number };
let l1: { langue: string; w: Lecteur } | null = null, suivre: ((nom: string, p: number) => void) | null = null;
export const arreter = () => { l1?.w.terminate(); l1 = null; };
async function lecteur(langue: string) {
  if (l1?.langue === langue) return l1.w; arreter();
  const T = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ base("ocr/tesseract.js"))).default as { createWorker: (l: string[], oem: number, o: object) => Promise<Lecteur> };
  const w = await T.createWorker(langue.split("+"), 1, { workerPath: base("ocr/worker.min.js"), corePath: base("ocr/tesseract-core-simd-lstm.wasm.js"), langPath: base("ocr").replace(/\/$/, ""), workerBlobURL: false, logger: (m: { status: string; progress: number }) => suivre?.(m.status, m.progress), errorHandler: () => {} });
  await w.setParameters({ preserve_interword_spaces: "1", user_defined_dpi: "200" }); l1 = { langue, w }; return w;
}

/** Met la photo en gris, gomme les ombres et renforce l'encre : la lecture est bien meilleure sur une photo de téléphone. */
export function nettoyer(src: CanvasImageSource, W: number, H: number, tours = 0): HTMLCanvasElement {
  const q = tours % 4, long = Math.max(W, H), k = long < 1400 ? Math.min(3, 1800 / long) : Math.min(1, 2800 / long), l = Math.round((q % 2 ? H : W) * k), h = Math.round((q % 2 ? W : H) * k), c = document.createElement("canvas"); c.width = l; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, l, h); g.imageSmoothingQuality = "high"; g.save(); g.translate(l / 2, h / 2); g.rotate((q * Math.PI) / 2); g.drawImage(src, (-W * k) / 2, (-H * k) / 2, W * k, H * k); g.restore();
  const d = g.getImageData(0, 0, l, h), o = d.data, n = l * h, y = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { y[i] = 0.3 * o[i * 4] + 0.59 * o[i * 4 + 1] + 0.11 * o[i * 4 + 2]; s += y[i]; }
  if (s / n < 95) for (let i = 0; i < n; i++) y[i] = 255 - y[i]; // texte clair sur fond sombre
  // Le papier est estimé par la moyenne des points clairs autour de chaque point.
  const r = Math.max(12, Math.round(Math.max(l, h) / 45)), m = flou(y, l, h, r), P = new Float32Array(n), V = new Float32Array(n); for (let i = 0; i < n; i++) { const w = y[i] >= m[i] ? 1 : 0; P[i] = w; V[i] = w * y[i]; }
  const FP = flou(P, l, h, r), FV = flou(V, l, h, r); for (let i = 0; i < n; i++) { const papier = FP[i] > 0.01 ? FV[i] / FP[i] : 255, v = Math.max(0, Math.min(1, (y[i] / Math.max(40, papier) - 0.35) / 0.55)); o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v * 255; o[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}

export async function reconnaitre(c: HTMLCanvasElement, langue: string, suivi: (e: { etape: "charge" | "lit"; p: number }) => void): Promise<Lu> {
  suivre = (nom, p) => suivi({ etape: nom === "recognizing text" ? "lit" : "charge", p: nom === "recognizing text" ? p : /language|core|initializ/.test(nom) ? p : 0 });
  const w = await lecteur(langue), { data: d } = await w.recognize(c, { rotateAuto: true }, { text: true, blocks: true }); suivre = null;
  // Un mot dont la lecture est presque nulle vient d'une tache, d'un logo ou d'un trait.
  const P = (d.blocks ?? []).flatMap((b) => b.paragraphs.map((p) => p.lines.map((x) => x.words.filter((m) => m.confidence > 25 || /^\p{L}{4,}$/u.test(m.text)).map((m) => m.text).join(" ").trim()).filter(Boolean))).filter((p) => p.length), M = (d.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((x) => x.words))).filter((m) => m.confidence > 25);
  const colle = (L: string[]) => L.reduce((a, b) => (a ? (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b) ? a.slice(0, -1) + b : `${a} ${b}`) : b), "");
  return { texte: P.map((p) => p.join("\n")).join("\n\n"), paragraphes: P.map(colle).join("\n\n"), sur: M.length ? M.reduce((a, m) => a + m.confidence, 0) / M.length : 0, mots: M.length };
}
/** Un bandeau foncé à texte clair devient clair à texte foncé, le reste de l'image ne change pas. */
function eclaircir(c: HTMLCanvasElement): HTMLCanvasElement {
  const l = c.width, h = c.height, n = document.createElement("canvas"); n.width = l; n.height = h; const g = n.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0); const D = g.getImageData(0, 0, l, h), o = D.data, N = l * h, y = new Float32Array(N); for (let i = 0; i < N; i++) y[i] = 0.3 * o[i * 4] + 0.59 * o[i * 4 + 1] + 0.11 * o[i * 4 + 2];
  // Par petits carreaux : la couleur la plus présente est celle du fond.
  const q = Math.max(6, Math.round(Math.max(l, h) / 110)), C = Math.ceil(l / q), K = Math.ceil(h / q), H = new Uint32Array(C * K * 16), sombre = new Uint8Array(C * K); for (let i = 0; i < N; i++) H[(Math.floor(Math.floor(i / l) / q) * C + Math.floor((i % l) / q)) * 16 + (Math.min(255, y[i]) >> 4)]++;
  for (let r = 0; r < K; r++) for (let s = 0; s < C; s++) { const T = new Uint32Array(16); let n1 = 0; for (let a = Math.max(0, r - 1); a <= Math.min(K - 1, r + 1); a++) for (let b = Math.max(0, s - 1); b <= Math.min(C - 1, s + 1); b++) for (let v = 0; v < 16; v++) { T[v] += H[(a * C + b) * 16 + v]; n1 += H[(a * C + b) * 16 + v]; } let bas = 0; for (let v = 0; v < 7; v++) bas += T[v]; sombre[r * C + s] = bas > n1 * 0.55 ? 1 : 0; }
  for (let i = 0; i < N; i++) if (sombre[Math.floor(Math.floor(i / l) / q) * C + Math.floor((i % l) / q)]) for (let v = 0; v < 3; v++) o[i * 4 + v] = 255 - o[i * 4 + v]; g.putImageData(D, 0, 0); return n;
}
const corps = (t: string, y: number, h: number) => { const haut = /[\p{Lu}\dbdfhkltiéèêàâîïôûùç!?/|()]/u.test(t) ? 0.73 : 0.53, bas = /[gjpqyçQ()]/.test(t) ? 0.21 : /[,;]/.test(t) ? 0.08 : 0.01, c = h / (haut + bas); return { c, base: y + haut * c }; };
/** Efface les longs traits droits (cadres, tableaux), qui empêchent de lire les cases. */
function sansTraits(c: HTMLCanvasElement) {
  const l = c.width, h = c.height, g = c.getContext("2d", { willReadFrequently: true })!, D = g.getImageData(0, 0, l, h), o = D.data, long = Math.round(Math.max(l, h) / 22), ote = new Uint8Array(l * h);
  const suit = (n: number, m: number, at: (i: number, j: number) => number) => { for (let i = 0; i < n; i++) for (let j = 0, d = 0; j <= m; j++) if (j === m || o[at(i, j) * 4] > 150) { if (j - d > long) for (let q = d; q < j; q++) ote[at(i, q)] = 1; d = j + 1; } }; suit(h, l, (i, j) => i * l + j); suit(l, h, (i, j) => j * l + i);
  for (let i = 0; i < l * h; i++) if (ote[i]) for (const q of [i, i - 1, i + 1, i - l, i + l]) if (q >= 0 && q < l * h) o[q * 4] = o[q * 4 + 1] = o[q * 4 + 2] = 255; g.putImageData(D, 0, 0);
}
type Cadre4 = { x0: number; y0: number; x1: number; y1: number };
export type ZoneLue = { t: string; lignes: { x: number; y: number; l: number; h: number; /** corps de la lettre et ligne d'écriture, déduits des lettres présentes */ c: number; base: number }[] };
/** Les paragraphes d'une image et la place exacte de leurs lignes, dans les mesures de l'image d'origine. */
export async function reconnaitreZones(c: HTMLCanvasElement, langue: string, suivi: (p: number) => void): Promise<ZoneLue[]> {
  const n = nettoyer(eclaircir(c), c.width, c.height), k = n.width / c.width; sansTraits(n); let tour = 0; suivre = (nom, p) => { if (nom === "recognizing text") suivi(tour * 0.5 + p * 0.5); }; const w = await lecteur(langue), lit = async () => (await w.recognize(n, { rotateAuto: false }, { text: true, blocks: true })).data.blocks, R: ZoneLue[] = [], blocs = (await lit()) ?? [];
  // Deuxième passe : ce qui a été lu est effacé, puis on cherche les textes isolés (cases de tableau, étiquettes).
  const g = n.getContext("2d")!; g.fillStyle = "#fff"; for (const b of blocs as unknown as { paragraphs: { lines: { words: (Mot & { bbox: Cadre4 })[] }[] }[] }[]) for (const m of b.paragraphs.flatMap((p) => p.lines.flatMap((x) => x.words))) if (m.confidence > 45) g.fillRect(m.bbox.x0 - 3, m.bbox.y0 - 3, m.bbox.x1 - m.bbox.x0 + 6, m.bbox.y1 - m.bbox.y0 + 6);
  tour = 1; await w.setParameters({ tessedit_pageseg_mode: "11" }); try { blocs.push(...((await lit()) ?? [])); } finally { await w.setParameters({ tessedit_pageseg_mode: "3" }); suivre = null; }
  for (const b of blocs as unknown as { paragraphs: { lines: { words: (Mot & { bbox: Cadre4 })[]; bbox: Cadre4 }[] }[] }[]) for (const p of b.paragraphs) {
    let z: ZoneLue | null = null, av: { y1: number; h: number } | null = null; for (const g of p.lines) {
      const M = g.words.filter((m) => m.confidence > 45 && /[\p{L}\d]/u.test(m.text) || m.confidence > 70); if (!M.length || M.reduce((s, m) => s + m.confidence, 0) / M.length < 55) { z = null; continue; }
      // Deux mots très écartés sur la même ligne sont deux cases d'un tableau.
      const cases: (typeof M)[] = []; for (const m of M) { const d = cases.at(-1)?.at(-1), h = m.bbox.y1 - m.bbox.y0; if (d && m.bbox.x0 - d.bbox.x1 < Math.max(h, g.bbox.y1 - g.bbox.y0) * 1.8) cases.at(-1)!.push(m); else cases.push([m]); }
      for (const q of cases) { const x0 = Math.min(...q.map((m) => m.bbox.x0)), x1 = Math.max(...q.map((m) => m.bbox.x1)), y0 = Math.min(...q.map((m) => m.bbox.y0)), y1 = Math.max(...q.map((m) => m.bbox.y1)), h = y1 - y0, t = q.map((m) => m.text).join(" "), L = { x: x0 / k, y: y0 / k, l: (x1 - x0) / k, h: h / k, ...corps(t, y0 / k, h / k) }; if (z && av && cases.length === 1 && y0 - av.y1 < av.h * 1.1 && Math.abs(L.c - z.lignes.at(-1)!.c) < L.c * 0.28) { z.t = /\p{L}-$/u.test(z.t) && /^\p{Ll}/u.test(t) ? z.t.slice(0, -1) + t : `${z.t} ${t}`; z.lignes.push(L); } else { z = { t, lignes: [L] }; R.push(z); } av = { y1, h }; } if (cases.length > 1) z = null;
    }
  }
  return R;
}
