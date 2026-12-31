/* Comparer deux PDF : les mots retirés, ajoutés ou changés, même quand le texte a glissé d'une ligne ou d'une page, puis les images et les dessins. */
import type { PDFDocumentProxy } from "pdfjs-dist";
import { lignes, lire } from "./pdfWord";
import { dessiner, moteur, ouvrirPdf } from "./pdfjs";

export type Cadre = { x: number; y: number; l: number; h: number };
export type Unite = Cadre & { t: string; n: string; p: number };
export type Ecart = { genre: "change" | "ajout" | "retrait" | "dessin"; avant: Unite[]; apres: Unite[]; /** page de chaque côté, -1 si elle n'existe pas */ pa: number; pb: number; zones?: { a: Cadre[]; b: Cadre[] } };
export type Couple = [number, number];
export type Comparaison = { a: PDFDocumentProxy; b: PDFDocumentProxy; couples: Couple[]; ecarts: Ecart[]; mots: [number, number]; sansTexte: boolean };

const plat = (s: string) => s.normalize("NFKC").replace(/[’‘ʼ]/g, "'").replace(/[“”«»]/g, '"').replace(/[‐‑–—]/g, "-").replace(/\u00ad/g, "");
async function unites(d: PDFDocumentProxy, avance: () => void): Promise<Unite[]> {
  const { OPS } = await moteur(), R: Unite[] = [], g = document.createElement("canvas").getContext("2d")!;
  for (let p = 0; p < d.numPages; p++) {
    const page = await d.getPage(p + 1), { M } = await lire(page, OPS as unknown as Record<string, number>);
    // Un morceau de texte du PDF peut contenir plusieurs mots, ou la moitié d'un seul : on recoupe aux espaces.
    for (const l of lignes(M)) for (const c of l.cases) { let neuf = true; c.forEach((m, i) => { const q = c[i - 1]; if (q && (m.x - q.r > 0.13 * m.c || /\s$/.test(q.t) || /^\s/.test(m.t))) neuf = true; g.font = `${m.g ? "700 " : ""}100px Arial, sans-serif`; const large = g.measureText(m.t).width || 1, k = (m.r - m.x) / large; for (const w of m.t.matchAll(/\S+/g)) { const x = m.x + g.measureText(m.t.slice(0, w.index)).width * k, r = x + g.measureText(w[0]).width * k; const d2 = R[R.length - 1]; if (!neuf && w.index === 0 && d2 && d2.p === p) { d2.t += w[0]; d2.n = plat(d2.t); d2.l = r - d2.x; } else R.push({ t: w[0], n: plat(w[0]), p, x, y: m.y - m.c * 0.88, l: r - x, h: m.c * 1.12 }); neuf = false; } if (/\s$/.test(m.t)) neuf = true; }); }
    page.cleanup(); avance();
  }
  return R;
}
/** Ce que dit un en-tête : seuls les nombres qui changent d'une page à l'autre sont neutralisés, une année reste comparée. */
const dits = new WeakMap<Unite[], string>();
/** Sépare les en-têtes et pieds de page, répétés de page en page : mêlés au texte, ils feraient de fausses différences dès qu'une page se décale. */
async function trier(d: PDFDocumentProxy, U: Unite[]): Promise<{ corps: Unite[]; marges: Unite[][] }> {
  if (d.numPages < 2) return { corps: U, marges: [] }; const H = await Promise.all(Array.from({ length: d.numPages }, async (_, i) => (await d.getPage(i + 1)).getViewport({ scale: 1 }).height)), L: Unite[][] = [];
  for (const u of U) { const q = L[L.length - 1]?.[0]; if (q && q.p === u.p && Math.abs(q.y - u.y) < u.h * 0.5) L[L.length - 1].push(u); else L.push([u]); } const taille = U.map((u) => u.h).sort((a, b) => a - b)[U.length >> 1] ?? 0, cle = (l: Unite[]) => l.map((u) => (l[0].h > taille * 1.2 ? u.n : u.n.replace(/\d+/g, "#"))).join(" "), C = new Map<string, { l: Unite[]; y: number; pages: Set<number>; fixes: boolean[] }[]>();
  for (const l of L) { const u = l[0], y = u.y / H[u.p]; if (y > 0.13 && y < 0.87) continue; const k = cle(l), G = C.get(k) ?? [], g = G.find((x) => Math.abs(x.y - y) < 0.012); if (g) { g.pages.add(u.p); l.forEach((x, i) => { if (x.n !== g.l[i].n) g.fixes[i] = false; }); } else G.push({ l, y, pages: new Set([u.p]), fixes: l.map((x) => x.n !== String(d.numPages)) }); C.set(k, G); }
  const bons = [...C.values()].flat().filter((g) => g.pages.size >= Math.max(2, d.numPages * 0.5)), dedans = new Set(L.filter((l) => { const y = l[0].y / H[l[0].p]; return (y <= 0.13 || y >= 0.87) && bons.some((g) => Math.abs(g.y - y) < 0.012 && cle(g.l) === cle(l)); }).flat()); return { corps: U.filter((u) => !dedans.has(u)), marges: bons.map((g) => { dits.set(g.l, g.l.map((u, i) => (g.fixes[i] ? u.n : u.n.replace(/\d+/g, "#"))).join(" ")); return g.l; }) };
}
type Pas = [number, number, number, number]; // [début a, fin a, début b, fin b] d'un morceau différent
/** Myers : la plus courte suite de retraits et d'ajouts. « null » si les deux textes sont trop éloignés. */
function myers(A: string[], B: string[], a0: number, a1: number, b0: number, b1: number, max: number): Pas[] | null {
  const n = a1 - a0, m = b1 - b0, T: Int32Array[] = []; let V = new Int32Array(2 * Math.min(max, n + m) + 3), o = Math.min(max, n + m) + 1, fin = -1;
  for (let d = 0; d <= Math.min(max, n + m); d++) { T.push(V.slice(o - d - 1, o + d + 2)); for (let k = -d; k <= d; k += 2) { let x = k === -d || (k !== d && V[o + k - 1] < V[o + k + 1]) ? V[o + k + 1] : V[o + k - 1] + 1, y = x - k; while (x < n && y < m && A[a0 + x] === B[b0 + y]) { x++; y++; } V[o + k] = x; if (x >= n && y >= m) { fin = d; break; } } if (fin >= 0) break; }
  if (fin < 0) return null; const R: Pas[] = []; let x = n, y = m; for (let d = fin; d > 0; d--) { const v = T[d], c = d + 1, k = x - y, bas = k === -d || (k !== d && v[c + k - 1] < v[c + k + 1]), pk = bas ? k + 1 : k - 1, px = v[c + pk], py = px - pk; const mx = bas ? px : px + 1, my = mx - k; void my; R.push(bas ? [a0 + px, a0 + px, b0 + py, b0 + py + 1] : [a0 + px, a0 + px + 1, b0 + py, b0 + py]); x = px; y = py; } V = new Int32Array(0); o = 0; return R.reverse();
}
/** Coupe d'abord le texte aux passages uniques et communs, pour rester rapide sur un long document. */
export function differences(A: string[], B: string[]): Pas[] {
  const R: Pas[] = [], va = (a0: number, a1: number, b0: number, b1: number, prof: number) => {
    while (a0 < a1 && b0 < b1 && A[a0] === B[b0]) { a0++; b0++; } while (a0 < a1 && b0 < b1 && A[a1 - 1] === B[b1 - 1]) { a1--; b1--; } if (a0 === a1 && b0 === b1) return; if (a0 === a1 || b0 === b1) { R.push([a0, a1, b0, b1]); return; }
    if (a1 - a0 + b1 - b0 > 1600 && prof < 12) { const cle = (X: string[], i: number) => `${X[i]} ${X[i + 1]} ${X[i + 2]}`, C = new Map<string, [number, number, number, number]>(); for (let i = a0; i < a1 - 2; i++) { const q = C.get(cle(A, i)) ?? [0, 0, 0, 0]; q[0]++; q[1] = i; C.set(cle(A, i), q); } for (let i = b0; i < b1 - 2; i++) { const q = C.get(cle(B, i)); if (q) { q[2]++; q[3] = i; } }
      const P = [...C.values()].filter((q) => q[0] === 1 && q[2] === 1).map((q) => [q[1], q[3]]).sort((p, q) => p[0] - q[0]), tas: number[] = [], prec: number[] = []; P.forEach((p, i) => { let l = 0, h = tas.length; while (l < h) { const c = (l + h) >> 1; if (P[tas[c]][1] < p[1]) l = c + 1; else h = c; } prec[i] = l ? tas[l - 1] : -1; tas[l] = i; }); const S: number[][] = []; for (let i = tas[tas.length - 1] ?? -1; i >= 0; i = prec[i]) S.push(P[i]); S.reverse(); if (S.length) { let a = a0, b = b0; for (const [x, y] of S) { if (x < a || y < b) continue; va(a, x, b, y, prof + 1); a = x + 1; b = y + 1; } va(a, a1, b, b1, prof + 1); return; } }
    const q = myers(A, B, a0, a1, b0, b1, 2500); if (q) R.push(...q); else R.push([a0, a1, b0, b1]);
  }; va(0, A.length, 0, B.length, 0);
  // Deux changements séparés par un seul petit mot se lisent mieux ensemble.
  const F: Pas[] = []; for (const r of R) { const d = F[F.length - 1]; if (d) { const e = r[0] - d[1], commun = A.slice(d[1], r[0]).join(""); if (e === r[2] - d[3] && (e === 0 || (e === 1 && commun.length < 4 && !/[.:;!?]$/.test(commun)))) { d[1] = r[1]; d[3] = r[3]; continue; } } F.push([...r]); }
  // « 1 250 000 » s'écrit en trois morceaux : si un seul change, on montre le nombre entier.
  F.forEach((r, i) => { if (r[0] === r[1] || r[2] === r[3] || ![...A.slice(r[0], r[1]), ...B.slice(r[2], r[3])].every((x) => /^\d{1,3}\D?$/.test(x))) return; const g = F[i - 1]?.[1] ?? 0, d = F[i + 1]?.[0] ?? A.length; while (r[0] > g && r[2] > 0 && /^\d{3}/.test(A[r[0]]) && /^\d{3}/.test(B[r[2]]) && /^\d{1,3}$/.test(A[r[0] - 1])) { r[0]--; r[2]--; } while (r[1] < d && /^\d{1,3}$/.test(A[r[1] - 1]) && /^\d{3}\D?$/.test(A[r[1]])) { r[1]++; r[3]++; } }); return F;
}
/** Quelle page répond à quelle page : on suit les mots communs, sinon l'ordre. */
function apparier(U: Unite[], V: Unite[], P: Pas[], na: number, nb: number): Couple[] {
  const lien = new Map<string, number>(); let i = 0, j = 0; const suit = (fa: number, fb: number) => { while (i < fa && j < fb) { const k = `${U[i].p},${V[j].p}`; lien.set(k, (lien.get(k) ?? 0) + 1); i++; j++; } i = fa; j = fb; }; for (const [a0, a1, b0, b1] of P) { suit(a0, b0); i = a1; j = b1; } suit(U.length, V.length); const vides = (X: Unite[], p: number) => !X.some((u) => u.p === p), note = (a: number, b: number) => (lien.get(`${a},${b}`) ?? 0) + (vides(U, a) && vides(V, b) ? 0.6 : 0.01);
  const T = Array.from({ length: na + 1 }, () => new Float64Array(nb + 1)); for (let a = na - 1; a >= 0; a--) for (let b = nb - 1; b >= 0; b--) T[a][b] = Math.max(T[a + 1][b], T[a][b + 1], T[a + 1][b + 1] + note(a, b)); const R: Couple[] = []; let a = 0, b = 0; while (a < na && b < nb) { if (T[a][b] === T[a + 1][b + 1] + note(a, b)) R.push([a++, b++]); else if (T[a][b] === T[a + 1][b]) R.push([a++, -1]); else R.push([-1, b++]); } while (a < na) R.push([a++, -1]); while (b < nb) R.push([-1, b++]);
  // Une page seule d'un côté, puis une seule de l'autre : ce sont sans doute les mêmes, très remaniées.
  return R.reduce<Couple[]>((S, c) => { const d = S[S.length - 1]; if (d && d[1] < 0 && c[0] < 0) S[S.length - 1] = [d[0], c[1]]; else if (d && d[0] < 0 && c[1] < 0) S[S.length - 1] = [c[0], d[1]]; else S.push(c); return S; }, []);
}
/** Les zones où deux pages ne se ressemblent pas, en laissant de côté les endroits où il y a du texte : il est comparé mot à mot. */
async function dessins(a: PDFDocumentProxy, b: PDFDocumentProxy, [pa, pb]: Couple, U: Unite[], V: Unite[], paires: [Unite, Unite][]): Promise<Cadre[]> {
  const L = 620, A = await a.getPage(pa + 1), B = await b.getPage(pb + 1), va = A.getViewport({ scale: 1 }), vb = B.getViewport({ scale: 1 }); if (Math.abs(va.width / va.height - vb.width / vb.height) > 0.03) return [{ x: 0, y: 0, l: vb.width, h: vb.height }];
  const [x, y] = [(await dessiner(A, { largeur: L })).toile, (await dessiner(B, { largeur: L })).toile], w = Math.min(x.width, y.width), h = Math.min(x.height, y.height), C = 10, nx = Math.ceil(w / C), ny = Math.ceil(h / C), oa = x.getContext("2d")!.getImageData(0, 0, w, h).data, ob = y.getContext("2d")!.getImageData(0, 0, w, h).data, k = w / va.width, kb = w / vb.width, saute = new Uint8Array(nx * ny), dif = new Uint8Array(nx * ny); x.width = y.width = 0; A.cleanup(); B.cleanup();
  for (const [X, e, p] of [[U, k, pa], [V, kb, pb]] as [Unite[], number, number][]) for (const u of X) if (u.p === p) for (let j = Math.max(0, Math.floor(((u.y - 2) * e) / C)); j <= Math.min(ny - 1, ((u.y + u.h + 3) * e) / C); j++) for (let i = Math.max(0, Math.floor(((u.x - 3) * e) / C)); i <= Math.min(nx - 1, ((u.x + u.l + 3) * e) / C); i++) saute[j * nx + i] = 1;
  const moy = (o: Uint8ClampedArray, i: number, j: number, dx = 0, dy = 0) => { let r = 0, v = 0, b2 = 0, n = 0; for (let q = Math.max(0, j * C + dy); q < Math.min(h, (j + 1) * C + dy); q++) for (let z = Math.max(0, i * C + dx); z < Math.min(w, (i + 1) * C + dx); z++) { const t = (q * w + z) * 4; r += o[t]; v += o[t + 1]; b2 += o[t + 2]; n++; } return n ? [r / n, v / n, b2 / n] : [255, 255, 255]; }, loin = (p: number[], q: number[]) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 42;
  // Un tableau qui a glissé avec son texte n'a pas changé : on compare aussi en suivant le décalage des mots communs les plus proches.
  const D = paires.filter(([u, v]) => u.p === pa && v.p === pb).map(([u, v]) => ({ y: ((v.y + v.h / 2) * kb) / C, dx: Math.round(u.x * k - v.x * kb), dy: Math.round((u.y + u.h / 2) * k - (v.y + v.h / 2) * kb) })), pres = Array.from({ length: ny }, (_, j) => { const T = [...D].sort((p, q) => Math.abs(p.y - j) - Math.abs(q.y - j)).slice(0, 14), S = new Map<string, [number, number]>(); for (const t of T) S.set(`${t.dx},${t.dy}`, [t.dx, t.dy]); return [...S.values()].filter(([x2, y2]) => x2 || y2).slice(0, 6); });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!saute[j * nx + i]) { const q = moy(ob, i, j); if (loin(moy(oa, i, j), q) && !pres[j].some(([x2, y2]) => [0, -1, 1].some((e) => !loin(moy(oa, i, j, x2, y2 + e), q)))) dif[j * nx + i] = 1; }
  const R: Cadre[] = [], vu = new Uint8Array(nx * ny); for (let s = 0; s < dif.length; s++) if (dif[s] && !vu[s]) { const P = [s]; vu[s] = 1; let x0 = nx, x1 = 0, y0 = ny, y1 = 0, n = 0; while (P.length) { const q = P.pop()!, i = q % nx, j = (q / nx) | 0; n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const a2 = i + u, b2 = j + v, z = b2 * nx + a2; if (a2 >= 0 && b2 >= 0 && a2 < nx && b2 < ny && dif[z] && !vu[z]) { vu[z] = 1; P.push(z); } } } if (n > 1) R.push({ x: (x0 * C) / kb, y: (y0 * C) / kb, l: ((x1 - x0 + 1) * C) / kb, h: ((y1 - y0 + 1) * C) / kb }); }
  return R.length > 40 ? [{ x: 0, y: 0, l: vb.width, h: vb.height }] : R;
}
export async function comparer(fa: Blob, fb: Blob, avance?: (p: number) => void): Promise<Comparaison> {
  const a = await ouvrirPdf(fa), b = await ouvrirPdf(fb), total = (a.numPages + b.numPages) * 2; let n = 0; const pas = () => avance?.(++n / total), U0 = await unites(a, pas), V0 = await unites(b, pas), { corps: U, marges: MU } = await trier(a, U0), { corps: V, marges: MV } = await trier(b, V0), P = differences(U.map((u) => u.n), V.map((u) => u.n)), couples = apparier(U, V, P, a.numPages, b.numPages), E: Ecart[] = [], vers = (p: number, c: 0 | 1) => couples.find((q) => q[c] === p)?.[c ? 0 : 1] ?? -1;
  for (const [a0, a1, b0, b1] of P) { const avant = U.slice(a0, a1), apres = V.slice(b0, b1), pa = avant[0]?.p ?? vers(apres[0].p, 1), pb = apres[0]?.p ?? vers(avant[0].p, 0); E.push({ genre: avant.length && apres.length ? "change" : apres.length ? "ajout" : "retrait", avant, apres, pa, pb }); }
  const paires: [Unite, Unite][] = []; { let i = 0, j = 0; for (const [a0, a1, b0, b1] of [...P, [U.length, U.length, V.length, V.length] as Pas]) { while (i < a0 && j < b0) paires.push([U[i++], V[j++]]); i = a1; j = b1; } }
  const dit = (l: Unite[]) => dits.get(l) ?? "", seul = MU.filter((l) => !MV.some((m) => dit(m) === dit(l))), neuf = MV.filter((l) => !MU.some((m) => dit(m) === dit(l))); // un en-tête changé partout ne compte qu'une fois
  for (const l of seul) { const i = neuf.findIndex((m) => (m[0].y < 200) === (l[0].y < 200)), m = i >= 0 ? neuf.splice(i, 1)[0] : []; E.push({ genre: m.length ? "change" : "retrait", avant: l, apres: m, pa: l[0].p, pb: m[0]?.p ?? vers(l[0].p, 0) }); } for (const m of neuf) E.push({ genre: "ajout", avant: [], apres: m, pa: vers(m[0].p, 1), pb: m[0].p });
  for (const c of couples) { if (c[0] >= 0 && c[1] >= 0) { const z = await dessins(a, b, c, U0, V0, paires); if (z.length) { const va = (await a.getPage(c[0] + 1)).getViewport({ scale: 1 }), vb = (await b.getPage(c[1] + 1)).getViewport({ scale: 1 }), k = va.width / vb.width; for (const q of z) E.push({ genre: "dessin", avant: [], apres: [], pa: c[0], pb: c[1], zones: { a: [{ x: q.x * k, y: q.y * k, l: q.l * k, h: q.h * k }], b: [q] } }); } } n += 1; pas(); }
  const rang = (e: Ecart) => couples.findIndex((c) => (e.pb >= 0 ? c[1] === e.pb : c[0] === e.pa)), haut = (e: Ecart) => (e.apres[0] ?? e.avant[0] ?? e.zones!.b[0]).y; E.sort((x, y) => rang(x) - rang(y) || haut(x) - haut(y)); avance?.(1);
  return { a, b, couples, ecarts: E, mots: [U0.length, V0.length], sansTexte: !U0.length || !V0.length };
}
/** Réunit les mots d'une même ligne en un seul cadre. */
export function cadres(U: Unite[], p: number): Cadre[] { const R: Cadre[] = []; for (const u of U) { if (u.p !== p) continue; const d = R[R.length - 1]; if (d && Math.abs(d.y - u.y) < u.h * 0.4 && u.x >= d.x && u.x - d.x - d.l < u.h * 1.6) { d.l = u.x + u.l - d.x; d.h = Math.max(d.h, u.h); } else R.push({ x: u.x, y: u.y, l: u.l, h: u.h }); } return R; }

