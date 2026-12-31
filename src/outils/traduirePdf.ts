/* Traduire un PDF ou une image en gardant sa mise en page : l'ancien texte est retiré, le nouveau est posé au même endroit, réduit s'il le faut. */
import { reconnaitreZones, type ZoneLue } from "./ocr";
import { base } from "./pagePdf";
import { couleurs, PUCE, rendre, zones, type Bout as BoutPdf, type Zone } from "./pdfPpt";
import { moteur, ouvrirPdf } from "./pdfjs";
import { lignes, lire, mediane, teinter } from "./pdfWord";
import { appliquer, type Objet } from "./retoucher";
import type { Bout, Traducteur } from "./traduire";

type Police = Extract<Objet, { genre: "texte" }>["f"];
type Style = { f: Police; g: boolean; i: boolean; k: string };
type Pose = { x: number; y: number; c: number; t: string; s: Style }; // y : la ligne d'écriture
const police = (f: string): Police => (/times|serif|georgia|garamond|roman/i.test(f) && !/sans/i.test(f) ? "times" : /cambria/i.test(f) ? "cambria" : /courier|mono/i.test(f) ? "courier" : /calibri|carlito|aptos/i.test(f) ? "calibri" : "arial");
const fichier = (s: Style) => `${s.f}-${s.g ? "gras" : "normal"}${s.i ? "-italique" : ""}`, css = (s: Style, c: number) => `${s.i ? "italic " : ""}${s.g ? 700 : 400} ${c}px "gare-${s.f}"`;
const chargees = new Map<string, Promise<unknown>>(), charger = (s: Style) => { const n = fichier(s); if (!chargees.has(n)) { const p = new FontFace(`gare-${s.f}`, `url(${base(`polices/${n}.ttf`)})`, { weight: s.g ? "700" : "400", style: s.i ? "italic" : "normal" }); document.fonts.add(p); chargees.set(n, p.load()); } return chargees.get(n)!; };
const g0 = () => document.createElement("canvas").getContext("2d")!;

/** Coupe un paragraphe en lignes qui tiennent dans la largeur donnée. */
function couper(g: CanvasRenderingContext2D, B: { t: string; s: Style }[], c: number, large: number): { P: { x: number; t: string; s: Style }[]; l: number }[] {
  const M: { t: string; s: Style }[] = []; for (const b of B) for (const t of b.t.match(/[ \t\n]+|[^ \t\n]+/g) ?? []) M.push({ t: /^[ \t\n]+$/.test(t) ? " " : t, s: b.s });
  const R: { P: { x: number; t: string; s: Style }[]; l: number }[] = [{ P: [], l: 0 }], mes = (t: string, s: Style) => { g.font = css(s, 100); return (g.measureText(t).width * c) / 100; };
  for (let i = 0; i < M.length; ) { // un mot peut changer de style en son milieu : ses morceaux restent ensemble
    if (M[i].t === " ") { const d = R[R.length - 1]; if (d.P.length) { d.P.push({ x: d.l, ...M[i] }); d.l += mes(" ", M[i].s); } i++; continue; }
    let j = i, l = 0; while (j < M.length && M[j].t !== " ") l += mes(M[j].t, M[j++].s); let d = R[R.length - 1]; if (d.P.length && d.l + l > large + 0.5) { R.push({ P: [], l: 0 }); d = R[R.length - 1]; } for (; i < j; i++) { d.P.push({ x: d.l, ...M[i] }); d.l += mes(M[i].t, M[i].s); }
  }
  for (const d of R) while (d.P.at(-1)?.t === " ") d.l = d.P.pop()!.x; return R.filter((d) => d.P.length);
}
/** Pose des paragraphes dans un cadre : la lettre rapetisse jusqu'à ce que tout tienne. */
function caser(P: { t: string; s: Style }[][], z: { x: number; l: number; y: number; h: number; c: number; pas: number; al: "l" | "ctr" | "r" }, min = 0.62): { R: Pose[]; serre: boolean } {
  const g = g0(); let k = 1, L = P.map((b) => couper(g, b, z.c, z.l)); const n = () => L.reduce((s, p) => s + p.length, 0), trop = () => n() * z.pas * k > z.h + z.pas * 0.3 || L.some((p) => p.some((d) => d.l > z.l + 1)); while (trop() && k > min) { k -= 0.03; L = P.map((b) => couper(g, b, z.c * k, z.l)); }
  const R: Pose[] = [], pas = z.pas * k; let i = 0; for (const p of L) for (const d of p) { const dx = z.al === "ctr" ? (z.l - d.l) / 2 : z.al === "r" ? z.l - d.l : 0, y = z.y + i++ * pas; let c: Pose | null = null; for (const m of d.P) { if (c && c.s === m.s) c.t += m.t; else { c = { x: z.x + dx + m.x, y, c: z.c * k, t: m.t, s: m.s }; R.push(c); } } } return { R, serre: k <= min + 0.03 && trop() };
}
type Para = { z: number; tete: string; S: Style[]; b: Bout[] };
export type BilanPdf = { blob: Blob; pages: number; phrases: number; images: number; serres: number };

