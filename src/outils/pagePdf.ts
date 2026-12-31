/* Transforme une page affichée par le navigateur en vrai PDF : le texte reste du texte, que l'on peut sélectionner et que les logiciels savent lire.
   Le navigateur met en page, puis chaque ligne, chaque fond et chaque image est recopié au même endroit dans le PDF, avec les mêmes polices. */
import type { PDFDocument, PDFFont, PDFImage, PDFPage } from "pdf-lib";

type Coupe = "normal" | "gras" | "normal-italique" | "gras-italique";
/** Polices embarquées, aux mêmes mesures que celles de Word. Le nombre est la part du haut de la lettre dans la ligne. */
const polices: Record<string, { mots: RegExp; haut: number }> = {
  arial: { mots: /arial|helvetica|liberation sans|verdana|tahoma|trebuchet|roboto|inter|segoe|open sans|sans-serif|system-ui/i, haut: 1854 / 2288 },
  times: { mots: /times|georgia|garamond|liberation serif|palatino|book antiqua|baskerville|^serif/i, haut: 1825 / 2268 },
  cambria: { mots: /cambria|caladea/i, haut: 900 / 1150 },
  courier: { mots: /courier|consolas|mono/i, haut: 1705 / 2320 },
  calibri: { mots: /calibri|carlito|aptos|./i, haut: 1950 / 2500 },
};
export const base = (chemin: string) => new URL(`/moteurs/${chemin}`, location.origin).href;
const octets = new Map<string, Promise<ArrayBuffer>>(), posees = new Set<string>();
const lire = (f: string, k: Coupe) => { const c = `${f}-${k}`; if (!octets.has(c)) octets.set(c, fetch(base(`polices/${c}.ttf`)).then((r) => { if (!r.ok) throw new Error("police"); return r.arrayBuffer(); }).catch((e) => { octets.delete(c); throw e; })); return octets.get(c)!; };
const famille = (css: string) => { const n = css.split(",")[0].replace(/["']/g, "").trim(); if (n.startsWith("gare-")) return n.slice(5); return Object.keys(polices).find((k) => polices[k].mots.test(n)) ?? "calibri"; };
const coupe = (s: CSSStyleDeclaration): Coupe => `${+s.fontWeight >= 600 ? "gras" : "normal"}${s.fontStyle === "normal" ? "" : "-italique"}` as Coupe;

const poser = async (f: string, k: Coupe) => { const c = `${f}-${k}`; if (posees.has(c)) return; const p = new FontFace(`gare-${f}`, await lire(f, k), { weight: k.startsWith("gras") ? "700" : "400", style: k.endsWith("italique") ? "italic" : "normal" }); await p.load(); document.fonts.add(p); posees.add(c); };
/** Rend disponible à l'écran la police d'un aperçu, en normal et en gras. */
export const charger = async (e: HTMLElement) => { const f = famille(getComputedStyle(e).fontFamily); await Promise.all([poser(f, "normal"), poser(f, "gras")]); };
/** Charge les polices nécessaires et les impose à la page : l'écran et le PDF ont alors exactement les mêmes largeurs. */
export async function preparer(racine: HTMLElement) {
  const E = [racine, ...racine.querySelectorAll<HTMLElement>("*")], besoin = new Map<string, [string, Coupe]>(), noms: [HTMLElement, string][] = [];
  for (const e of E) { if (!(e instanceof HTMLElement) || e.tagName === "STYLE") continue; const s = getComputedStyle(e), f = famille(s.fontFamily); noms.push([e, f]); if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) { const k = coupe(s); besoin.set(f + k, [f, k]); } }
  await Promise.all([...besoin.values()].map(([f, k]) => poser(f, k)));
  for (const [e, f] of noms) e.style.setProperty("font-family", `gare-${f}`, "important");
  racine.style.setProperty("font-kerning", "none"); racine.style.setProperty("font-variant-ligatures", "none"); racine.style.setProperty("letter-spacing", racine.style.letterSpacing || "normal"); racine.style.setProperty("text-rendering", "optimizeSpeed");
  await document.fonts.ready;
}

type Trait = { y: number; b: number; dessin: (p: PDFPage, x0: number, y0: number, H: number) => void | Promise<void> };
export type Feuille = { el: HTMLElement; l: number; h: number; haut: number; bas: number; entete?: HTMLElement | null; pied?: HTMLElement | null; /** l'en-tête et le pied ne vont que sur la première page */ uneFois?: boolean; /** tout tient sur une seule page, même si un texte dépasse : une diapositive */ fixe?: boolean };
const PT = 0.75; // un pixel CSS vaut 0,75 point
const couleur = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; const [r, v, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x))); return a > 0.01 ? { r: r / 255, v: v / 255, b: b / 255, a } : null; };
const symboles: Record<string, string> = { "\uf0b7": "•", "\uf0a7": "▪", "\uf0d8": "▸", "\uf0fc": "✓", "\uf0e0": "→", "\uf0a8": "◦", "\uf06f": "o", "➢": "▸", "❖": "◆", "✔": "✓", "\u2011": "-", "\u00ad": "", "\u200b": "", "\ufeff": "" };
const net = (s: string) => s.replace(/[\uf000-\uf0ff➢❖✔\u2011\u00ad\u200b\ufeff]/g, (c) => symboles[c] ?? "•").replace(/[\u202f\u2007\u2009\u00a0]/g, "\u00a0");

