/* Formulaires PDF : lire et remplir les champs qui existent, repérer les endroits à remplir d'un document ordinaire, et y poser de vrais champs. */
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { PDFFont, PDFPage } from "pdf-lib";
import { lignes, lire, type Mot } from "./pdfWord";
import { dessiner, moteur } from "./pdfjs";
import { base } from "./pagePdf";

export type Cadre = { x: number; y: number; l: number; h: number };
export type Genre = "texte" | "case" | "choix" | "liste";
export type Champ = Cadre & { id: number; p: number; genre: Genre; nom: string; plusieurs: boolean; requis: boolean; /** pour « choix » : les boutons d'un même nom s'excluent */ valeur: string; options: string[] };
export type Widget = Cadre & { cle: string; p: number; nom: string; titre: string; genre: Genre | "signature"; plusieurs: boolean; requis: boolean; fige: boolean; max: number; bouton: string; options: { v: string; t: string }[]; multi: boolean; secret: boolean };
export type Valeurs = Record<string, string>;
/** Un signe que la police embarquée ne sait pas écrire. */
export class Signe extends Error {}

/** Les champs déjà présents, à leur place sur la page telle qu'on la voit, avec leurs réponses. */
export async function champs(d: PDFDocumentProxy): Promise<{ W: Widget[]; V: Valeurs; xfa: boolean }> {
  const W: Widget[] = [], V: Valeurs = {};
  for (let p = 0; p < d.numPages; p++) {
    const page = await d.getPage(p + 1), v = page.getViewport({ scale: 1 });
    for (const a of (await page.getAnnotations()) as Record<string, unknown>[]) {
      if (a.subtype !== "Widget" || a.hidden || !a.fieldName) continue; const ty = a.fieldType, genre: Widget["genre"] | null = ty === "Tx" ? "texte" : ty === "Ch" ? "liste" : ty === "Sig" ? "signature" : a.checkBox ? "case" : a.radioButton ? "choix" : null; if (!genre) continue;
      const r = a.rect as number[], [x0, y0] = v.convertToViewportPoint(r[0], r[1]) as number[], [x1, y1] = v.convertToViewportPoint(r[2], r[3]) as number[], nom = String(a.fieldName), val = a.fieldValue, brut = Array.isArray(val) ? String(val[0] ?? "") : val === null || val === undefined ? "" : String(val), bouton = String((genre === "case" ? a.exportValue : a.buttonValue) ?? "Oui");
      W.push({ cle: String(a.id), p, nom, titre: String(a.alternativeText || nom.split(".").pop()), genre, x: Math.min(x0, x1), y: Math.min(y0, y1), l: Math.abs(x1 - x0), h: Math.abs(y1 - y0), plusieurs: !!a.multiLine, requis: !!a.required, fige: !!a.readOnly, max: Number(a.maxLen ?? 0), bouton, options: ((a.options ?? []) as { exportValue: string; displayValue: string }[]).map((o) => ({ v: o.exportValue, t: o.displayValue })), multi: !!a.multiSelect, secret: !!a.password });
      if (genre === "case" || genre === "choix") { if (brut && brut !== "Off" && brut === bouton) V[nom] = brut; else V[nom] ??= ""; } else if (genre !== "signature") V[nom] = brut;
    } page.cleanup();
  }
  W.sort((a, b) => a.p - b.p || (Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y)); return { W, V, xfa: !!(d as unknown as { allXfaHtml?: unknown }).allXfaHtml || (!W.length && !!((await d.getMetadata().catch(() => null))?.info as { IsXFAPresent?: boolean } | undefined)?.IsXFAPresent) };
}
/** Affiche une page sans ses champs : l'écran pose les siens par-dessus. */
export async function fondPage(page: PDFPageProxy, largeur: number, c: HTMLCanvasElement) { const v0 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: largeur / v0.width }), t = document.createElement("canvas"); t.width = Math.round(v.width); t.height = Math.round(v.height); const g = t.getContext("2d", { alpha: false })!; g.fillStyle = "#fff"; g.fillRect(0, 0, t.width, t.height); await page.render({ canvasContext: g, viewport: v, canvas: t, annotationMode: 2 } as Parameters<PDFPageProxy["render"]>[0]).promise; c.width = t.width; c.height = t.height; c.getContext("2d")!.drawImage(t, 0, 0); return { l: v0.width, h: v0.height }; }

