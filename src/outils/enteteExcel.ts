/* L'en-tête et le pied de page d'un classeur Excel : de vrais en-têtes d'impression, que l'on peut encore modifier dans Excel.
   Les cellules, les formules et les graphiques ne sont pas touchés : seule la fin de chaque feuille, qui règle l'impression, est réécrite.
   Excel n'accepte dans un en-tête que trois zones (gauche, centre, droite), une image par zone, et 255 signes en tout, réglages compris. */
import { actif, ajuste, GRIS, hexa, MM, net, octets, repartir, type Image, type Reglage } from "./entete";
import { base } from "./pagePdf";

type Ligne = { t: string; c: number; g?: boolean; k: string; champ?: boolean };
type Zone = { image?: Image & { w: number; e: number }; lignes: Ligne[] };
type Bandeau = { z: Partial<Record<"L" | "C" | "R", Zone>>; h: number; bords: boolean };
type Genre = "header" | "footer";
const PO = 72, COTE = 0.7 * PO, INTER = 1.22, SPREAD = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PAQ = "http://schemas.openxmlformats.org/package/2006/relationships", TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', PLAT = { createFolders: false };
const x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const estExcel = (nom: string) => /\.xls[xm]$/i.test(nom);

/** Range les informations dans les trois zones d'Excel. W est la largeur de la page, en points. */
function bandeau(R: Reglage, genre: Genre, W: number): Bandeau | null {
  const b = genre === "header" ? R.haut : R.bas, i = R.infos; if (!actif(b, i)) return null; const l = W - 2 * COTE, z: Bandeau["z"] = {};
  if (b.genre === "image") { const q = b.image!, a = b.bords ? { l: W, h: (W * q.h) / q.l } : ajuste(q, l, b.hauteur * MM); z[b.bords || R.centre ? "C" : "L"] = { image: { ...q, w: a.l, e: a.h }, lignes: [] }; return { z, h: a.h, bords: b.bords }; }
  const { cote, pied } = repartir(R), couper = (L: string[], n: number) => { const r: string[] = []; for (const s of L) { const y = r.length ? `${r[r.length - 1]} · ${s}` : s; if (r.length && y.length <= n) r[r.length - 1] = y; else r.push(s); } return r; };
  if (genre === "footer") { const L = pied.flatMap((v) => couper(v, Math.floor(l / 4.2) - (R.numeros ? 26 : 0))).map((t) => ({ t, c: 8, k: GRIS })); if (L.length) z.C = { lignes: L }; if (R.numeros) z.R = { lignes: [{ t: "&P / &N", c: 8, k: GRIS, champ: true }] }; }
  else {
    const titres: Ligne[] = []; if (i.nom.trim()) titres.push({ t: net(i.nom), c: 16, g: true, k: i.couleur }); if (i.metier.trim()) titres.push({ t: net(i.metier), c: 10, k: GRIS });
    if (i.logo) { const a = ajuste(i.logo, 130, 46); z.L = { image: { ...i.logo, w: a.l, e: a.h }, lignes: [] }; }
    if (R.centre) { const L = [...titres, ...couper(cote, i.logo ? 60 : 100).map((t) => ({ t, c: 9, k: GRIS }))]; if (L.length) z.C = { lignes: L }; }
    else { if (titres.length) z[i.logo ? "C" : "L"] = { lignes: titres }; if (cote.length) z.R = { lignes: cote.map((t) => ({ t, c: 9, k: GRIS })) }; }
  }
  return { z, h: Math.max(...Object.values(z).map((v) => (v.image?.e ?? 0) + v.lignes.reduce((s, q) => s + q.c * INTER, 0))), bords: false };
}
/** Le code d'Excel : &L, &C, &R pour les zones, &G pour l'image, la police, la taille et la couleur. */
function code(b: Bandeau): string {
  const ecrire = (style: boolean) => (["L", "C", "R"] as const).flatMap((k) => { const v = b.z[k]; if (!v) return []; let av = ""; return [`&${k}${v.image ? "&G" : ""}${v.lignes.map((q) => { const s = style ? `&"Calibri,${q.g ? "Bold" : "Regular"}"&${q.c}&K${q.k.slice(1).toUpperCase()}` : `&${q.c} `, d = s === av ? "" : s; av = s; return d + (q.champ ? q.t : q.t.replace(/&/g, "&&")); }).join("\n")}`]; }).join("");
  const s = ecrire(true); if (s.length <= 255) return s; const c = ecrire(false); if (c.length > 255) throw new Error("long"); return c;
}
const FORMES = '<o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="#"/></o:shapelayout><v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas><v:f eqn="if lineDrawn pixelLineWidth 0"/><v:f eqn="sum @0 1 0"/><v:f eqn="sum 0 0 @1"/><v:f eqn="prod @2 1 2"/><v:f eqn="prod @3 21600 pixelWidth"/><v:f eqn="prod @3 21600 pixelHeight"/><v:f eqn="sum @0 0 1"/><v:f eqn="prod @6 1 2"/><v:f eqn="prod @7 21600 pixelWidth"/><v:f eqn="sum @8 21600 0"/><v:f eqn="prod @7 21600 pixelHeight"/><v:f eqn="sum @10 21600 0"/></v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/><o:lock v:ext="edit" aspectratio="t"/></v:shapetype>';
const APRES: Record<string, string[]> = { pageMargins: ["pageSetup", "headerFooter"], headerFooter: [], legacyDrawingHF: [] }, FIN = ["rowBreaks", "colBreaks", "customProperties", "cellWatches", "ignoredErrors", "smartTags", "drawing", "legacyDrawing"], SUITE = ["legacyDrawingHF", "drawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst", "AlternateContent"], ORDRE = ["oddHeader", "oddFooter", "evenHeader", "evenFooter", "firstHeader", "firstFooter"];