export async function enPdf(F: Feuille[], infos: { titre?: string; auteur?: string } = {}): Promise<{ blob: Blob; pages: number }> {
  const { PDFDocument, rgb, PDFName, PDFString } = await import("pdf-lib"), fk = (await import("@pdf-lib/fontkit")).default, d: PDFDocument = await PDFDocument.create();
  d.registerFontkit(fk); if (infos.titre) d.setTitle(infos.titre, { showInWindowTitleBar: true }); if (infos.auteur) d.setAuthor(infos.auteur); d.setProducer("Boîte à outils"); d.setCreator("Boîte à outils");
  const F1 = new Map<string, Promise<PDFFont>>(), police = (f: string, k: Coupe) => { const c = f + k; if (!F1.has(c)) F1.set(c, lire(f, k).then((o) => d.embedFont(o, { subset: true }))); return F1.get(c)!; }, sait = new Map<PDFFont, Set<number>>();
  const connu = (p: PDFFont, s: string) => { if (!sait.has(p)) sait.set(p, new Set(p.getCharacterSet())); const S = sait.get(p)!; return [...s].map((c) => (S.has(c.codePointAt(0)!) ? c : c.normalize("NFD").replace(/[\u0300-\u036f]/g, "") !== c && S.has(c.normalize("NFD").codePointAt(0)!) ? c.normalize("NFD")[0] : "")).join(""); };
  const images = new Map<string, Promise<PDFImage | null>>();
  const image = (i: HTMLImageElement | HTMLCanvasElement, cle: string) => { if (!images.has(cle)) images.set(cle, (async () => { const W = i instanceof HTMLImageElement ? i.naturalWidth : i.width, H = i instanceof HTMLImageElement ? i.naturalHeight : i.height; if (!W || !H) return null; const k = Math.min(1, 2000 / Math.max(W, H)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext("2d")!; g.drawImage(i, 0, 0, c.width, c.height); let plein = true; try { const o = g.getImageData(0, 0, c.width, c.height).data; for (let q = 3; q < o.length; q += 4 * 7) if (o[q] < 250) { plein = false; break; } } catch { return null; } const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, plein && W * H > 40000 ? "image/jpeg" : "image/png", 0.88)); if (!b) return null; const o = await b.arrayBuffer(); return b.type === "image/jpeg" ? d.embedJpg(o) : d.embedPng(o); })()); return images.get(cle)!; };

  /** Relève tout ce qui se voit dans un élément : fonds, bordures, images, puis lignes de texte. */
  const relever = async (racine: HTMLElement): Promise<{ T: Trait[]; blocs: [number, number][]; x0: number; y0: number }> => {
    const R = racine.getBoundingClientRect(), x0 = R.left, y0 = R.top, T: Trait[] = [], blocs: [number, number][] = [], attente: Promise<void>[] = [];
    const visite = (e: Element) => {
      if (e.tagName === "STYLE" || e.tagName === "SCRIPT" || e.hasAttribute("data-hors-pdf")) return;
      const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden") return;
      const r = e.getBoundingClientRect(), fond = e === racine ? null : couleur(s.backgroundColor), ray = Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
      if (fond && r.width > 0.5 && r.height > 0.2) T.push({ y: r.top - y0, b: r.bottom - y0, dessin: (p, X, Y, H) => { const x = (r.left - x0) * PT + X, W = r.width * PT, h = r.height * PT, y = H - (r.top - y0) * PT - Y - h, o = { color: rgb(fond.r, fond.v, fond.b), opacity: fond.a, borderWidth: 0 }; if (ray > 0.5) { const q = ray * PT; p.drawSvgPath(`M${q} 0H${W - q}A${q} ${q} 0 0 1 ${W} ${q}V${h - q}A${q} ${q} 0 0 1 ${W - q} ${h}H${q}A${q} ${q} 0 0 1 0 ${h - q}V${q}A${q} ${q} 0 0 1 ${q} 0Z`, { x, y: y + h, ...o }); } else p.drawRectangle({ x, y, width: W, height: h, ...o }); } });
      for (const [cote, larg, st, col] of [["top", s.borderTopWidth, s.borderTopStyle, s.borderTopColor], ["bottom", s.borderBottomWidth, s.borderBottomStyle, s.borderBottomColor], ["left", s.borderLeftWidth, s.borderLeftStyle, s.borderLeftColor], ["right", s.borderRightWidth, s.borderRightStyle, s.borderRightColor]] as const) {
        const w = parseFloat(larg), c = couleur(col); if (!w || st === "none" || st === "hidden" || !c || r.width + r.height < 1) continue;
        const [xa, ya, xb, yb] = cote === "top" ? [r.left, r.top + w / 2, r.right, r.top + w / 2] : cote === "bottom" ? [r.left, r.bottom - w / 2, r.right, r.bottom - w / 2] : cote === "left" ? [r.left + w / 2, r.top, r.left + w / 2, r.bottom] : [r.right - w / 2, r.top, r.right - w / 2, r.bottom];
        T.push({ y: Math.min(ya, yb) - y0, b: Math.max(ya, yb) - y0, dessin: (p, X, Y, H) => p.drawLine({ start: { x: (xa - x0) * PT + X, y: H - (ya - y0) * PT - Y }, end: { x: (xb - x0) * PT + X, y: H - (yb - y0) * PT - Y }, thickness: Math.max(0.35, w * PT), color: rgb(c.r, c.v, c.b), opacity: c.a, dashArray: st === "dashed" ? [3, 2] : st === "dotted" ? [w * PT, w * PT] : undefined }) });
      }
      if (e instanceof HTMLImageElement || e instanceof HTMLCanvasElement) { if (r.width > 1 && r.height > 1) { blocs.push([r.top - y0, r.bottom - y0]); T.push({ y: r.top - y0, b: r.bottom - y0, dessin: async (p, X, Y, H) => { const i = await image(e, e instanceof HTMLImageElement ? e.src : `c${images.size}`); if (i) p.drawImage(i, { x: (r.left - x0) * PT + X, y: H - (r.bottom - y0) * PT - Y, width: r.width * PT, height: r.height * PT }); } }); } return; }
      if (e.tagName === "TR" && r.height < 400) blocs.push([r.top - y0, r.bottom - y0]);
      const lien = e instanceof HTMLAnchorElement && /^(https?|mailto|tel):/.test(e.href) ? e.href : "";
      if (lien) for (const q of e.getClientRects()) T.push({ y: q.top - y0, b: q.bottom - y0, dessin: (p, X, Y, H) => { const a = d.context.register(d.context.obj({ Type: "Annot", Subtype: "Link", Rect: [(q.left - x0) * PT + X, H - (q.bottom - y0) * PT - Y, (q.right - x0) * PT + X, H - (q.top - y0) * PT - Y], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(lien) } })); p.node.addAnnot(a); } });
      for (const n of e.childNodes) { if (n.nodeType === 1) visite(n as Element); else if (n.nodeType === 3 && n.textContent?.trim()) texte(n as Text, s); }
    };
    const texte = (n: Text, s: CSSStyleDeclaration) => {
      const S = n.data, g = document.createRange(), c = couleur(s.color); if (!c) return;
      const M: { t: string; x: number; r: number; y: number; h: number }[] = [], ajoute = (a: number, z: number) => { g.setStart(n, a); g.setEnd(n, z); const L = [...g.getClientRects()].filter((q) => q.width > 0.01); if (!L.length) return; if (L.length > 1 && L.some((q) => Math.abs(q.top - L[0].top) > 2) && z - a > 1) { const m = (a + z) >> 1; ajoute(a, m); ajoute(m, z); return; } const q = L[0]; M.push({ t: S.slice(a, z), x: q.left, r: L[L.length - 1].right, y: q.top, h: q.height }); };
      for (const m of S.matchAll(/[^\s\u00a0]+|\u00a0+/g)) ajoute(m.index!, m.index! + m[0].length);
      const taille = parseFloat(s.fontSize), f = famille(s.fontFamily), k = coupe(s), maj = s.textTransform, esp = parseFloat(s.letterSpacing) || 0, l1: typeof M[] = [];
      for (const m of M) { const v = l1[l1.length - 1], av = v?.[v.length - 1]; if (av && Math.abs(av.y - m.y) < 1.5 && m.x >= av.r - 1) v.push(m); else l1.push([m]); }
      const souligne = /underline/.test(s.textDecorationLine), barre = /line-through/.test(s.textDecorationLine), P = police(f, k); attente.push(P.then(() => {}));
      for (const L of l1) { const y = L[0].y - y0, h = L[0].h; blocs.push([y, y + h]);
        T.push({ y, b: y + h, dessin: async (p, X, Y, H) => {
          const po = await P, tr = (u: string) => connu(po, net(maj === "uppercase" ? u.toLocaleUpperCase() : maj === "lowercase" ? u.toLocaleLowerCase() : maj === "capitalize" ? u.replace(/^\p{L}/u, (q) => q.toLocaleUpperCase()) : u)), T1 = taille * PT, by = H - (y + h * polices[f].haut) * PT - Y, col = rgb(c.r, c.v, c.b);
          const ecrit = (u: string, x: number) => { const v = tr(u); if (!v) return; if (!esp) { p.drawText(v, { x: (x - x0) * PT + X, y: by, size: T1, font: po, color: col, opacity: c.a }); return; } let q = (x - x0) * PT + X; for (const z of v) { p.drawText(z, { x: q, y: by, size: T1, font: po, color: col, opacity: c.a }); q += po.widthOfTextAtSize(z, T1) + esp * PT; } };
          const tout = L.map((m) => m.t).join(" ").replace(/ ?\u00a0+ ?/g, (z) => z.replace(/ /g, "")), vrai = L[L.length - 1].r - L[0].x, prevu = esp ? 0 : po.widthOfTextAtSize(tr(tout), T1) / PT;
          if (!esp && Math.abs(vrai - prevu) < 0.6 + 0.002 * vrai) ecrit(tout, L[0].x); else L.forEach((m, i) => ecrit(m.t + (i < L.length - 1 && !esp ? " " : ""), m.x));
          for (const [oui, q] of [[souligne, -0.11], [barre, 0.28]] as const) if (oui) p.drawLine({ start: { x: (L[0].x - x0) * PT + X, y: by + q * T1 }, end: { x: (L[L.length - 1].r - x0) * PT + X, y: by + q * T1 }, thickness: Math.max(0.5, T1 * 0.055), color: col });
        } }); }
    };
    visite(racine); await Promise.all(attente); return { T, blocs, x0, y0 };
  };

  for (const f of F) {
    const A = await relever(f.el), bande = f.h - f.haut - f.bas, R = f.el.getBoundingClientRect();
    const E = f.entete ? await relever(f.entete) : null, B = f.pied ? await relever(f.pied) : null;
    // Découpe : une nouvelle page commence toujours au début d'une ligne, d'une image ou d'une rangée de tableau.
    const J = A.blocs.filter(([a, z]) => z - a < bande).sort((a, b) => a[0] - b[0] || a[1] - b[1]), debuts = [0]; let fin = 0;
    if (!f.fixe) for (const [a, z] of J) { const o = debuts[debuts.length - 1]; if (z - o > bande + 0.5 && a > o + 1) { const sur = J.filter(([p, q]) => p < a && q > a + 1 && p > o).reduce((m, [p]) => Math.min(m, p), a); debuts.push(sur); } fin = Math.max(fin, z); }
    for (let i = 0; i < debuts.length; i++) {
      const o = debuts[i], suite = debuts[i + 1] ?? Infinity, p = d.addPage([f.l * PT, f.h * PT]), H = f.h * PT, gx = 0, dy = (f.haut - o) * PT;
      for (const t of A.T) if ((t.b - t.y < 60 ? (i === 0 || (t.y + t.b) / 2 > o) && (t.y + t.b) / 2 < suite : t.b > o + 0.5 && t.y < suite - 0.5) && (f.fixe || t.y < Math.max(fin + 60, R.height))) await t.dessin(p, gx + (f.el.dataset.gauche ? +f.el.dataset.gauche * PT : 0), dy, H);
      if (E && (!i || !f.uneFois)) for (const t of E.T) await t.dessin(p, (f.entete!.getBoundingClientRect().left - R.left + (f.el.dataset.gauche ? +f.el.dataset.gauche : 0)) * PT, (f.entete!.dataset.y ? +f.entete!.dataset.y : 0) * PT, H);
      if (B && (!i || !f.uneFois)) for (const t of B.T) await t.dessin(p, (f.pied!.getBoundingClientRect().left - R.left + (f.el.dataset.gauche ? +f.el.dataset.gauche : 0)) * PT, (f.h - (f.pied!.dataset.b ? +f.pied!.dataset.b : 0) - f.pied!.getBoundingClientRect().height) * PT, H);
    }
  }
  void PDFName; const o = await d.save();
  return { blob: new Blob([o as BlobPart], { type: "application/pdf" }), pages: d.getPageCount() };
}