export async function remplir(f: Blob, W: Widget[], V: Valeurs, avant: Valeurs, figer: boolean): Promise<Blob> {
  const { PDFDocument, PDFName, PDFHexString, PDFTextField, PDFDropdown, PDFOptionList, PDFCheckBox, PDFRadioGroup, StandardFonts } = await import("pdf-lib"), d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }), form = d.getForm(), std = await d.embedFont(StandardFonts.Helvetica); let large: PDFFont | null = null; form.deleteXFA();
  // Helvetica suffit au français ; pour un signe qu'elle n'a pas, on embarque une police complète.
  const police = async (s: string) => { try { std.encodeText(s.replace(/[\n\r\t]/g, " ")); return std; } catch { if (!large) { d.registerFontkit((await import("@pdf-lib/fontkit")).default); large = await d.embedFont(await (await fetch(base("polices/arial-normal.ttf"))).arrayBuffer()); } const S = new Set(large.getCharacterSet()), x = [...s].find((c) => !/\s/.test(c) && !S.has(c.codePointAt(0)!)); if (x) throw new Signe(x); return large; } };
  for (const nom of new Set(W.map((w) => w.nom))) {
    if ((V[nom] ?? "") === (avant[nom] ?? "")) continue; const c = form.getFieldMaybe(nom), v = V[nom] ?? "", w = W.find((x) => x.nom === nom)!; if (!c || w.fige) continue;
    if (c instanceof PDFTextField) { const m = c.getMaxLength(); if (c.isRichFormatted()) c.disableRichFormatting(); c.setText((m ? v.slice(0, m) : v) || undefined); c.updateAppearances(await police(v)); }
    else if (c instanceof PDFDropdown || c instanceof PDFOptionList) { const o = w.options.find((x) => x.v === v); if (!v) c.clear(); else if (o) c.select(o.t); else if (c instanceof PDFDropdown) { c.enableEditing(); c.select(v); } c.updateAppearances(await police(o?.t ?? v)); if (o && o.v !== o.t) c.acroField.dict.set(PDFName.of("V"), PDFHexString.fromText(o.v)); }
    else if (c instanceof PDFCheckBox || c instanceof PDFRadioGroup) { const n = PDFName.of(v || "Off"); if (v) c.acroField.dict.set(PDFName.of("V"), n); else c.acroField.dict.delete(PDFName.of("V")); for (const z of c.acroField.getWidgets()) { const on = z.getOnValue(); z.setAppearanceState(on && on === n ? on : PDFName.of("Off")); } }
    form.markFieldAsClean(c.ref);
  }
  if (figer) form.flatten({ updateFieldAppearances: false }); return new Blob([(await d.save({ updateFieldAppearances: false })) as BlobPart], { type: "application/pdf" });
}

