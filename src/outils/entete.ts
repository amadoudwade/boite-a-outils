/* Poser un en-tête et un pied de page sur un document existant, à partir d'informations saisies ou d'une image.
   Dans un PDF, le texte posé reste du texte. Dans un Word, ce sont de vrais en-têtes et pieds de page, que l'on peut encore modifier. */
import type { PDFFont, PDFImage, PDFPage } from "pdf-lib";
import { base } from "./pagePdf";
import { dessiner, ouvrirPdf } from "./pdfjs";

export type Image = { src: string; l: number; h: number };
export type Infos = { nom: string; metier: string; adresse: string; telephone: string; mail: string; site: string; ninea: string; rc: string; logo: Image | null; couleur: string };
export type Bande = { genre: "infos" | "image" | "aucun"; image: Image | null; bords: boolean; hauteur: number };
export type Reglage = { infos: Infos; haut: Bande; bas: Bande; centre: boolean; trait: boolean; numeros: boolean; pages: "toutes" | "premiere"; place: boolean };

export const MM = 72 / 25.4, GRIS = "#4b5563"; const MARGE = 42; export const hexa = (k: string) => [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16) / 255) as [number, number, number];
export const net = (s: string) => s.trim().replace(/\s+/g, " ");
export const octets = async (i: Image) => new Uint8Array(await (await fetch(i.src)).arrayBuffer()), jpeg = (i: Image) => i.src.startsWith("data:image/jpeg");
export const vide = (i: Infos) => ![i.nom, i.metier, i.adresse, i.telephone, i.mail, i.site, i.ninea, i.rc].some((x) => x.trim()) && !i.logo;
/** Une bande compte seulement si elle a quelque chose à montrer. */
export const actif = (b: Bande, i: Infos) => (b.genre === "image" ? !!b.image : b.genre === "infos" && !vide(i));

/** Ce qui va en haut et ce qui va en bas : jamais deux fois la même information. */
export function repartir(R: Reglage) {
  const i = R.infos, contact = [i.adresse, i.telephone, i.mail, i.site].map(net).filter(Boolean), legal = [i.ninea.trim() && `NINEA : ${net(i.ninea)}`, i.rc.trim() && `RC : ${net(i.rc)}`].filter(Boolean) as string[];
  const enBas = R.bas.genre === "infos", enHaut = R.haut.genre === "infos";
  return { cote: enBas ? [] : [...contact, ...legal], pied: [[...(enHaut || !i.nom.trim() ? [] : [net(i.nom)]), ...contact], legal].filter((x) => x.length) };
}
export const ajuste = (i: Image, l: number, h: number) => { const k = Math.min(l / i.l, h / i.h); return { l: i.l * k, h: i.h * k }; };

type M6 = [number, number, number, number, number, number];
const mul = (a: M6, b: M6): M6 => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const inverse = (m: M6): M6 => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };

/** La place déjà vide en haut et en bas des pages, en points : la plus petite de toutes. */
async function blancs(f: Blob, pages: number[]) {
  const d = await ouvrirPdf(f); let haut = Infinity, bas = Infinity;
  for (const p of pages.slice(0, 40)) {
    const { toile, k } = await dessiner(await d.getPage(p + 1), { largeur: 240 }), { width: L, height: H } = toile, o = toile.getContext("2d")!.getImageData(0, 0, L, H).data, pleine = (y: number) => { for (let x = 0; x < L; x++) { const i = (y * L + x) * 4; if (o[i] < 240 || o[i + 1] < 240 || o[i + 2] < 240) return true; } return false; };
    let a = 0, b = H - 1; while (a < H && !pleine(a)) a++; if (a === H) continue; while (b > a && !pleine(b)) b--; haut = Math.min(haut, a / k); bas = Math.min(bas, (H - 1 - b) / k);
  }
  await d.loadingTask.destroy(); return { haut, bas };
}

