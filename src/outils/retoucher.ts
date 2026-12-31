/* Écrire dans un PDF existant : retirer vraiment l'ancien texte ou l'ancienne image, puis poser le nouveau contenu.
   Les places sont données en points, depuis le coin haut gauche de la page telle qu'on la voit. */
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFDocument, PDFFont, PDFImage, PDFPage } from "pdf-lib";
import { base } from "./pagePdf";

export type Cadre = { x: number; y: number; l: number; h: number };
export type Objet = Cadre & { id: number; p: number; /** ce que l'objet remplace, à effacer du fichier */ avant?: Cadre & { genre: "texte" | "image" } } & (
  | { genre: "image"; src: string; o: Blob }
  | { genre: "ancienne"; src: string }
  | { genre: "texte"; t: string; c: number; f: "calibri" | "arial" | "times" | "cambria" | "courier"; g: boolean; i: boolean; k: string }
  | { genre: "surligne"; k: string }
  | { genre: "cache"; k: string }
  | { genre: "cadre"; k: string }
  | { genre: "retire" });

type M6 = [number, number, number, number, number, number];
const mul = (a: M6, b: M6): M6 => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
type Op = { a: number; z: number; quoi: "texte" | "image"; m: M6; nom?: string; suite?: boolean };
/** Lit la suite d'instructions d'une page et note où commence chaque morceau de texte et chaque image. */
export function instructions(o: Uint8Array): Op[] {
  const R: Op[] = [], esp = (c: number) => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0, fin = (c: number) => esp(c) || c === 40 || c === 41 || c === 60 || c === 62 || c === 91 || c === 93 || c === 47 || c === 37 || c === 123 || c === 125;
  let i = 0, args: (number | string)[] = [], debut = -1, ctm: M6 = [1, 0, 0, 1, 0, 0], tm: M6 = [1, 0, 0, 1, 0, 0], tlm = tm, tl = 0, suite = false; const pile: M6[] = [], n = (k: number) => +(args[k] ?? 0) || 0;
  const place = (tx: number, ty: number) => { tlm = mul(tlm, [1, 0, 0, 1, tx, ty]); tm = tlm; suite = false; };
  while (i < o.length) {
    const c = o[i]; if (esp(c)) { i++; continue; } if (c === 37) { while (i < o.length && o[i] !== 10 && o[i] !== 13) i++; continue; } if (debut < 0) debut = i;
    if (c === 40) { let p = 1; i++; while (i < o.length && p) { if (o[i] === 92) i++; else if (o[i] === 40) p++; else if (o[i] === 41) p--; i++; } args.push("()"); continue; }
    if (c === 60 && o[i + 1] === 60) { let p = 1; i += 2; while (i < o.length && p) { if (o[i] === 60 && o[i + 1] === 60) { p++; i += 2; } else if (o[i] === 62 && o[i + 1] === 62) { p--; i += 2; } else if (o[i] === 40) { let q = 1; i++; while (i < o.length && q) { if (o[i] === 92) i++; else if (o[i] === 40) q++; else if (o[i] === 41) q--; i++; } } else i++; } args.push("<<>>"); continue; }
    if (c === 60) { while (i < o.length && o[i] !== 62) i++; i++; args.push("()"); continue; }
    if (c === 91 || c === 93 || c === 123 || c === 125 || c === 41 || c === 62) { i++; continue; }
    const a = i; i++; while (i < o.length && !fin(o[i])) i++; const s = String.fromCharCode(...o.subarray(a, i));
    if (c === 47) { args.push(s); continue; } if (/^[-+.\d]/.test(s)) { args.push(parseFloat(s)); continue; } if (s === "true" || s === "false" || s === "null") { args.push(s); continue; }
    if (s === "q") pile.push(ctm); else if (s === "Q") ctm = pile.pop() ?? ctm; else if (s === "cm") ctm = mul(ctm, args.slice(-6) as M6); else if (s === "BT") { tm = tlm = [1, 0, 0, 1, 0, 0]; suite = false; }
    else if (s === "Tm") { tm = tlm = args.slice(-6) as M6; suite = false; } else if (s === "Td") place(n(args.length - 2), n(args.length - 1)); else if (s === "TD") { tl = -n(args.length - 1); place(n(args.length - 2), n(args.length - 1)); } else if (s === "TL") tl = n(args.length - 1); else if (s === "T*") place(0, -tl);
    else if (s === "Tj" || s === "TJ" || s === "'" || s === '"') { if (s === "'" || s === '"') place(0, -tl); R.push({ a: debut, z: i, quoi: "texte", m: mul(ctm, tm), suite }); suite = true; }
    else if (s === "Do") R.push({ a: debut, z: i, quoi: "image", m: ctm, nom: String(args[args.length - 1]).slice(1) });
    else if (s === "BI") { while (i < o.length - 2 && !(esp(o[i]) && o[i + 1] === 69 && o[i + 2] === 73 && (i + 3 >= o.length || esp(o[i + 3])))) i++; i += 3; R.push({ a: debut, z: i, quoi: "image", m: ctm }); }
    args = []; debut = -1;
  }
  return R;
}
/** Retire du fichier tout ce que plus rien n'utilise. Sans cela, l'ancien texte ou l'ancienne image y resterait, invisible mais lisible avec un logiciel spécialisé. */
export async function balayer(doc: PDFDocument) {
  const { PDFRef, PDFDict, PDFArray, PDFStream } = await import("pdf-lib"), X = doc.context, vus = new Set<string>(), T = X.trailerInfo, pile: unknown[] = [T.Root, T.Info, T.Encrypt, T.ID];
  while (pile.length) { const o = pile.pop(); if (o instanceof PDFRef) { if (!vus.has(o.tag)) { vus.add(o.tag); pile.push(X.lookup(o)); } } else if (o instanceof PDFStream) pile.push(o.dict); else if (o instanceof PDFDict) pile.push(...o.values()); else if (o instanceof PDFArray) pile.push(...o.asArray()); }
  for (const [ref] of X.enumerateIndirectObjects()) if (!vus.has(ref.tag)) X.delete(ref);
}
const hexa = (k: string) => [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16) / 255);