type Trait = { p: number; a: number; b: number }; // position, début, fin
/** Les traits d'une page, lus sur son image : marche aussi pour un scan. */
function traits(c: HTMLCanvasElement, k: number) {
  const { width: W, height: H } = c, o = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data, N = new Uint8Array(W * H); for (let i = 0; i < N.length; i++) N[i] = o[i * 4] * 0.3 + o[i * 4 + 1] * 0.59 + o[i * 4 + 2] * 0.11 < 185 ? 1 : 0;
  const cherche = (n: number, m: number, lit: (p: number, q: number) => number, mini: number) => { const R: { p: number; e: number; a: number; b: number }[] = []; for (let p = 0; p < n; p++) { let a = -1, trou = 0, plein = 0; for (let q = 0; q <= m; q++) { if (q < m && lit(p, q)) { if (a < 0) { a = q; plein = 0; } plein++; trou = 0; } else if (a >= 0 && (++trou > 2 * k || q === m)) { const b = q - trou + 1; if (b - a >= mini * k && plein > (b - a) * 0.82) { const d = R.find((r) => p - r.e <= 1.5 * k && Math.min(b, r.b) - Math.max(a, r.a) > 0.8 * Math.min(b - a, r.b - r.a)); if (d) { d.e = p; d.a = Math.min(d.a, a); d.b = Math.max(d.b, b); } else R.push({ p, e: p, a, b }); } a = -1; trou = 0; } } } return R.filter((r) => r.e - r.p < 3.2 * k).map((r): Trait => ({ p: (r.p + r.e + 1) / 2 / k, a: r.a / k, b: r.b / k })); };
  return { h: cherche(H, W, (y, x) => N[y * W + x], 6.5), v: cherche(W, H, (x, y) => N[y * W + x], 6.5), encre: (z: Cadre) => { let n = 0, t = 0; for (let y = Math.max(0, Math.round(z.y * k)); y < Math.min(H, (z.y + z.h) * k); y++) for (let x = Math.max(0, Math.round(z.x * k)); x < Math.min(W, (z.x + z.l) * k); x++) { n += N[y * W + x]; t++; } return t ? n / t : 1; } };
}
const cadre = (m: Mot[]): Cadre => { const x = Math.min(...m.map((w) => w.x)), y = Math.min(...m.map((w) => w.y - w.c * 0.85)); return { x, y, l: Math.max(...m.map((w) => w.r)) - x, h: Math.max(...m.map((w) => w.y + w.c * 0.22)) - y }; }, touche = (a: Cadre, b: Cadre, m = 0) => a.x < b.x + b.l - m && a.x + a.l > b.x + m && a.y < b.y + b.h - m && a.y + a.h > b.y + m, texte = (m: Mot[]) => m.map((w) => w.t).join(" ").replace(/\s+/g, " ").trim();
/** Un nom simple et lisible pour un champ, d'après le texte voisin. */
const nommer = (s: string) => s.replace(/[_.…·]{2,}/g, " ").replace(/[:*?☐□❑❏()[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
let suite = 1; export const neuf = () => suite++;

/** Repère les endroits à remplir : cases vides, lignes et pointillés, cellules vides d'un tableau, « Nom : » suivi d'un blanc. */
export async function detecter(d: PDFDocumentProxy, avance?: (n: number, sur: number) => void): Promise<Champ[]> {
  const { OPS } = await moteur(), R: Champ[] = [], k = 2, regle = document.createElement("canvas").getContext("2d")!;
  for (let p = 0; p < d.numPages && p < 60; p++) {
    avance?.(p + 1, d.numPages); const page = await d.getPage(p + 1), v = page.getViewport({ scale: 1 }), { M } = await lire(page, OPS as unknown as Record<string, number>), { toile } = await dessiner(page, { echelle: k }), { h: Hz, v: Vt, encre } = traits(toile, k), ici: Champ[] = [], L = lignes(M).flatMap((l) => l.cases.map((c) => ({ m: c, z: cadre(c), t: texte(c) })));
    const ajoute = (z: Cadre, genre: Genre, nom: string, plusieurs = false) => { if (z.l < 5 || z.h < 5 || ici.some((q) => touche(q, z, 2))) return; ici.push({ ...z, id: neuf(), p, genre, nom: nommer(nom), plusieurs, requis: false, valeur: "Oui", options: [] }); }, avantLe = (z: Cadre) => { const G = L.filter((q) => q.z.x + q.z.l <= z.x + 6 && Math.abs(q.z.y + q.z.h / 2 - z.y - z.h / 2) < Math.max(8, z.h * 0.6)).sort((a, b) => b.z.x - a.z.x)[0]; if (G && z.x - G.z.x - G.z.l < 190) return G.t; const S = L.filter((q) => q.z.y + q.z.h <= z.y + 4 && z.y - q.z.y - q.z.h < 26 && q.z.x < z.x + z.l && q.z.x + q.z.l > z.x).sort((a, b) => b.z.y - a.z.y)[0]; return S?.t ?? ""; }, apres = (z: Cadre) => L.filter((q) => q.z.x >= z.x + z.l - 3 && q.z.x - z.x - z.l < 40 && Math.abs(q.z.y + q.z.h / 2 - z.y - z.h / 2) < 9).sort((a, b) => a.z.x - b.z.x)[0]?.t ?? "";
    // Les cadres : un coin en haut à gauche, puis le trait de droite et le trait du bas les plus proches
    const C: Cadre[] = []; for (const h of Hz) for (const g of Vt) { if (g.p < h.a - 2.5 || g.p > h.b + 2.5 || g.a > h.p + 3 || g.b < h.p + 5) continue; const dr = Vt.filter((q) => q.p > g.p + 5 && q.p <= h.b + 2.5 && q.a <= h.p + 3 && q.b >= h.p + 5).sort((a, b) => a.p - b.p)[0]; if (!dr) continue; const ba = Hz.filter((q) => q.p > h.p + 5 && q.a <= g.p + 2.5 && q.b >= dr.p - 2.5 && q.p <= Math.min(g.b, dr.b) + 3).sort((a, b) => a.p - b.p)[0]; if (ba) C.push({ x: g.p, y: h.p, l: dr.p - g.p, h: ba.p - h.p }); }
    const petit = (z: Cadre) => z.l < 21 && z.h < 21 && Math.abs(z.l - z.h) < 4, dans = (z: Cadre, m = 1.6): Cadre => ({ x: z.x + m, y: z.y + m, l: z.l - 2 * m, h: z.h - 2 * m });
    for (const z of C) if (petit(z) && encre(dans(z, Math.min(2.2, z.l * 0.2))) < 0.02) ajoute(z, "case", apres(z) || avantLe(z));
    const grille = C.filter((z) => !petit(z) && z.l > 18 && z.h > 9.5 && z.l < v.width * 0.97), enTete = (z: Cadre) => { const M1 = grille.filter((q) => q !== z && Math.abs(q.x - z.x) < 3 && Math.abs(q.l - z.l) < 3 && q.y < z.y && encre(dans(q)) >= 0.004).sort((a, b) => a.y - b.y)[0], G1 = grille.filter((q) => q !== z && Math.abs(q.y - z.y) < 3 && q.x < z.x && encre(dans(q)) >= 0.004).sort((a, b) => a.x - b.x)[0], t = (q?: Cadre) => (q ? L.filter((u) => touche(u.z, q, 1.5)).map((u) => u.t).join(" ") : ""); return [t(G1), t(M1)].filter(Boolean).join(", "); };
    for (const z of grille) { const i = dans(z), e = encre(i); if (e < 0.004 && z.h < 260) { if (!C.some((q) => q !== z && q.x >= z.x - 1 && q.y >= z.y - 1 && q.x + q.l <= z.x + z.l + 1 && q.y + q.h <= z.y + z.h + 1)) ajoute(i, "texte", enTete(z) || avantLe(z), z.h > 34); } else { const T = L.filter((q) => touche(q.z, z, 1.5)); if (T.length === 1 && /[:?]\s*$/.test(T[0].t)) { const r = T[0].z, dr: Cadre = { x: r.x + r.l + 4, y: i.y, l: z.x + z.l - r.x - r.l - 6, h: i.h }, ba: Cadre = { x: i.x, y: r.y + r.h + 1, l: i.l, h: z.y + z.h - r.y - r.h - 3 }; if (ba.h > 14 && ba.h > dr.h * 0.45) ajoute(ba, "texte", T[0].t, ba.h > 34); else if (dr.l > 30) ajoute(dr, "texte", T[0].t); } } }
    // Les lignes seules, puis les suites de points ou de tirets bas écrites dans le texte
    const seules = Hz.filter((h) => h.b - h.a > 34 && !C.some((z) => (Math.abs(z.y - h.p) < 3 || Math.abs(z.y + z.h - h.p) < 3) && z.x < h.b && z.x + z.l > h.a)); for (const h of seules) { const S = L.filter((q) => q.z.y < h.p - 2 && q.z.y + q.z.h > h.p - 13 && q.z.x < h.b && q.z.x + q.z.l > h.a); let a = h.a; for (const q of S) if (/[:?]\s*$/.test(q.t) || q.z.x - h.a < 6) a = Math.max(a, q.z.x + q.z.l + 3); const z = { x: a, y: h.p - 14.5, l: h.b - a, h: 14 }; if (z.l > 26 && z.y > 2 && encre({ ...z, h: 11.5 }) < 0.012 && !(h.b - h.a > v.width * 0.72 && !avantLe(z))) ajoute(z, "texte", avantLe(z)); }
    for (const q of L) for (const m of q.m) for (const s of m.t.matchAll(/[_.…·-]{5,}|…{2,}|[☐□❑❏]/g)) { regle.font = `${m.g ? "700 " : ""}100px Arial, sans-serif`; const e = (m.r - m.x) / (regle.measureText(m.t).width || 1), x = m.x + regle.measureText(m.t.slice(0, s.index)).width * e, l = regle.measureText(s[0]).width * e; if (/[☐□❑❏]/.test(s[0])) ajoute({ x, y: m.y - m.c * 0.82, l: m.c * 0.9, h: m.c * 0.9 }, "case", m.t.slice(s.index + 1) || apres({ x, y: m.y - m.c, l: m.c, h: m.c })); else if (l > 24) { const avt = q.t.slice(0, Math.max(0, q.t.indexOf(s[0]))).split(/[_.…·]{5,}/).pop() ?? ""; ajoute({ x, y: m.y - Math.max(12, m.c * 1.15), l, h: Math.max(13, m.c * 1.3) }, "texte", nommer(avt) || avantLe({ x, y: m.y - m.c, l, h: m.c })); } }
    for (const q of L) if (/[^\d\s]\s*:\s*$/.test(q.t) && q.t.length < 48 && !grille.some((z) => touche(q.z, z, 1.5))) { const fin = q.z.x + q.z.l + 4, voisin = L.filter((u) => u !== q && u.z.x > q.z.x + q.z.l && Math.abs(u.z.y - q.z.y) < q.z.h).sort((a, b) => a.z.x - b.z.x)[0], z = { x: fin, y: q.z.y - 1.5, l: Math.min(230, (voisin?.z.x ?? v.width - 40) - fin - 8), h: q.z.h + 3 }; if (z.l > 50 && encre(z) < 0.002) ajoute(z, "texte", q.t); }
    const noms = new Map<string, number>(); ici.sort((a, b) => (Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y)); for (const c of ici) { const b = c.nom || (c.genre === "case" ? "Case" : "Champ"); noms.set(b, (noms.get(b) ?? 0) + 1); c.nom = b; } R.push(...ici); toile.width = 0; page.cleanup();
  }
  return uniques(R);
}
/** Deux champs du même nom auraient la même réponse : on les distingue, sauf les boutons d'un même choix. */
export function uniques(C: Champ[]): Champ[] { const vus = new Set<string>(); return C.map((c) => { if (c.genre === "choix") return c; let n = c.nom.trim() || "Champ", i = 2; const b = n; while (vus.has(n)) n = `${b} ${i++}`; vus.add(n); return { ...c, nom: n }; }); }

export async function creer(f: Blob, vue: PDFDocumentProxy, C0: Champ[]): Promise<Blob> {
  const { PDFDocument, rgb, degrees, PDFName, PDFHexString } = await import("pdf-lib"), d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }), form = d.getForm(), P = d.getPages(), noms = new Set(form.getFields().map((c) => c.getName())), bleu = rgb(0.19, 0.31, 0.62), fond = rgb(0.95, 0.97, 1), C = uniques(C0);
  // Un point sépare les niveaux dans un nom de champ : on l'évite. Un nom déjà pris reçoit un numéro.
  const libre = (n: string) => { const b = n.replace(/\./g, " ").trim() || "Champ"; let x = b, i = 2; while (noms.has(x)) x = `${b} ${i++}`; noms.add(x); return x; }, groupes = new Map<string, ReturnType<typeof form.createRadioGroup>>();
  for (const c of C) {
    const page = P[c.p] as PDFPage, v = (await vue.getPage(c.p + 1)).getViewport({ scale: 1 }), tour = ((page.getRotation().angle % 360) + 360) % 360, [x0, y0] = v.convertToPdfPoint(c.x, c.y) as number[], [x1, y1] = v.convertToPdfPoint(c.x + c.l, c.y + c.h) as number[], ou = { x: 0, y: 0, width: c.l, height: c.h, rotate: degrees(tour), borderWidth: 0.6, borderColor: bleu, backgroundColor: fond }, rect = { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
    if (c.genre === "choix") { let g = groupes.get(c.nom); if (!g) { g = form.createRadioGroup(libre(c.nom)); groupes.set(c.nom, g); if (c.requis) g.enableRequired(); } g.addOptionToPage(c.valeur || `Choix ${g.getOptions().length + 1}`, page, ou); g.acroField.getWidgets().at(-1)!.setRectangle(rect); continue; }
    const n = libre(c.nom), q = c.genre === "case" ? form.createCheckBox(n) : c.genre === "liste" ? form.createDropdown(n) : form.createTextField(n); if (c.requis) q.enableRequired(); q.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(c.nom)); if ("setOptions" in q) q.setOptions(c.options.filter(Boolean)); if ("enableMultiline" in q && c.plusieurs) q.enableMultiline(); q.addToPage(page, ou); if ("setFontSize" in q) q.setFontSize(c.plusieurs || c.h > 22 ? 11 : Math.max(6, Math.min(11, c.h * 0.66))); q.acroField.getWidgets().at(-1)!.setRectangle(rect);
  }
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