export type Classeur = { blob: Blob; W: number; H: number };
export async function poserExcel(f: File, R: Reglage): Promise<Classeur> {
  const Z = await (await import("jszip")).default.loadAsync(f), lit = async (n: string) => (await Z.file(n)?.async("string")) ?? ""; let types = await lit("[Content_Types].xml"); const tag = Date.now().toString(36), medias = new Map<string, string>(); let premiere: { W: number; H: number } | null = null, n = 0;
  const feuilles = Object.keys(Z.files).filter((k) => /^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })); if (!types || !feuilles.length) throw new Error("excel");
  const media = async (i: Image) => { if (!medias.has(i.src)) { const nom = `entete${tag}${medias.size + 1}.${i.src.startsWith("data:image/jpeg") ? "jpeg" : "png"}`; medias.set(i.src, nom); Z.file(`xl/media/${nom}`, await octets(i), PLAT); } return medias.get(i.src)!; };
  for (const chemin of feuilles) {
    const s = await lit(chemin), racine = /<(?:[\w.-]+:)?worksheet\b[^>]*>/.exec(s), fin = [...s.matchAll(/<\/(?:[\w.-]+:)?sheetData>|<(?:[\w.-]+:)?sheetData\s*\/>/g)].pop(); if (!racine || !fin) continue; n++;
    const coupe = fin.index! + fin[0].length, D = new DOMParser().parseFromString(racine[0] + s.slice(coupe), "application/xml"); if (D.getElementsByTagName("parsererror").length) throw new Error("excel");
    const W0 = D.documentElement, NS = W0.namespaceURI || SPREAD, pre = W0.prefix ? `${W0.prefix}:` : "", enfant = (k: string, e: Element = W0) => [...e.children].find((c) => c.localName === k);
    const placer = (k: string) => { const v = enfant(k); if (v) return v; const e = D.createElementNS(NS, pre + k), ap = [...(APRES[k] ?? []), ...(k === "legacyDrawingHF" ? [] : FIN), ...SUITE], av = [...W0.children].find((c) => ap.includes(c.localName)); if (av) av.before(e); else W0.append(e); return e; };
    const ps = enfant("pageSetup"), format: Record<string, [number, number]> = { "1": [612, 792], "5": [612, 1008], "8": [841.89, 1190.55], "11": [419.53, 595.28] }, [a, b] = format[ps?.getAttribute("paperSize") ?? ""] ?? [595.28, 841.89], [W, H] = ps?.getAttribute("orientation") === "landscape" ? [b, a] : [a, b]; premiere ??= { W, H };
    const pm = placer("pageMargins"), marge = (k: string, d: number) => { const v = parseFloat(pm.getAttribute(k) ?? ""); return Number.isFinite(v) ? v : d; }, M: Record<string, number> = { left: marge("left", 0.7), right: marge("right", 0.7), top: marge("top", 0.75), bottom: marge("bottom", 0.75), header: marge("header", 0.3), footer: marge("footer", 0.3) };
    const hf = placer("headerFooter"), poser = (k: string, t: string) => { enfant(k, hf)?.remove(); const e = D.createElementNS(NS, pre + k); e.textContent = t; const ap = ORDRE.slice(ORDRE.indexOf(k) + 1), av = [...hf.children].find((c) => ap.includes(c.localName)); if (av) av.before(e); else hf.append(e); }, vrai = (k: string) => ["1", "true"].includes(hf.getAttribute(k) ?? "");
    const neufPremiere = R.pages === "premiere" && !vrai("differentFirst"), formes: { id: string; i: Image & { w: number; e: number } }[] = [], refaites: string[] = [];
    if (neufPremiere) { hf.setAttribute("differentFirst", "1"); for (const k of ["Header", "Footer"]) { enfant(`first${k}`, hf)?.remove(); const v = enfant(`odd${k}`, hf)?.textContent; if (v) poser(`first${k}`, v); } }
    for (const genre of ["header", "footer"] as const) {
      const q = bandeau(R, genre, W); if (!q) continue; const Nom = genre === "header" ? "Header" : "Footer", t = code(q), cibles = R.pages === "premiere" ? ["first"] : ["odd", ...(vrai("differentFirst") ? ["first"] : []), ...(vrai("differentOddEven") ? ["even"] : [])];
      for (const c of cibles) { poser(c + Nom, t); const su = c === "odd" ? "" : c.toUpperCase(); for (const k of ["L", "C", "R"] as const) { const id = `${k}${Nom[0]}${su}`; refaites.push(id); const i = q.z[k]?.image; if (i) formes.push({ id, i }); } }
      if (q.bords) M[genre] = 0; const cote = genre === "header" ? "top" : "bottom"; M[cote] = Math.max(M[cote], Math.ceil((M[genre] + (q.h + 9) / PO) * 100) / 100);
    }
    for (const k in M) pm.setAttribute(k, String(M[k])); hf.setAttribute("scaleWithDoc", "0");
    // Les images d'en-tête d'Excel vivent dans un petit dessin à part. Celles de l'autre bande, si le classeur en avait, sont gardées.
    const nr = chemin.replace("worksheets/", "worksheets/_rels/") + ".rels"; let rels = (await lit(nr)) || `${TETE}<Relationships xmlns="${PAQ}"></Relationships>`; rels = rels.replace(/<Relationships([^>]*)\/>/, "<Relationships$1></Relationships>");
    const anc = enfant("legacyDrawingHF"), idAnc = anc?.getAttributeNS(REL, "id"), cible = idAnc && new DOMParser().parseFromString(rels, "application/xml").querySelector(`[Id="${idAnc}"]`)?.getAttribute("Target"), vieux = cible ? (cible.startsWith("/") ? cible.slice(1) : new URL(cible, `http://a/${chemin}`).pathname.slice(1)) : "", dos = vieux ? vieux.slice(0, vieux.lastIndexOf("/")) : "xl/drawings"; let gardees = "", relv = "";
    const depart = idAnc && R.pages === "premiere" && neufPremiere; // la première page reprend aussi les images de l'autre bande
    if (vieux) { const V = new DOMParser().parseFromString(await lit(vieux), "application/xml"); if (!V.getElementsByTagName("parsererror").length) { const ser = new XMLSerializer(); for (const e of [...V.documentElement.children].filter((c) => c.localName === "shape")) { const id = e.getAttribute("id") ?? ""; if (!refaites.includes(id)) gardees += ser.serializeToString(e); if (depart && /^[LCR][HF]$/.test(id) && !refaites.includes(`${id}FIRST`)) { const c = e.cloneNode(true) as Element; c.setAttribute("id", `${id}FIRST`); c.removeAttribute("o:spid"); gardees += ser.serializeToString(c); } } relv = /<Relationships[^>]*>([\s\S]*)<\/Relationships>/.exec(await lit(`${dos}/_rels/${vieux.slice(dos.length + 1)}.rels`))?.[1] ?? ""; } }
    if (formes.length || gardees) {
      const nom = `vmlDrawingHF${tag}${n}.vml`, bloc = 40 + n, R1: string[] = []; let v = "";
      for (const [k, { id, i }] of formes.entries()) { const m = await media(i); R1.push(`<Relationship Id="rEt${k + 1}" Type="${REL}/image" Target="${"../".repeat(dos.split("/").length - 1)}media/${m}"/>`); v += `<v:shape id="${id}" o:spid="_x0000_s${bloc * 1024 + k + 1}" type="#_x0000_t75" style="position:absolute;margin-left:0;margin-top:0;width:${i.w.toFixed(1)}pt;height:${i.e.toFixed(1)}pt;z-index:${k + 1}"><v:imagedata o:relid="rEt${k + 1}" o:title="image"/><o:lock v:ext="edit" rotation="t"/></v:shape>`; }
      Z.file(`${dos}/${nom}`, `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">${FORMES.replace("#", String(bloc))}${gardees}${v}</xml>`, PLAT); Z.file(`${dos}/_rels/${nom}.rels`, `${TETE}<Relationships xmlns="${PAQ}">${relv}${R1.join("")}</Relationships>`, PLAT);
      const rid = `rIdHF${tag}`; rels = rels.replace("</Relationships>", `<Relationship Id="${rid}" Type="${REL}/vmlDrawing" Target="/${dos}/${nom}"/></Relationships>`); if (idAnc) rels = rels.replace(new RegExp(`<Relationship\\b[^>]*\\bId="${idAnc}"[^>]*/>`), ""); placer("legacyDrawingHF").setAttributeNS(REL, "r:id", rid); Z.file(nr, rels, PLAT);
      if (vieux) { Z.remove(vieux); Z.remove(`${dos}/_rels/${vieux.slice(dos.length + 1)}.rels`); types = types.replace(new RegExp(`<Override\\b[^>]*PartName="/${vieux.replace(/[.\\/]/g, "\\$&")}"[^>]*/>`), ""); }
    }
    const sortie = new XMLSerializer().serializeToString(W0); Z.file(chemin, s.slice(0, coupe) + sortie.slice(sortie.indexOf(">") + 1), PLAT);
  }
  if (!premiere) throw new Error("excel"); const mimes: Record<string, string> = { png: "image/png", jpeg: "image/jpeg", vml: "application/vnd.openxmlformats-officedocument.vmlDrawing" };
  for (const e in mimes) if (!new RegExp(`Extension="${e}"`, "i").test(types)) types = types.replace(/(<Types[^>]*>)/, `$1<Default Extension="${e}" ContentType="${mimes[e]}"/>`); Z.file("[Content_Types].xml", types);
  return { ...premiere, blob: await Z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: /m$/i.test(f.name) ? "application/vnd.ms-excel.sheet.macroEnabled.12" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) };
}