export async function appliquer(f: Blob, d: PDFDocumentProxy, objets: Objet[], infos?: { page?: (p: PDFPage) => void }): Promise<Blob> {
  const { PDFDocument, PDFName, PDFArray, PDFRawStream, PDFStream, PDFRef, PDFDict, decodePDFRawStream, rgb, degrees, BlendMode, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } = await import("pdf-lib"), fk = (await import("@pdf-lib/fontkit")).default, doc = await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }); doc.registerFontkit(fk);
  const F = new Map<string, Promise<PDFFont>>(), police = (n: string) => { if (!F.has(n)) F.set(n, fetch(base(`polices/${n}.ttf`)).then((r) => r.arrayBuffer()).then((o) => doc.embedFont(o, { subset: true }))); return F.get(n)!; }, I = new Map<string, Promise<PDFImage>>();
  const image = (o: Extract<Objet, { genre: "image" }>) => { if (!I.has(o.src)) I.set(o.src, o.o.arrayBuffer().then((b) => (o.o.type === "image/jpeg" ? doc.embedJpg(b) : doc.embedPng(b)))); return I.get(o.src)!; };
  for (const np of [...new Set(objets.map((o) => o.p))]) {
    const O = objets.filter((o) => o.p === np), page = doc.getPage(np), v = (await d.getPage(np + 1)).getViewport({ scale: 1 }), rot = ((page.getRotation().angle % 360) + 360) % 360, pt = (x: number, y: number) => v.convertToPdfPoint(x, y) as [number, number], X = doc.context;
    // 1. Retirer l'ancien contenu des instructions de la page
    const avant = O.filter((o) => o.avant); const couvrir: Cadre[] = []; const deplacees = new Map<number, { nom?: string; m: M6; ref?: unknown }>();
    if (avant.length) {
      const C = page.node.Contents(), S = C instanceof PDFArray ? C.asArray().map((r) => X.lookup(r)) : C ? [C] : [], morceaux: Uint8Array[] = []; for (const s of S) if (s instanceof PDFRawStream) morceaux.push(decodePDFRawStream(s).decode(), new Uint8Array([10])); else if (s instanceof PDFStream) morceaux.push(s.getContents(), new Uint8Array([10]));
      const o = new Uint8Array(morceaux.reduce((s, m) => s + m.length, 0)); let q = 0; for (const m of morceaux) { o.set(m, q); q += m.length; }
      const J = instructions(o), ote = new Set<Op>(), vue = (x: number, y: number) => v.convertToViewportPoint(x, y) as [number, number];
      for (const b of avant) {
        const a = b.avant!; let vus = 0;
        if (a.genre === "texte") { let dedans = false; for (const j of J) { if (j.quoi !== "texte") continue; if (!(j.suite && dedans)) { const [x, y] = vue(j.m[4], j.m[5]); dedans = x > a.x - 2.5 && x < a.x + a.l + 1 && y > a.y + a.h * 0.35 && y < a.y + a.h + 2.5; } if (dedans) { ote.add(j); vus++; } } }
        else for (const j of J) { if (j.quoi !== "image") continue; const P = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([s, t]) => vue(j.m[0] * s + j.m[2] * t + j.m[4], j.m[1] * s + j.m[3] * t + j.m[5])), x = Math.min(...P.map((z) => z[0])), y = Math.min(...P.map((z) => z[1])), l = Math.max(...P.map((z) => z[0])) - x, h = Math.max(...P.map((z) => z[1])) - y; if (Math.abs(x - a.x) + Math.abs(y - a.y) + Math.abs(l - a.l) + Math.abs(h - a.h) < 6) { ote.add(j); vus++; deplacees.set(b.id, { nom: j.nom, m: j.m }); } }
        if (!vus) couvrir.push(a); // texte caché dans un sous-élément : à défaut de pouvoir le retirer, on le couvre
      }
      if (ote.size) { for (const j of ote) for (let k = j.a; k < j.z; k++) o[k] = 32; page.node.set(PDFName.of("Contents"), X.register(X.flateStream(o)));
        // Une image retirée quitte aussi la réserve de la page, sauf si elle y sert encore ou si on l'a seulement déplacée.
        const parti = [...ote].map((j) => j.nom).filter((n2) => n2 && !J.some((j) => j.nom === n2 && !ote.has(j)) && !avant.some((b) => b.genre === "ancienne" && deplacees.get(b.id)?.nom === n2)), res = page.node.Resources(), stock = res?.lookup(PDFName.of("XObject"));
        if (parti.length && res && stock instanceof PDFDict) { const S2 = stock.clone(X), R2 = res.clone(X); for (const n2 of parti) S2.delete(PDFName.of(n2!)); R2.set(PDFName.of("XObject"), S2); page.node.set(PDFName.of("Resources"), R2); } }
    }
    const boite = (a: Cadre) => { const [x0, y0] = pt(a.x, a.y), [x1, y1] = pt(a.x + a.l, a.y + a.h); return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) }; };
    // L'état graphique laissé par la page peut être quelconque : on l'enferme avant d'ajouter quoi que ce soit
    const C1 = page.node.Contents(); if (C1) { const deb = X.register(X.stream("q\n")), f1 = X.register(X.stream("\nQ\n")), brut = page.node.get(PDFName.of("Contents")), L = C1 instanceof PDFArray ? C1.asArray() : [brut!]; page.node.set(PDFName.of("Contents"), X.obj([deb, ...L.filter((z) => z instanceof PDFRef), f1])); }
    for (const a of couvrir) page.drawRectangle({ ...boite(a), color: rgb(1, 1, 1) });
    // 2. Poser le nouveau contenu
    for (const o of O) {
      if (o.genre === "retire") continue;
      if (o.genre === "surligne" || o.genre === "cache" || o.genre === "cadre") { const [r, g, b] = hexa(o.k); page.drawRectangle({ ...boite(o), ...(o.genre === "cadre" ? { borderColor: rgb(r, g, b), borderWidth: 1.6 } : { color: rgb(r, g, b) }), ...(o.genre === "surligne" ? { opacity: 0.45, blendMode: BlendMode.Multiply } : {}) }); continue; }
      const [x, y] = pt(o.x, o.y + o.h);
      if (o.genre === "image") { page.drawImage(await image(o), { x, y, width: o.l, height: o.h, rotate: degrees(rot) }); continue; }
      if (o.genre === "ancienne") { const s = deplacees.get(o.id); if (!s?.nom) continue; const a = o.avant!, kx = o.l / a.l, ky = o.h / a.h, [ax, ay] = pt(a.x, a.y + a.h), sx = rot % 180 ? ky : kx, sy = rot % 180 ? kx : ky; const T: M6 = [sx, 0, 0, sy, x - ax * sx, y - ay * sy]; page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...T), concatTransformationMatrix(...s.m), drawObject(PDFName.of(s.nom)), popGraphicsState()); continue; }
      const p = await police(`${o.f}-${o.g ? "gras" : "normal"}${o.i ? "-italique" : ""}`), S = new Set(p.getCharacterSet()), [r, g, b] = hexa(o.k);
      o.t.split("\n").forEach((l, i) => { const t = [...l.replace(/\t/g, "    ")].filter((c) => S.has(c.codePointAt(0)!)).join(""); if (!t.trim()) return; const [tx, ty] = pt(o.x, o.y + o.c * 0.95 + i * o.c * 1.22); page.drawText(t, { x: tx, y: ty, size: o.c, font: p, color: rgb(r, g, b), rotate: degrees(rot) }); });
    }
    infos?.page?.(page);
  }
  return new Blob([(await (await balayer(doc), doc).save()) as BlobPart], { type: "application/pdf" });
}