export async function poserPdf(f: Blob, R: Reglage): Promise<Blob> {
  const { PDFDocument, PDFName, PDFArray, PDFRef, PDFDict, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix } = await import("pdf-lib"), fk = (await import("@pdf-lib/fontkit")).default, doc = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }); doc.registerFontkit(fk);
  const X = doc.context, police = async (n: string) => doc.embedFont(await (await fetch(base(`polices/calibri-${n}.ttf`))).arrayBuffer(), { subset: true }), besoin = [R.haut, R.bas].some((b) => b.genre === "infos"), [fin, gras] = besoin ? await Promise.all([police("normal"), police("gras")]) : [null, null];
  const poser = async (i: Image | null) => (i ? (jpeg(i) ? doc.embedJpg(await octets(i)) : doc.embedPng(await octets(i))) : null), haut = actif(R.haut, R.infos), bas = actif(R.bas, R.infos), logo = R.haut.genre === "infos" && haut ? await poser(R.infos.logo) : null, ih = R.haut.genre === "image" ? await poser(R.haut.image) : null, ib = R.bas.genre === "image" ? await poser(R.bas.image) : null;
  const propre = (s: string, p: PDFFont) => { const S = new Set(p.getCharacterSet()); return [...s].filter((c) => S.has(c.codePointAt(0)!)).join(""); }, large = (s: string, p: PDFFont, c: number) => p.widthOfTextAtSize(s, c);
  const { cote, pied } = repartir(R), i = R.infos, C = hexa(i.couleur), G = hexa(GRIS), numeros = R.pages === "toutes" ? doc.getPageIndices() : [0], total = doc.getPageCount();
  const couper = (L: string[], p: PDFFont, c: number, l: number) => { const r: string[] = []; for (const x of L) { const y = r.length ? `${r[r.length - 1]}   ·   ${x}` : x; if (r.length && large(y, p, c) <= l) r[r.length - 1] = y; else r.push(x); } return r; };
  /** Dessine la bande du haut dans une page de W par H et rend sa hauteur. Sans page, ne fait que mesurer. */
  const dessus = (p: PDFPage | null, W: number, H: number): number => {
    if (!haut) return 0; const l = W - 2 * MARGE;
    if (ih && R.haut.image) { const a = R.haut.bords ? { l: W, h: (W * R.haut.image.h) / R.haut.image.l } : ajuste(R.haut.image, l, R.haut.hauteur * MM), y = R.haut.bords ? 0 : 20; p?.drawImage(ih, { x: R.haut.bords ? 0 : R.centre ? (W - a.l) / 2 : MARGE, y: H - y - a.h, width: a.l, height: a.h }); return y + a.h + 10; }
    const F = fin!, B = gras!, y0 = 26, lg = i.logo && logo ? ajuste(i.logo, 130, 46) : null, nom = propre(net(i.nom), B), mt = propre(net(i.metier), F), T = cote.map((x) => propre(x, F)), txt = (s: string, x: number, y: number, c: number, q: PDFFont, k = G) => p?.drawText(s, { x, y: H - y, size: c, font: q, color: rgb(...k) }); let b: number;
    if (R.centre) {
      let y = y0; if (lg) { p?.drawImage(logo as PDFImage, { x: (W - lg.l) / 2, y: H - y - lg.h, width: lg.l, height: lg.h }); y += lg.h + 5; }
      if (nom) { const c = Math.min(16, (16 * l) / large(nom, B, 16)); txt(nom, (W - large(nom, B, c)) / 2, y + 13, c, B, C); y += 18; } if (mt) { txt(mt, (W - large(mt, F, 10)) / 2, y + 9, 10, F); y += 13; }
      for (const s of couper(T, F, 9, l)) { txt(s, (W - large(s, F, 9)) / 2, y + 9, 9, F); y += 12; } b = y;
    } else {
      const dr = Math.min(l * 0.46, Math.max(0, ...T.map((s) => large(s, F, 9)))), x = MARGE + (lg ? lg.l + 12 : 0), place = l - (lg ? lg.l + 12 : 0) - (dr ? dr + 18 : 0), ht = (nom ? 18 : 0) + (mt ? 13 : 0), hd = T.length * 11.8, h = Math.max(lg?.h ?? 0, ht, hd);
      if (lg) p?.drawImage(logo as PDFImage, { x: MARGE, y: H - y0 - (h + lg.h) / 2, width: lg.l, height: lg.h }); let y = y0 + (h - ht) / 2;
      if (nom) { const c = Math.min(16, (16 * place) / large(nom, B, 16)); txt(nom, x, y + 13.5, c, B, C); y += 18; } if (mt) { const c = Math.min(10, (10 * place) / large(mt, F, 10)); txt(mt, x, y + 9, c, F); }
      T.forEach((s, k) => { const c = Math.min(9, (9 * dr) / Math.max(1, large(s, F, 9))); txt(s, W - MARGE - large(s, F, c), y0 + (h - hd) / 2 + 9 + k * 11.8, c, F); }); b = y0 + h;
    }
    if (R.trait) { p?.drawLine({ start: { x: MARGE, y: H - b - 8 }, end: { x: W - MARGE, y: H - b - 8 }, thickness: 1, color: rgb(...C) }); b += 9; } return b + 8;
  };
  const dessous = (p: PDFPage | null, W: number, n: number): number => {
    if (!bas) return 0; const l = W - 2 * MARGE;
    if (ib && R.bas.image) { const a = R.bas.bords ? { l: W, h: (W * R.bas.image.h) / R.bas.image.l } : ajuste(R.bas.image, l, R.bas.hauteur * MM), y = R.bas.bords ? 0 : 18; p?.drawImage(ib, { x: R.bas.bords ? 0 : R.centre ? (W - a.l) / 2 : MARGE, y, width: a.l, height: a.h }); return y + a.h + 10; }
    const F = fin!, c = 8.6, libre = l - (R.numeros ? 84 : 0), L = pied.flatMap((x) => couper(x.map((s) => propre(s, F)), F, c, libre)), h = Math.max(1, L.length) * 11.5;
    L.forEach((s, k) => { const q = Math.min(c, (c * libre) / large(s, F, c)); p?.drawText(s, { x: (W - large(s, F, q)) / 2, y: 20 + h - (k + 1) * 11.5 + 2.5, size: q, font: F, color: rgb(...G) }); });
    if (R.numeros) { const s = `${n + 1} / ${total}`; p?.drawText(s, { x: W - MARGE - large(s, F, c), y: 22.5, size: c, font: F, color: rgb(...G) }); }
    if (R.trait) p?.drawLine({ start: { x: MARGE, y: 20 + h + 5 }, end: { x: W - MARGE, y: 20 + h + 5 }, thickness: 1, color: rgb(...C) }); return 20 + h + (R.trait ? 14 : 8);
  };
  const marges = R.place && (haut || bas) ? await blancs(f, numeros) : null;
  for (const n of numeros) {
    const page = doc.getPage(n), b = page.getCropBox(), rot = ((page.getRotation().angle % 360) + 360) % 360, W = rot % 180 ? b.height : b.width, H = rot % 180 ? b.width : b.height;
    // De la page telle qu'on la voit vers les coordonnées du fichier, page tournée ou non
    const M: M6 = rot === 90 ? [0, 1, -1, 0, b.x + b.width, b.y] : rot === 180 ? [-1, 0, 0, -1, b.x + b.width, b.y + b.height] : rot === 270 ? [0, -1, 1, 0, b.x, b.y + b.height] : [1, 0, 0, 1, b.x, b.y];
    const eh = dessus(null, W, H), eb = dessous(null, W, n); let S: M6 = [1, 0, 0, 1, 0, 0];
    if (marges && Number.isFinite(marges.haut)) {
      const mh = Math.min(marges.haut, H / 2), mb = Math.min(marges.bas, H / 2), k = Math.max(0.55, Math.min(1, (H - eh - eb) / (H - mh - mb))), plusBas = eb - k * mb, plusHaut = H - eh - k * (H - mh), centre = (H * (1 - k)) / 2; S = [k, 0, 0, k, (W * (1 - k)) / 2, Math.max(Math.min(plusBas, plusHaut), Math.min(Math.max(plusBas, plusHaut), centre))];
    }
    const T = mul(mul(M, S), inverse(M)), C0 = page.node.Contents(), bouge = S[0] !== 1 || S[5] !== 0;
    if (C0) { const deb = X.register(X.stream(`q\n${bouge ? `${T.map((x) => x.toFixed(5)).join(" ")} cm\n` : ""}`)), f1 = X.register(X.stream("\nQ\n")), brut = page.node.get(PDFName.of("Contents")), L = C0 instanceof PDFArray ? C0.asArray() : [brut!]; page.node.set(PDFName.of("Contents"), X.obj([deb, ...L.filter((z) => z instanceof PDFRef), f1])); }
    if (bouge) for (const r of page.node.Annots()?.asArray() ?? []) { // les liens et les champs suivent le contenu
      const a = X.lookup(r); if (!(a instanceof PDFDict)) continue;
      for (const cle of ["Rect", "QuadPoints"]) { const q = a.lookup(PDFName.of(cle)); if (!(q instanceof PDFArray)) continue; const v = q.asArray().map((z) => (X.lookup(z) as unknown as { asNumber(): number }).asNumber()), N: number[] = []; for (let j = 0; j + 1 < v.length; j += 2) N.push(T[0] * v[j] + T[2] * v[j + 1] + T[4], T[1] * v[j] + T[3] * v[j + 1] + T[5]); a.set(PDFName.of(cle), X.obj(cle === "Rect" ? [Math.min(N[0], N[2]), Math.min(N[1], N[3]), Math.max(N[0], N[2]), Math.max(N[1], N[3])] : N)); }
    }
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...M)); dessus(page, W, H); dessous(page, W, n); page.pushOperators(popGraphicsState());
  }
  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}