/** La page telle qu'Excel l'imprimera, avec une grille vide à la place des cellules. */
export async function apercuExcel(R: Reglage, W = 595.28, H = 841.89): Promise<Blob> {
  const { PDFDocument, rgb } = await import("pdf-lib"), fk = (await import("@pdf-lib/fontkit")).default, d = await PDFDocument.create(), p = d.addPage([W, H]); d.registerFontkit(fk);
  const police = async (n: string) => d.embedFont(await (await fetch(base(`polices/calibri-${n}.ttf`))).arrayBuffer(), { subset: true }), [fin, gras] = await Promise.all([police("normal"), police("gras")]), ht = bandeau(R, "header", W), bs = bandeau(R, "footer", W), yh = ht?.bords ? 0 : 0.3 * PO, yb = bs?.bords ? 0 : 0.3 * PO, haut = Math.max(54, yh + (ht?.h ?? 0) + 9), bas = Math.max(54, yb + (bs?.h ?? 0) + 9), g = rgb(0.87, 0.9, 0.95);
  for (let y = H - haut; y > bas - 1; y -= 19) p.drawLine({ start: { x: COTE, y }, end: { x: W - COTE, y }, thickness: 0.6, color: g }); const nb = Math.round((W - 2 * COTE) / 62), pas = (W - 2 * COTE) / nb, fond = H - haut - Math.floor((H - haut - bas + 1) / 19) * 19; for (let k = 0; k <= nb; k++) p.drawLine({ start: { x: COTE + k * pas, y: H - haut }, end: { x: COTE + k * pas, y: fond }, thickness: 0.6, color: g });
  for (const [b, y0] of [[ht, H - yh], [bs, yb + (bs?.h ?? 0)]] as const) for (const k of ["L", "C", "R"] as const) {
    const v = b?.z[k]; if (!v) continue; const place = (w: number) => (k === "L" ? COTE : k === "C" ? (W - w) / 2 : W - COTE - w); let y = b === bs ? yb + (v.image?.e ?? 0) + v.lignes.reduce((s, q) => s + q.c * INTER, 0) : y0;
    if (v.image) { const o = await octets(v.image), im = v.image.src.startsWith("data:image/jpeg") ? await d.embedJpg(o) : await d.embedPng(o); p.drawImage(im, { x: place(v.image.w), y: y - v.image.e, width: v.image.w, height: v.image.e }); y -= v.image.e; }
    for (const q of v.lignes) { const f = q.g ? gras : fin, S = new Set(f.getCharacterSet()), t = [...(q.champ ? "1 / 1" : q.t)].filter((c) => S.has(c.codePointAt(0)!)).join(""); y -= q.c * INTER; p.drawText(t, { x: place(f.widthOfTextAtSize(t, q.c)), y: y + q.c * 0.27, size: q.c, font: f, color: rgb(...hexa(q.k)) }); }
  }
  return new Blob([(await d.save()) as BlobPart], { type: "application/pdf" });
}