export async function traduirePdf(f: Blob, tr: Traducteur, avance: (p: number) => void): Promise<BilanPdf> {
  const d = await ouvrirPdf(f), { OPS } = await moteur(), O: Objet[] = []; let id = 1, nb = 0, images = 0, serres = 0;
  try {
    for (let n = 1; n <= d.numPages; n++) {
      const part = (p: number) => avance((n - 1 + p) / d.numPages), page = await d.getPage(n), v = page.getViewport({ scale: 1 }), { M } = await lire(page, OPS as unknown as Record<string, number>);
      if (M.reduce((s, m) => s + m.t.trim().length, 0) < 3) { // page scannée : elle est lue comme une photo
        const c = await rendre(page, Math.min(200 / 72, 2600 / Math.max(v.width, v.height)), false), r = await traduireToile(c, tr, part); if (r.phrases) { images++; nb += r.phrases; serres += r.serres; const o = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.88)); if (o) O.push({ id: id++, p: n - 1, genre: "image", src: `page-${n}`, o, x: 0, y: 0, l: v.width, h: v.height }); } c.width = 0; page.cleanup(); continue;
      }
      const k = Math.min(1.8, Math.sqrt(5e6 / (v.width * v.height))), entier = await rendre(page, k, false); teinter(M, entier, k); if (M.some((m) => !m.k)) { const nu = await rendre(page, k, true); couleurs(M, entier, nu, k); nu.width = 0; } entier.width = 0;
      const Z = zones(M), P: Para[] = []; Z.forEach((z, zi) => { for (const b0 of z.P) { const tete = PUCE.exec(b0.map((q) => q.t).join(""))?.[0] ?? "", S: Style[] = [], b: Bout[] = []; let ote = tete.length; for (const q of b0) { const t = q.t.slice(Math.min(ote, q.t.length)); ote -= q.t.length - t.length; const s = style(q); let i = S.findIndex((w) => w.f === s.f && w.g === s.g && w.i === s.i && w.k === s.k); if (i < 0) i = S.push(s) - 1; if (!t) continue; if (b.at(-1)?.s === i) b.at(-1)!.t += t; else b.push({ t, s: i }); } P.push({ z: zi, tete, S, b }); } });
      const R = await tr.phrases(P.map((q) => q.b), part); await Promise.all([...new Map(P.flatMap((q) => q.S).map((s) => [fichier(s), s])).values()].map(charger));
      const bordG = Math.min(...Z.map((z) => z.x)), bordD = Math.max(v.width - bordG, ...Z.map((z) => z.x + z.l)), touchees = new Set<number>();
      Z.forEach((z, zi) => {
        const I = P.map((q, i) => ({ q, r: R[i] })).filter((o) => o.q.z === zi), change = I.filter((o) => o.q.b.map((b) => b.t).join("") !== o.r.map((b) => b.t).join("")); if (!change.length) return; nb += change.length; touchees.add(zi);
        const c = z.P[0][0].c, seule = z.h < z.pas * 1.5, voisin = (droite: boolean) => Math.min(...Z.filter((o) => o !== z && o.y < z.y + z.h && o.y + o.h > z.y && (droite ? o.x >= z.x + z.l - 1 : o.x + o.l <= z.x + 1)).map((o) => (droite ? o.x - (z.x + z.l) : z.x - (o.x + o.l))), droite ? bordD - z.x - z.l : z.x - bordG), libreD = Math.max(0, voisin(true) - c * 0.6), libreG = Math.max(0, voisin(false) - c * 0.6);
        let { x, l } = z; const plus = seule ? 1 : 0.04; if (z.al === "l") l += Math.min(libreD, z.l * plus + (seule ? c * 8 : 0)); else if (z.al === "r") { const e = Math.min(libreG, z.l * plus); x -= e; l += e; } else { const e = Math.min(libreD, libreG, z.l * plus); x -= e; l += 2 * e; }
        const y = z.y + (z.pas - c * 1.17) * 0.5 + c * 0.95, dessous = Math.min(v.height - 20, ...Z.filter((o) => o !== z && o.y > z.y + z.h * 0.5 && o.x < x + l && o.x + o.l > x).map((o) => o.y)) - z.y - z.h, r = caser(I.map(({ q, r }) => [...(q.tete ? [{ t: q.tete, s: q.S[0] }] : []), ...r.map((b) => ({ t: b.t, s: q.S[b.s] ?? q.S[0] }))]), { x, l, y, h: z.h + (seule ? 0 : Math.max(0, Math.min(z.pas, dessous - z.pas * 0.4))), c, pas: z.pas, al: z.al }); if (r.serre) serres++;
        for (const p of r.R) if (p.t.trim()) O.push({ id: id++, p: n - 1, genre: "texte", t: p.t, c: p.c, f: p.s.f, g: p.s.g, i: p.s.i, k: p.s.k, x: p.x, y: p.y - p.c * 0.95, l: 10, h: p.c * 1.22 });
      });
      for (const g of lignes(M)) for (const m of g.cases) { const c = mediane(m.map((w) => w.c)), x = m[0].x, r = m[m.length - 1].r; if (![...touchees].some((zi) => { const z = Z[zi]; return x >= z.x - 1 && r <= z.x + z.l + 1 && g.y > z.y && g.y < z.y + z.h + 1; })) continue; O.push({ id: id++, p: n - 1, genre: "retire", x, y: g.y - c * 0.95, l: r - x, h: c * 1.22, avant: { genre: "texte", x, y: g.y - c * 0.95, l: r - x, h: c * 1.22 } }); }
      page.cleanup();
    }
    return { blob: O.length ? await appliquer(f, d, O) : f, pages: d.numPages, phrases: nb, images, serres };
  } finally { await d.loadingTask.destroy(); }
}
const style = (q: BoutPdf): Style => { const f = police(q.f); return { f, g: q.g, i: q.i && (f === "arial" || f === "calibri"), k: `#${q.k || "111111"}` }; };