/** Le rapport : les deux versions côte à côte, avec les écarts en couleur. */
export async function rapport(C: Comparaison, fa: File, fb: File, mots: { avant: string; apres: string; absente: string }, avance?: (p: number) => void): Promise<Blob> {
  const { PDFDocument, rgb } = await import("pdf-lib"), d = await PDFDocument.create(); d.registerFontkit((await import("@pdf-lib/fontkit")).default); const { base } = await import("./pagePdf"), lit = async (n: string) => d.embedFont(await (await fetch(base(`polices/${n}.ttf`))).arrayBuffer(), { subset: true }), gras = await lit("calibri-gras"), S = new Set(gras.getCharacterSet()), net = (s: string) => [...s].filter((c) => S.has(c.codePointAt(0)!)).join(""), W = 841.89, H = 595.28, m = 22, col = (W - 3 * m) / 2, tete = 26;
  for (const [i, c] of C.couples.entries()) {
    const E = C.ecarts.filter((e) => (e.pa === c[0] && c[0] >= 0) || (e.pb === c[1] && c[1] >= 0)); if (!E.length && c[0] >= 0 && c[1] >= 0) continue; avance?.(i / C.couples.length); const p = d.addPage([W, H]);
    for (const [cote, doc, f, titre] of [[0, C.a, fa, mots.avant], [1, C.b, fb, mots.apres]] as const) {
      const n = c[cote], X = m + cote * (col + m), nom = net(`${titre} : ${f.name}`); p.drawText(net(`${nom.length > 52 ? `${nom.slice(0, 51)}…` : nom}${n >= 0 ? `, page ${n + 1}` : ""}`), { x: X, y: H - 18, size: 10, font: gras, color: rgb(0.08, 0.12, 0.28) }); if (n < 0) { p.drawText(net(mots.absente), { x: X, y: H / 2, size: 11, font: gras, color: rgb(0.45, 0.5, 0.6) }); continue; }
      const q = await doc.getPage(n + 1), v = q.getViewport({ scale: 1 }), k = Math.min(col / v.width, (H - tete - m) / v.height), { toile } = await dessiner(q, { echelle: Math.min(2.4, (k * 200) / 72) }), j = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/jpeg", 0.82)); toile.width = 0; if (!j) throw new Error("image"); const y0 = H - tete - v.height * k; p.drawImage(await d.embedJpg(await j.arrayBuffer()), { x: X, y: y0, width: v.width * k, height: v.height * k }); p.drawRectangle({ x: X, y: y0, width: v.width * k, height: v.height * k, borderColor: rgb(0.8, 0.84, 0.92), borderWidth: 0.6 });
      const pose = (z: Cadre, coul: [number, number, number], plein: boolean) => p.drawRectangle({ x: X + z.x * k, y: y0 + (v.height - z.y - z.h) * k, width: z.l * k, height: z.h * k, ...(plein ? { color: rgb(...coul), opacity: 0.32 } : { borderColor: rgb(...coul), borderWidth: 1.4 }) }); for (const e of E) { for (const z of cadres(cote ? e.apres : e.avant, n)) pose(z, cote ? [0.1, 0.65, 0.35] : [0.9, 0.2, 0.2], true); if (e.zones) for (const z of cote ? e.zones.b : e.zones.a) pose(z, [0.86, 0.56, 0], false); }
    }
  }
  if (!d.getPageCount()) throw new Error("vide"); d.setProducer("Boîte à outils"); return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