/** Ajoute une image à la fin d'un document Word, en gardant le fichier modifiable. */
export async function signerWord(f: Blob, png: Blob, l: number, h: number, place: "left" | "center" | "right") {
  const Z = await (await import("jszip")).default.loadAsync(f), lit = async (n: string) => (await Z.file(n)?.async("string")) ?? ""; let d = await lit("word/document.xml"), r = await lit("word/_rels/document.xml.rels"), t = await lit("[Content_Types].xml"); if (!d || !r || !t) throw new Error("word");
  const nom = `signature${Date.now()}.png`, id = `rIdSig${Date.now()}`, cx = Math.round(l * 12700), cy = Math.round(h * 12700), A = "http://schemas.openxmlformats.org/drawingml/2006";
  const p = `<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:pPr><w:spacing w:before="240"/><w:jc w:val="${place}"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="${A}/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${Date.now() % 1e6 + 5000}" name="Signature" descr="Signature"/><a:graphic xmlns:a="${A}/main"><a:graphicData uri="${A}/picture"><pic:pic xmlns:pic="${A}/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Signature"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  const k = d.lastIndexOf("<w:sectPr"), e = d.lastIndexOf("</w:body>"), corps = k > 0 && !d.slice(k, e).includes("</w:p>") ? k : e; if (corps < 0) throw new Error("word"); d = d.slice(0, corps) + p + d.slice(corps);
  r = r.replace("</Relationships>", `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${nom}"/></Relationships>`); if (!/Extension="png"/i.test(t)) t = t.replace(/(<Types[^>]*>)/, '$1<Default Extension="png" ContentType="image/png"/>');
  Z.file("word/document.xml", d); Z.file("word/_rels/document.xml.rels", r); Z.file("[Content_Types].xml", t); Z.file(`word/media/${nom}`, png); return Z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