/** Écrit le numéro de chaque page, en bas à droite. Sert aux Word convertis en PDF, où les champs de page de Word ne sont plus recalculés. */
export async function numeroter(f: Blob): Promise<Blob> {
  const { PDFDocument, rgb } = await import("pdf-lib"), fk = (await import("@pdf-lib/fontkit")).default, d = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }); d.registerFontkit(fk);
  const p = await d.embedFont(await (await fetch(base("polices/calibri-normal.ttf"))).arrayBuffer(), { subset: true }), P = d.getPages(); P.forEach((q, k) => { const s = `${k + 1} / ${P.length}`; q.drawText(s, { x: q.getWidth() - MARGE - p.widthOfTextAtSize(s, 8.6), y: 18, size: 8.6, font: p, color: rgb(...hexa(GRIS)) }); });
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}

/** Une feuille A4 blanche, pour l'aperçu et pour le papier à en-tête vierge. */
export async function feuilleBlanche() { const { PDFDocument } = await import("pdf-lib"), d = await PDFDocument.create(); d.addPage([595.28, 841.89]); return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" }); }

const PLAT = { createFolders: false }, NW = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", NR = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", A = "http://schemas.openxmlformats.org/drawingml/2006", TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), tw = (pt: number) => Math.round(pt * 20);
/** Vrai si le document Word a déjà un en-tête ou un pied de page. */
export async function dejaBande(f: Blob) { const Z = await (await import("jszip")).default.loadAsync(f); return /<w:(header|footer)Reference/.test((await Z.file("word/document.xml")?.async("string")) ?? ""); }
export async function poserWord(f: Blob, R: Reglage): Promise<Blob> {
  const Z = await (await import("jszip")).default.loadAsync(f), lit = async (n: string) => (await Z.file(n)?.async("string")) ?? ""; let types = await lit("[Content_Types].xml"), rels = await lit("word/_rels/document.xml.rels"); const brut = await lit("word/document.xml"); if (!brut || !rels || !types) throw new Error("word");
  const D = new DOMParser().parseFromString(brut, "application/xml"); if (D.getElementsByTagName("parsererror").length) throw new Error("word"); const corps = D.getElementsByTagNameNS(NW, "body")[0], cree = (t: string, a: Record<string, string> = {}) => { const e = D.createElementNS(NW, `w:${t}`); for (const k in a) e.setAttributeNS(NW, `w:${k}`, a[k]); return e; };
  let sections = [...D.getElementsByTagNameNS(NW, "sectPr")].filter((s) => s.parentElement?.localName !== "sectPrChange"); if (!sections.length) { const s = cree("sectPr"); s.append(cree("pgSz", { w: "11906", h: "16838" }), cree("pgMar", { top: "1417", right: "1417", bottom: "1417", left: "1417", header: "708", footer: "708", gutter: "0" })); corps.append(s); sections = [s]; }
  const enfant = (s: Element, n: string) => [...s.children].find((e) => e.localName === n), va = (e: Element | undefined, k: string, d: number) => +(e?.getAttributeNS(NW, k) || d) / 20, s0 = sections[R.pages === "premiere" ? 0 : sections.length - 1], pm = enfant(s0, "pgMar"), W = va(enfant(s0, "pgSz"), "w", 11906), mg = va(pm, "left", 1417), md = va(pm, "right", 1417), l = W - mg - md;
  const { cote, pied } = repartir(R), i = R.infos, coul = i.couleur.slice(1).toUpperCase(), gris = GRIS.slice(1).toUpperCase(), tag = Date.now().toString(36); let num = 7000;
  const run = (s: string, c: number, o: { g?: boolean; k?: string } = {}) => `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${o.g ? "<w:b/>" : ""}<w:color w:val="${o.k ?? gris}"/><w:sz w:val="${Math.round(c * 2)}"/><w:szCs w:val="${Math.round(c * 2)}"/></w:rPr><w:t xml:space="preserve">${x(s)}</w:t></w:r>`;
  const para = (c: string, al = "left", o: { trait?: "top" | "bottom"; ind?: string; apres?: number } = {}) => `<w:p><w:pPr>${o.trait ? `<w:pBdr><w:${o.trait} w:val="single" w:sz="8" w:space="${o.trait === "top" ? 5 : 1}" w:color="${coul}"/></w:pBdr>` : ""}<w:spacing w:before="0" w:after="${tw(o.apres ?? 0)}" w:line="240" w:lineRule="auto"/>${o.ind ?? ""}<w:jc w:val="${al}"/></w:pPr>${c}</w:p>`;
  const partie = async (genre: "header" | "footer") => {
    const b = genre === "header" ? R.haut : R.bas, nom = `${genre}Pose${tag}`, I: { id: string; f: string }[] = [];
    const image = async (q: Image, w: number, h: number) => { const id = `rI${I.length + 1}`, fic = `${nom}-${I.length + 1}.${jpeg(q) ? "jpg" : "png"}`, cx = Math.round(w * 12700), cy = Math.round(h * 12700), n = num++; I.push({ id, f: fic }); Z.file(`word/media/${fic}`, await octets(q), PLAT); return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Image ${n}" descr="${genre === "header" ? "En-tête" : "Pied de page"}"/><a:graphic xmlns:a="${A}/main"><a:graphicData uri="${A}/picture"><pic:pic xmlns:pic="${A}/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="Image ${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };
    let c: string;
    if (b.genre === "image") { const q = b.image!, a = b.bords ? { l: W, h: (W * q.h) / q.l } : ajuste(q, l, b.hauteur * MM); c = para(await image(q, a.l, a.h), b.bords ? "left" : R.centre ? "center" : "left", { ind: b.bords ? `<w:ind w:left="${-tw(mg)}" w:right="${-tw(md)}"/>` : "", apres: genre === "header" ? 8 : 0 }); if (genre === "footer") c = para("", "left") + c; }
    else if (genre === "footer") {
      const champ = (s: string) => `<w:r><w:rPr><w:color w:val="${gris}"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="${gris}"/><w:sz w:val="17"/></w:rPr><w:instrText xml:space="preserve"> ${s} </w:instrText></w:r><w:r><w:rPr><w:color w:val="${gris}"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r>${run("1", 8.6)}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
      c = pied.map((v, k) => para(run(v.join("   ·   "), 8.6), "center", { trait: !k && R.trait ? "top" : undefined })).join("") + (R.numeros ? para(`${champ("PAGE")}${run(" / ", 8.6)}${champ("NUMPAGES")}`, "right", { trait: !pied.length && R.trait ? "top" : undefined }) : "");
    } else {
      const lg = i.logo ? ajuste(i.logo, 130, 46) : null, im = lg ? await image(i.logo!, lg.l, lg.h) : "", titres = (al: string) => (i.nom.trim() ? para(run(net(i.nom), 16, { g: true, k: coul }), al) : "") + (i.metier.trim() ? para(run(net(i.metier), 10), al) : ""), regle = R.trait ? para("", "left", { trait: "bottom", apres: 14 }).replace("</w:pPr>", '<w:rPr><w:sz w:val="8"/></w:rPr></w:pPr>') : para("", "left", { apres: 4 });
      if (R.centre) c = (im ? para(im, "center", { apres: 4 }) : "") + titres("center") + (cote.length ? para(run(cote.join("   ·   "), 9), "center") : "") + regle;
      else { const c1 = lg ? tw(lg.l + 12) : 0, c3 = cote.length ? Math.round(tw(l) * 0.42) : 0, c2 = tw(l) - c1 - c3, cel = (w: number, s: string) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${s || para("")}</w:tc>`; c = `<w:tbl><w:tblPr><w:tblW w:w="${tw(l)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${[c1, c2, c3].filter(Boolean).map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid><w:tr>${c1 ? cel(c1, para(im)) : ""}${cel(c2, titres("left"))}${c3 ? cel(c3, cote.map((s) => para(run(s, 9), "right")).join("")) : ""}</w:tr></w:tbl>${regle}`; }
    }
    const balise = genre === "header" ? "hdr" : "ftr", rid = `rId${genre === "header" ? "H" : "F"}${tag}`;
    Z.file(`word/${nom}.xml`, `${TETE}<w:${balise} xmlns:w="${NW}" xmlns:r="${NR}" xmlns:wp="${A}/wordprocessingDrawing">${c}</w:${balise}>`, PLAT); if (I.length) Z.file(`word/_rels/${nom}.xml.rels`, `${TETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${I.map((q) => `<Relationship Id="${q.id}" Type="${NR}/image" Target="media/${q.f}"/>`).join("")}</Relationships>`, PLAT);
    types = types.replace("</Types>", `<Override PartName="/word/${nom}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${genre}+xml"/></Types>`); rels = rels.replace("</Relationships>", `<Relationship Id="${rid}" Type="${NR}/${genre}" Target="${nom}.xml"/></Relationships>`); return rid;
  };
  for (const e of ["png", "jpg"]) if (!new RegExp(`Extension="${e}"`, "i").test(types)) types = types.replace(/(<Types[^>]*>)/, `$1<Default Extension="${e}" ContentType="image/${e === "jpg" ? "jpeg" : e}"/>`);
  for (const genre of ["header", "footer"] as const) {
    const b = genre === "header" ? R.haut : R.bas; if (!actif(b, i)) continue; const rid = await partie(genre), ref = (type: string, id = rid) => { const e = cree(`${genre}Reference`, { type }); e.setAttributeNS(NR, "r:id", id); return e; };
    for (const s of R.pages === "premiere" ? sections.slice(0, 1) : sections) {
      const R0 = [...s.children].filter((e) => e.localName === `${genre}Reference`);
      if (R.pages === "toutes") { R0.forEach((e) => e.remove()); s.prepend(ref("default"), ref("first"), ref("even")); }
      else {
        R0.filter((e) => e.getAttributeNS(NW, "type") === "first").forEach((e) => e.remove()); s.prepend(ref("first"));
        if (!enfant(s, "titlePg")) { // la première page devient à part : elle garde l'autre bande, si le document en avait une
          const t = cree("titlePg"), avant = [...s.children].find((e) => ["textDirection", "bidi", "rtlGutter", "docGrid", "printerSettings", "sectPrChange"].includes(e.localName)); if (avant) avant.before(t); else s.append(t);
          const autre = genre === "header" ? "footer" : "header", d = [...s.children].find((e) => e.localName === `${autre}Reference` && e.getAttributeNS(NW, "type") === "default"); if (d && ![...s.children].some((e) => e.localName === `${autre}Reference` && e.getAttributeNS(NW, "type") === "first")) { const c = d.cloneNode() as Element; c.setAttributeNS(NW, "w:type", "first"); d.after(c); }
        }
      }
      if (b.genre === "image" && b.bords) enfant(s, "pgMar")?.setAttributeNS(NW, `w:${genre}`, "0");
    }
  }
  const sortie = new XMLSerializer().serializeToString(D); Z.file("word/document.xml", sortie.startsWith("<?xml") ? sortie : TETE + sortie); Z.file("word/_rels/document.xml.rels", rels); Z.file("[Content_Types].xml", types);
  return Z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
