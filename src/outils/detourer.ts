/* Sépare le sujet d'une photo de son fond, dans le navigateur. Un petit modèle dessine un masque ; on le reporte ensuite sur la photo en grand, en suivant ses contours. */
import { base } from "./pagePdf";

export type Sujet = "personne" | "objet";
export type Etat = { etape: "modele"; p: number; octets: number } | { etape: "calcul" };
export type Decoupe = { photo: HTMLCanvasElement; masque: HTMLCanvasElement };
const MAX = 2400;
const toile = (l: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };
const cx = (c: HTMLCanvasElement, lu = false) => { const g = c.getContext("2d", { willReadFrequently: lu })!; g.imageSmoothingQuality = "high"; return g; };

let ouvrier: Worker | null = null;
export const fermer = () => { ouvrier?.terminate(); ouvrier = null; };
/** Un seul calcul à la fois : le modèle reste en mémoire pour la photo suivante. */
const calculer = (modele: Sujet, x: Float32Array, l: number, h: number, suivi: (e: Etat) => void) => new Promise<{ masque: Float32Array; l: number; h: number }>((ok, non) => {
  ouvrier ??= new Worker(base("detourage/travail.js"), { type: "module" }); const w = ouvrier;
  w.onerror = (e) => { fermer(); non(new Error(e.message || "travail")); };
  w.onmessage = ({ data: d }) => { if (d.erreur) { fermer(); non(new Error(d.erreur)); } else if (d.masque) ok(d); else if (d.calcul) suivi({ etape: "calcul" }); else suivi({ etape: "modele", p: d.avance, octets: d.octets }); };
  w.postMessage({ modele, x, l, h }, [x.buffer]);
});

/** Moyenne sur un carré de côté 2r + 1, en un seul passage par direction. */
export function flou(a: Float32Array, l: number, h: number, r: number) {
  const b = new Float32Array(a.length), c = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < l; x++) { if (x + r < l) { s += a[y * l + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * l + x - r - 1]; n--; } if (x >= 0) b[y * l + x] = s / n; } }
  for (let x = 0; x < l; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += b[(y + r) * l + x]; n++; } if (y - r - 1 >= 0) { s -= b[(y - r - 1) * l + x]; n--; } if (y >= 0) c[y * l + x] = s / n; } }
  return c;
}
/** Agrandit une grille de nombres, avec un passage doux d'une case à l'autre. */
function grandir(a: Float32Array, l: number, h: number, L: number, H: number) {
  const r = new Float32Array(L * H), X = new Int32Array(L), F = new Float32Array(L);
  for (let x = 0; x < L; x++) { const u = Math.max(0, Math.min(l - 1.001, ((x + 0.5) * l) / L - 0.5)); X[x] = u | 0; F[x] = u - X[x]; }
  for (let y = 0; y < H; y++) { const v = Math.max(0, Math.min(h - 1.001, ((y + 0.5) * h) / H - 0.5)), y0 = v | 0, fy = v - y0, a0 = y0 * l, a1 = a0 + (h > 1 ? l : 0); for (let x = 0; x < L; x++) { const i = X[x], fx = F[x]; r[y * L + x] = (a[a0 + i] * (1 - fx) + a[a0 + i + 1] * fx) * (1 - fy) + (a[a1 + i] * (1 - fx) + a[a1 + i + 1] * fx) * fy; } }
  return r;
}

