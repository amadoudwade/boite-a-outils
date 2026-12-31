/* Redresser les pages inclinées d'un PDF. L'angle se lit sur les lignes de texte ; la page est ensuite tournée telle quelle :
   le texte reste du texte, les images gardent leur qualité, et une page déjà droite n'est pas touchée. */
import type { PDFDict as Dico } from "pdf-lib";

export const LIMITE = 20, NEGLIGEABLE = 0.15;
const rad = (a: number) => (a * Math.PI) / 180;

/** L'angle à appliquer pour remettre la page droite, en degrés, dans le sens des aiguilles d'une montre. Zéro si la page est droite, ou si rien ne permet de le dire. */
export function mesurer(c: HTMLCanvasElement): number {
  const { width: W, height: H } = c, o = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = (o[i * 4] * 77 + o[i * 4 + 1] * 151 + o[i * 4 + 2] * 28) >> 8;
  // Le bas des lettres : du sombre avec du clair juste dessous. Le bord du papier est laissé de côté, il ne dit rien du texte.
  const m = Math.round(Math.min(W, H) * 0.03), bords = (dx: number, dy: number, seuil: number) => { const X: number[] = [], Y: number[] = []; for (let y = m; y < H - m; y++) for (let x = m; x < W - m; x++) { const i = y * W + x; if (g[i + dy * W + dx] - g[i] > seuil && g[i] - g[i - dy * W - dx] <= seuil) { X.push(x - W / 2); Y.push(y - H / 2); } } return { X, Y }; };
  const lire = (dx: number, dy: number) => {
    let p = bords(dx, dy, 60); if (p.X.length < 500) p = bords(dx, dy, 28); const n = p.X.length; if (n < 120) return null;
    const pas = Math.max(1, Math.floor(n / 45000)), U: number[] = [], V: number[] = []; for (let i = 0; i < n; i += pas) { U.push(dy ? p.X[i] : -p.Y[i]); V.push(dy ? p.Y[i] : p.X[i]); }
    const R = Math.ceil(Math.hypot(W, H)), h = new Float64Array(2 * R + 2), note = (a: number) => { h.fill(0); const s = Math.sin(rad(a)), k = Math.cos(rad(a)); for (let i = 0; i < U.length; i++) { const v = V[i] * k - U[i] * s + R, b = v | 0, f = v - b; h[b] += 1 - f; h[b + 1] += f; } let t = 0; for (const x of h) t += x * x; return t; };
    let mieux = 0, haut = note(0); const zero = haut, N: number[] = []; for (let a = -LIMITE; a <= LIMITE; a += 0.25) { const s = note(a); N.push(s); if (s > haut) { haut = s; mieux = a; } }
    const autour = mieux; for (let a = autour - 0.25; a <= autour + 0.25; a += 0.02) { const s = note(a); if (s > haut) { haut = s; mieux = a; } }
    N.sort((a, b) => a - b); return { angle: mieux, net: haut / N[N.length >> 1], gain: haut / zero };
  };
  // Dans les deux sens : une page couchée se lit sur ses colonnes. On garde le sens le plus net.
  const L = [lire(0, 1), lire(1, 0)].filter((x) => x !== null).sort((a, b) => b.net - a.net)[0];
  if (!L || L.net < 1.3 || L.gain < 1.03 || Math.abs(L.angle) < NEGLIGEABLE || Math.abs(L.angle) > LIMITE - 0.5) return 0;
  return -Math.round(L.angle * 20) / 20;
}
/** La couleur du papier d'un scan, lue sur ses bords, pour que les coins découverts en tournant ne restent pas blancs. Rien si la page est blanche, ou si ses bords changent trop. */
export function papier(c: HTMLCanvasElement): [number, number, number] | null {
  const { width: W, height: H } = c, g = c.getContext("2d", { willReadFrequently: true })!, e = Math.max(2, Math.round(W * 0.012)), P: number[][] = []; for (const [x, y, w, h] of [[0, 0, W, e], [0, H - e, W, e], [0, 0, e, H], [W - e, 0, e, H]]) { const o = g.getImageData(x, y, w, h).data; for (let i = 0; i < o.length; i += 28) P.push([o[i], o[i + 1], o[i + 2]]); }
  const m = [0, 1, 2].map((k) => P.map((p) => p[k]).sort((a, b) => a - b)[P.length >> 1]) as [number, number, number]; if (Math.min(...m) > 249) return null;
  return P.filter((p) => p.every((v, k) => Math.abs(v - m[k]) < 40)).length > P.length * 0.7 ? m : null;
}
/** La réduction qui laisse voir toute la page une fois tournée. */
export const reduction = (l: number, h: number, a: number) => { const c = Math.abs(Math.cos(rad(a))), s = Math.abs(Math.sin(rad(a))); return Math.min(l / (l * c + h * s), h / (l * s + h * c)); };