/** Traduit le texte d'une image, sur place : le fond est reconstitué sous l'ancien texte, puis le nouveau est écrit par-dessus. */
export async function traduireToile(c: HTMLCanvasElement, tr: Traducteur, avance: (p: number) => void): Promise<{ phrases: number; serres: number; original: string; texte: string }> {
  const Z = await reconnaitreZones(c, tr.sens === "fr-en" ? "fra" : "eng", (p) => avance(p * 0.7)), R = await tr.phrases(Z.map((z) => [{ t: z.t, s: 0 }]), (p) => avance(0.7 + p * 0.3)), g = c.getContext("2d", { willReadFrequently: true })!; let phrases = 0, serres = 0; const s0: Style = { f: "arial", g: false, i: false, k: "#111111" }; await Promise.all([charger(s0), charger({ ...s0, g: true })]);
  // La mesure d'une ligne lue varie un peu : les textes de taille voisine reprennent la taille la plus courante de la page.
  const courant = mediane(Z.flatMap((z) => z.lignes.flatMap((q) => Array(Math.ceil(q.l / Math.max(8, q.c))).fill(q.c) as number[])));
  const F = Z.map((z, i) => ({ z, t: R[i].map((b) => b.t).join("") })).filter((o) => o.t !== o.z.t), encre = F.map(({ z }) => effacer(g, z)); F.forEach(({ z, t }, i) => {
    phrases++; const L = z.lignes, x0 = Math.min(...L.map((q) => q.x)), x1 = Math.max(...L.map((q) => q.x + q.l)), h = mediane(L.map((q) => q.h)), c1 = mediane(L.map((q) => q.c)), cc = Math.abs(c1 / courant - 1) < 0.28 ? courant : c1, pas = L.length > 1 ? mediane(L.slice(1).map((q, j) => q.base - L[j].base)) : cc * 1.2, centre = L.length > 1 && L.every((q) => Math.abs(q.x + q.l / 2 - (x0 + x1) / 2) < h * 0.5) && L.some((q) => Math.abs(q.x - x0) > h), s = { ...s0, k: encre[i].k, g: encre[i].gras };
    const libre = Math.min(c.width - x1 - h * 0.4, ...Z.filter((o) => o !== z && o.lignes.some((q) => q.x >= x1 && q.y < L.at(-1)!.y + L.at(-1)!.h && q.y + q.h > L[0].y)).map((o) => Math.min(...o.lignes.map((q) => q.x)) - x1 - h * 0.6)), l = x1 - x0 + (centre ? 0 : Math.max(0, Math.min(libre, L.length === 1 ? (x1 - x0) * 0.4 : h)));
    const r = caser([[{ t, s }]], { x: x0, l, y: L[0].base, h: L.at(-1)!.y + L.at(-1)!.h - L[0].y + (L.length > 1 ? pas * 0.5 : 0), c: cc, pas, al: centre ? "ctr" : "l" }, 0.45); if (r.serre) serres++; g.textBaseline = "alphabetic"; for (const p of r.R) { g.font = css(p.s, p.c); g.fillStyle = p.s.k; g.fillText(p.t, p.x, p.y); } });
  return { phrases, serres, original: Z.map((z) => z.t).join("\n\n"), texte: R.map((b) => b.map((q) => q.t).join("")).join("\n\n") };
}
/** Gomme les lignes d'une zone en reprenant, colonne par colonne, la couleur juste au-dessus et juste au-dessous. Rend la couleur de l'encre. */
function effacer(g: CanvasRenderingContext2D, z: ZoneLue): { k: string; gras: boolean } {
  let encre = [17, 17, 17], fort = -1, noir = 0, tout = 0; const W0 = g.canvas.width, H0 = g.canvas.height;
  for (const q of z.lignes) {
    const m = Math.max(2, Math.round(q.h * 0.14)), x = Math.max(0, Math.round(q.x - m)), y = Math.max(0, Math.round(q.y - m)), l = Math.min(W0 - x, Math.round(q.l + 2 * m)), h = Math.min(H0 - y, Math.round(q.h + 2 * m)); if (l < 2 || h < 4) continue; const D = g.getImageData(x, y, l, h), o = D.data;
    const bord = (ligne: number) => { const R = [0, 1, 2].map((v) => { const c = new Float32Array(l), r = Math.max(4, Math.round(q.h * 0.5)), S = new Float32Array(l); for (let i = 0; i < l; i++) c[i] = o[(ligne * l + i) * 4 + v]; for (let i = 0; i < l; i++) { const a = Array.from(c.subarray(Math.max(0, i - r), Math.min(l, i + r + 1))).sort((p, n) => p - n); S[i] = a[a.length >> 1]; } return S; }); return R; }, H = bord(0), B = bord(h - 1);
    for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) { const p = (j * l + i) * 4, w = j / (h - 1); let e = 0; const f = [0, 1, 2].map((v) => H[v][i] * (1 - w) + B[v][i] * w); for (let v = 0; v < 3; v++) e += Math.abs(o[p + v] - f[v]); tout++; if (e > 140) noir++; if (e > fort) { fort = e; encre = [o[p], o[p + 1], o[p + 2]]; } o[p] = f[0]; o[p + 1] = f[1]; o[p + 2] = f[2]; o[p + 3] = 255; }
    g.putImageData(D, x, y);
  }
  return { k: `#${encre.map((v) => v.toString(16).padStart(2, "0")).join("")}`, gras: tout > 0 && noir / tout > 0.265 };
}