export async function detourer(img: CanvasImageSource & { width: number; height: number }, sujet: Sujet, suivi: (e: Etat) => void): Promise<Decoupe> {
  const W0 = img instanceof HTMLImageElement ? img.naturalWidth : img.width, H0 = img instanceof HTMLImageElement ? img.naturalHeight : img.height, k = Math.min(1, MAX / Math.max(W0, H0)), photo = toile(W0 * k, H0 * k), L = photo.width, H = photo.height;
  const gp = cx(photo, true); gp.fillStyle = "#fff"; gp.fillRect(0, 0, L, H); gp.drawImage(img, 0, 0, L, H);
  // 1. La photo en petit, telle que le modèle l'attend.
  let l = 320, h = 320;
  if (sujet === "personne") { const q = Math.min(512 / Math.min(L, H), 800 / Math.max(L, H)); l = Math.max(64, Math.round((L * q) / 32) * 32); h = Math.max(64, Math.round((H * q) / 32) * 32); }
  // Réduire par moitiés évite les dents de scie.
  let s: HTMLCanvasElement = photo; while (s.width / 2 > l && s.height / 2 > h) { const d = toile(s.width / 2, s.height / 2); cx(d).drawImage(s, 0, 0, d.width, d.height); s = d; }
  const p = toile(l, h); cx(p, true).drawImage(s, 0, 0, l, h); const o = cx(p, true).getImageData(0, 0, l, h).data, n = l * h, x = new Float32Array(n * 3);
  let max = 1; if (sujet === "objet") for (let i = 0; i < n * 4; i++) if (i % 4 !== 3 && o[i] > max) max = o[i];
  const moy = sujet === "objet" ? [0.485, 0.456, 0.406] : [0.5, 0.5, 0.5], ec = sujet === "objet" ? [0.229, 0.224, 0.225] : [0.5, 0.5, 0.5], div = sujet === "objet" ? max : 255;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (o[i * 4 + c] / div - moy[c]) / ec[c];
  const r = await calculer(sujet, x, l, h, suivi), m = new Float32Array(n); let bas = 0, haut = 1; if (sujet === "objet") { bas = Infinity; haut = -Infinity; for (const v of r.masque) { if (v < bas) bas = v; if (v > haut) haut = v; } } if (haut - bas < 1e-3) { bas = 0; haut = 1; }
  for (let i = 0; i < n; i++) m[i] = Math.max(0, Math.min(1, (r.masque[i] - bas) / (haut - bas)));
  // 2. Filtre guidé : dans chaque petit voisinage, le masque suit la lumière de la photo. Le bord colle alors aux vrais contours.
  const lum = new Float32Array(n), R = sujet === "objet" ? 3 : 2, eps = 6e-4; for (let i = 0; i < n; i++) lum[i] = (0.3 * o[i * 4] + 0.59 * o[i * 4 + 1] + 0.11 * o[i * 4 + 2]) / 255;
  const mi = flou(lum, l, h, R), mp = flou(m, l, h, R), ii = flou(lum.map((v) => v * v), l, h, R), ip = flou(lum.map((v, i) => v * m[i]), l, h, R), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = (ip[i] - mi[i] * mp[i]) / (ii[i] - mi[i] * mi[i] + eps); b[i] = mp[i] - a[i] * mi[i]; }
  const A = grandir(flou(a, l, h, R), l, h, L, H), B = grandir(flou(b, l, h, R), l, h, L, H), M = grandir(m, l, h, L, H), dg = gp.getImageData(0, 0, L, H), D = dg.data, N = L * H, al = new Float32Array(N);
  for (let i = 0; i < N; i++) { const v = M[i]; let q = v; if (v > 0.03 && v < 0.97) { const g = A[i] * ((0.3 * D[i * 4] + 0.59 * D[i * 4 + 1] + 0.11 * D[i * 4 + 2]) / 255) + B[i]; q = 0.35 * v + 0.65 * Math.max(0, Math.min(1, g)); } al[i] = Math.max(0, Math.min(1, (q - 0.06) / 0.88)); }
  // 3. Sur le bord, la couleur du fond a déteint sur le sujet : on la remplace par celle du sujet tout proche.
  const q = Math.max(1, Math.round(Math.max(L, H) / 600)), pl = Math.ceil(L / q), ph = Math.ceil(H / q), C = [0, 1, 2].map(() => new Float32Array(pl * ph)), P = new Float32Array(pl * ph);
  for (let y = 0; y < ph; y++) for (let z = 0; z < pl; z++) { const i = Math.min(H - 1, y * q) * L + Math.min(L - 1, z * q), w = al[i] > 0.96 ? 1 : 0; P[y * pl + z] = w; for (let c = 0; c < 3; c++) C[c][y * pl + z] = w * D[i * 4 + c]; }
  const FP = flou(P, pl, ph, 5), FC = C.map((c) => flou(c, pl, ph, 5));
  for (let i = 0; i < N; i++) { const v = al[i]; if (v < 0.01 || v > 0.96) continue; const y = ((i / L) | 0) / q | 0, z = (i % L) / q | 0, j = y * pl + z; if (FP[j] < 0.02) continue; const f = (1 - v) * 0.9; for (let c = 0; c < 3; c++) D[i * 4 + c] = D[i * 4 + c] * (1 - f) + (FC[c][j] / FP[j]) * f; }
  gp.putImageData(dg, 0, 0);
  const masque = toile(L, H), gm = cx(masque), im = gm.createImageData(L, H); for (let i = 0; i < N; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = al[i] * 255; } gm.putImageData(im, 0, 0);
  return { photo, masque };
}

export type Fond = { genre: "vide" } | { genre: "uni"; couleur: string } | { genre: "flou" };
/** Assemble le fond choisi et le sujet découpé. */
export function assembler(d: Decoupe, fond: Fond, origine: CanvasImageSource, serre: boolean, sortie = document.createElement("canvas")) {
  const L = d.photo.width, H = d.photo.height, s = toile(L, H), g = cx(s); g.drawImage(d.photo, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(d.masque, 0, 0);
  let x = 0, y = 0, l = L, h = H;
  if (serre) { const k = Math.min(1, 400 / Math.max(L, H)), p = toile(L * k, H * k), gp = cx(p, true); gp.drawImage(d.masque, 0, 0, p.width, p.height); const o = gp.getImageData(0, 0, p.width, p.height).data; let a = p.width, b = p.height, c = -1, e = -1; for (let i = 3, n = 0; i < o.length; i += 4, n++) if (o[i] > 40) { const X = n % p.width, Y = (n / p.width) | 0; if (X < a) a = X; if (X > c) c = X; if (Y < b) b = Y; if (Y > e) e = Y; } if (c >= 0) { const m = 0.03 * Math.max(c - a, e - b) + 1; x = Math.max(0, (a - m) / k); y = Math.max(0, (b - m) / k); l = Math.min(L - x, (c - a + 1 + 2 * m) / k); h = Math.min(H - y, (e - b + 1 + 2 * m) / k); } }
  sortie.width = Math.round(l); sortie.height = Math.round(h); const r = sortie.getContext("2d")!; r.imageSmoothingQuality = "high";
  if (fond.genre === "uni") { r.fillStyle = fond.couleur; r.fillRect(0, 0, sortie.width, sortie.height); }
  if (fond.genre === "flou") { const f = Math.max(L, H) / 60, p = toile(L / f, H / f), q = toile(L / f / 2, H / f / 2); cx(q).drawImage(origine, 0, 0, q.width, q.height); cx(p).drawImage(q, 0, 0, p.width, p.height); r.drawImage(p, -x - f * 2, -y - f * 2, L + f * 4, H + f * 4); }
  r.drawImage(s, -x, -y); return sortie;
}