type M6 = [number, number, number, number, number, number];
/** « angles » : un par page, zéro pour la laisser telle quelle. « entier » : réduire un peu pour ne rien couper dans les coins. */
export async function redresserPdf(octets: ArrayBuffer, angles: number[], entier: boolean, fonds: ([number, number, number] | null)[] = []): Promise<Blob> {
  const { PDFDocument, PDFName, PDFArray, PDFDict, PDFNumber, PDFRef, PDFStream } = await import("pdf-lib"), d = await PDFDocument.load(octets, { updateMetadata: false }), X = d.context, N = (s: string) => PDFName.of(s), vues = new Set<unknown>();
  const nombres = (q: unknown) => (q instanceof PDFArray ? q.asArray().map((z) => { const v = X.lookup(z); return v instanceof PDFNumber ? v.asNumber() : NaN; }) : []);
  for (const [n, page] of d.getPages().entries()) {
    const a = angles[n] ?? 0; if (!a) continue;
    const b = page.getCropBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, k = entier ? reduction(b.width, b.height, a) : 1, c = Math.cos(rad(-a)) * k, s = Math.sin(rad(-a)) * k, T: M6 = [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy], point = (x: number, y: number) => [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]];
    const brut = page.node.get(N("Contents")), C = page.node.Contents(); if (C && brut) {
      const avant = X.register(X.stream(`${fonds[n] ? `q ${fonds[n]!.map((v) => (v / 255).toFixed(3)).join(" ")} rg ${[b.x, b.y, b.width, b.height].map((x) => x.toFixed(3)).join(" ")} re f Q\n` : ""}q\n${T.map((x) => x.toFixed(6)).join(" ")} cm\n${[b.x, b.y, b.width, b.height].map((x) => x.toFixed(3)).join(" ")} re W n\nq\n`)), apres = X.register(X.stream("\nQ\nQ\n")); // ce qui était hors de la page le reste
      page.node.set(N("Contents"), X.obj([avant, ...(C instanceof PDFArray ? C.asArray() : [brut]).filter((z) => z instanceof PDFRef), apres]));
    }
    for (const r of page.node.Annots()?.asArray() ?? []) { // les liens, les notes et les champs suivent la page
      const A = X.lookup(r); if (!(A instanceof PDFDict) || vues.has(A)) continue; vues.add(A); const suit = (D: Dico, cle: string) => { const v = nombres(D.lookup(N(cle))); if (v.length > 1 && v.length % 2 === 0 && !v.some(Number.isNaN)) D.set(N(cle), X.obj(Array.from({ length: v.length / 2 }, (_, i) => point(v[2 * i], v[2 * i + 1])).flat())); };
      const R = nombres(A.lookup(N("Rect"))); if (R.length !== 4 || R.some(Number.isNaN)) continue;
      if (A.lookup(N("Subtype")) === N("Widget")) { const [x, y] = point((R[0] + R[2]) / 2, (R[1] + R[3]) / 2), l = (Math.abs(R[2] - R[0]) * k) / 2, h = (Math.abs(R[3] - R[1]) * k) / 2; A.set(N("Rect"), X.obj([x - l, y - h, x + l, y + h])); continue; } // une case à remplir ne peut pas être penchée
      const P = [point(R[0], R[1]), point(R[2], R[1]), point(R[2], R[3]), point(R[0], R[3])], xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); A.set(N("Rect"), X.obj([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]));
      for (const cle of ["QuadPoints", "L", "Vertices", "CL"]) suit(A, cle); const I = A.lookup(N("InkList")); if (I instanceof PDFArray) A.set(N("InkList"), X.obj(I.asArray().map((t) => { const v = nombres(X.lookup(t)); return Array.from({ length: v.length >> 1 }, (_, i) => point(v[2 * i], v[2 * i + 1])).flat(); })));
      const F = (A.lookup(N("AP")) as Dico | undefined)?.lookup?.(N("N")); if (F instanceof PDFStream && !vues.has(F)) { vues.add(F); const m = nombres(F.dict.lookup(N("Matrix"))), M = m.length === 6 && !m.some(Number.isNaN) ? m : [1, 0, 0, 1, 0, 0], q = Math.cos(rad(-a)), z = Math.sin(rad(-a)); F.dict.set(N("Matrix"), X.obj([q * M[0] - z * M[1], z * M[0] + q * M[1], q * M[2] - z * M[3], z * M[2] + q * M[3], q * M[4] - z * M[5], z * M[4] + q * M[5]])); }
    }
  }
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
/** Vrai si le document porte une signature électronique : tout changement l'annule. */
export async function signe(octets: ArrayBuffer): Promise<boolean> {
  const { PDFDocument, PDFName, PDFDict } = await import("pdf-lib"), d = await PDFDocument.load(octets, { updateMetadata: false }), N = (s: string) => PDFName.of(s);
  return d.context.enumerateIndirectObjects().some(([, o]) => o instanceof PDFDict && o.lookup(N("FT")) === N("Sig") && !!o.lookup(N("V")));
}
