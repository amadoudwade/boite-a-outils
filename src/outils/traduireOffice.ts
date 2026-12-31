/* Traduire Word, Excel et PowerPoint dans le fichier lui-même : seules les phrases changent, la mise en page, les images et les formules restent. */
import { Archive, attr, enfant, enfants, tous } from "./ooxml";
import type { Bout, Traducteur } from "./traduire";

export type Genre = "docx" | "xlsx" | "pptx";
type Morceau = { runs: Element[]; t: string };
type Phrase = { morceaux: Morceau[]; hote: Element };
const NEUTRES = new Set(["rPr", "t", "lastRenderedPageBreak"]), TRAVERSE = new Set(["hyperlink", "ins", "smartTag", "moveTo"]);
const propre = (e: Element) => tous(e, "t").filter((t) => t.parentElement === e).map((t) => t.textContent ?? "").join("");
const style = (r: Element) => { const p = enfant(r, "rPr"); if (!p) return ""; return new XMLSerializer().serializeToString(p).replace(/<w:(lang|noProof|proofErr)\b[^>]*\/>/g, "").replace(/ (lang|altLang|dirty|err|smtClean|xmlns(:\w+)?)="[^"]*"/g, ""); };
const seul = (r: Element) => enfants(r).every((c) => NEUTRES.has(c.localName)) && enfants(r).some((c) => c.localName === "t");
/** Un « run » qui mêle texte, tabulations et sauts est séparé, pour que chaque phrase soit d'un seul tenant. */
function separer(r: Element) {
  const K = enfants(r).filter((c) => c.localName !== "rPr" && c.localName !== "lastRenderedPageBreak"); if (K.length < 2 || !K.some((c) => c.localName === "t") || K.every((c) => c.localName === "t")) return;
  let der: Element | null = null; for (const c of K) { if (c.localName === "t" && der && enfants(der).at(-1)?.localName === "t") { der.appendChild(c); continue; } const n = r.cloneNode(false) as Element, p = enfant(r, "rPr"); if (p) n.appendChild(p.cloneNode(true)); n.appendChild(c); r.parentElement!.insertBefore(n, r); der = n; } r.remove();
}
/** Les phrases d'un paragraphe : des suites de texte que rien (image, tabulation, note, champ) ne coupe. */
function phrases(p: Element): Phrase[] {
  const R: Phrase[] = []; let cur: Morceau[] = []; const ferme = () => { if (cur.length) R.push({ morceaux: cur, hote: p }); cur = []; };
  const suit = (h: Element) => { for (const r of tous(h, "r")) if (r.parentElement === h) separer(r); for (const e of enfants(h)) { if (e.localName === "r") { if (!seul(e)) { ferme(); continue; } const t = propre(e), d = cur[cur.length - 1]; if (d && d.runs[0].parentElement === e.parentElement && style(d.runs[0]) === style(e)) { d.runs.push(e); d.t += t; } else cur.push({ runs: [e], t }); } else if (TRAVERSE.has(e.localName)) suit(e); else if (e.localName === "sdt") { ferme(); const c = enfant(e, "sdtContent"); if (c) suit(c); ferme(); } else if (["br", "fld", "fldSimple", "oMath", "oMathPara", "del", "moveFrom"].includes(e.localName)) ferme(); } };
  suit(p); ferme(); return R;
}
const ecrire = (r: Element, t: string) => { const T = enfants(r, "t"); T.slice(1).forEach((x) => x.remove()); T[0].textContent = t; if (/^\s|\s$|\s\s/.test(t) && !/drawingml/.test(T[0].namespaceURI ?? "")) T[0].setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve"); };
function poser(f: Phrase, B: Bout[]) {
  const M = f.morceaux, haut = (e: Element) => { let h = e; while (h.parentElement && h.parentElement !== f.hote && h.parentElement.localName !== "sdtContent") h = h.parentElement; return h; }, repere = haut(M[0].runs[0]), N: Element[] = []; let der = null as { source: Element; copie: Element } | null;
  for (const b of B) { if (!b.t) continue; const src = M[b.s] ?? M[0], n = src.runs[0].cloneNode(true) as Element; ecrire(n, b.t); const h = haut(src.runs[0]); if (h === src.runs[0]) { N.push(n); der = null; continue; } if (der?.source === h) { der.copie.appendChild(n); continue; } const c = src.runs[0].parentElement!.cloneNode(false) as Element; c.appendChild(n); N.push(c); der = { source: h, copie: c }; }
  for (const n of N) repere.parentElement!.insertBefore(n, repere); for (const m of M) for (const r of m.runs) { const h = r.parentElement!; r.remove(); if (h !== f.hote && TRAVERSE.has(h.localName) && !h.children.length) h.remove(); }
}
/** Ce que les formules, listes de choix, filtres et tableaux croisés citent : le traduire casserait le calcul. */
async function cites(A: Archive, noms: string[]) {
  const S = new Set<string>(), J: RegExp[] = []; let colonnes = false; const cite = (f: string, liste = false) => { for (const m of f.matchAll(/"((?:[^"]|"")*)"/g)) for (const s0 of liste ? m[1].split(",") : [m[1]]) { const s = s0.replace(/""/g, '"').replace(/^(<>|>=|<=|=|<|>)/, "").trim(); if (!/\p{L}/u.test(s)) continue; if (/[*?]/.test(s)) J.push(new RegExp(`^${s.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "isu")); else S.add(s.toLowerCase()); } if (/\w\[|\[[#@]/.test(f)) colonnes = true; };
  for (const n of noms) { const d = await A.xml(n); if (!d) continue; if (/worksheets\/|tables\/|workbook\.xml$/.test(n)) { for (const t of ["f", "formula", "formula1", "formula2", "calculatedColumnFormula", "totalsRowFormula", "definedName"]) for (const e of tous(d, t)) cite(e.textContent ?? "", t === "formula1"); for (const e of tous(d, "filter")) S.add((attr(e, "val") ?? "").toLowerCase()); } if (/pivotCacheDefinition/.test(n)) for (const e of [...tous(d, "cacheField"), ...tous(d, "s")]) S.add((attr(e, "name") ?? attr(e, "v") ?? "").toLowerCase()); }
  return { est: (t: string) => S.has(t.trim().toLowerCase()) || J.some((r) => r.test(t.trim())), colonnes };
}
export type BilanOffice = { blob: Blob; phrases: number; gardes: string[] };
const FICHIERS: Record<Genre, RegExp> = { docx: /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments|charts\/chart\d+|diagrams\/(data|drawing)\d*)\.xml$/, pptx: /^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+|charts\/chart\d+|diagrams\/(data|drawing)\d*)\.xml$/, xlsx: /^xl\/(sharedStrings|worksheets\/sheet\d+|drawings\/drawing\d+|charts\/chart\d+|diagrams\/(data|drawing)\d*)\.xml$/ };

/** Un aperçu du texte, pour reconnaître la langue avant de traduire. */
export async function echantillon(f: Blob, genre: Genre) { const A = await Archive.ouvrir(f); if (A.z.file("EncryptedPackage")) throw new Error("protege"); let s = ""; for (const n of Object.keys(A.z.files).filter((x) => FICHIERS[genre].test(x)).sort((a, b) => +/document|shared|slides\/slide/.test(b) - +/document|shared|slides\/slide/.test(a))) { const d = await A.xml(n); s += " " + (tous(d, "t").map((t) => t.textContent).join(" ") ?? ""); if (s.length > 20000) break; } return s; }

export async function traduireOffice(f: Blob, genre: Genre, tr: Traducteur, avance: (p: number) => void): Promise<BilanOffice> {
  const A = await Archive.ouvrir(f), noms = Object.keys(A.z.files), langue = tr.sens === "fr-en" ? "en-GB" : "fr-FR", gardes = new Set<string>(), touches = new Set<string>(), L: { f: Phrase; b: Bout[] }[] = [], fixes = new Map<string, string>(), xl = genre === "xlsx" ? await cites(A, noms) : null;
  // Le titre d'une colonne de tableau Excel est écrit à deux endroits, qui doivent rester identiques.
  const tables: { n: string; C: Element[] }[] = []; if (xl) for (const n of noms.filter((x) => /^xl\/tables\/table\d+\.xml$/.test(x))) { const d = await A.xml(n), C = tous(d, "tableColumn"); tables.push({ n, C }); const T = C.map((c) => attr(c, "name") ?? ""), R = await tr.phrases(T.map((t) => [{ t, s: 0 }])), U = R.map((r) => r.map((q) => q.t).join("")), ok = !xl.colonnes && new Set(U.map((u) => u.toLowerCase())).size === U.length && !T.some((t) => /_x[\da-f]{4}_|\n/i.test(t)); T.forEach((t, i) => { const g = !ok || xl.est(t) || fixes.get(t) === t; fixes.set(t, g ? t : (fixes.get(t) ?? U[i])); }); }
  for (const n of noms.filter((x) => FICHIERS[genre].test(x))) {
    const d = await A.xml(n); if (!d) continue; const P = [...tous(d, "p"), ...(genre === "xlsx" ? [...tous(d, "si"), ...tous(d, "is")] : [])]; if (!P.length) continue; touches.add(n);
    for (const p of P) {
      const cellule = p.localName === "si" || p.localName === "is"; if (cellule) { for (const e of enfants(p)) if (/^(rPh|phoneticPr)$/.test(e.localName)) e.remove(); const plein = tous(p, "t").map((t) => t.textContent ?? "").join(""), fixe = fixes.get(plein) ?? (xl!.est(plein) ? plein : undefined); if (fixe !== undefined) { if (fixe === plein) { if (/\p{L}{2}/u.test(plein)) gardes.add(plein); } else { const t = tous(p, "t")[0]; [...p.children].forEach((c) => { if (!c.contains(t)) c.remove(); }); t.textContent = fixe; } continue; }
        const t = enfant(p, "t"); if (t) { const r = d.createElementNS(p.namespaceURI, "r"); p.insertBefore(r, t); r.appendChild(t); r.setAttribute("ct", "1"); } }
      for (const q of phrases(p)) { const lignes = cellule && q.morceaux.length === 1 && q.morceaux[0].t.includes("\n"); if (lignes) { const m = q.morceaux[0], T = m.t.split("\n"); L.push(...T.map((t, i) => ({ f: { ...q, morceaux: [{ ...m, t }], ligne: [i, T.length] } as Phrase & { ligne: [number, number] }, b: [{ t, s: 0 }] }))); } else L.push({ f: q, b: q.morceaux.map((m, s) => ({ t: m.t, s })) }); }
    }
    for (const e of tous(d, "lang")) if (/^(rPr|rPrDefault)$/.test(e.parentElement?.localName ?? "") && attr(e, "val")) e.setAttributeNS(e.namespaceURI, "w:val", langue); for (const e of [...tous(d, "rPr"), ...tous(d, "endParaRPr"), ...tous(d, "defRPr")]) if (e.hasAttribute("lang")) e.setAttribute("lang", langue);
  }
  const R = await tr.phrases(L.map((q) => q.b), avance); let nb = 0; const suite: string[] = [];
  L.forEach((q, i) => { const lg = (q.f as Phrase & { ligne?: [number, number] }).ligne, avant = q.b.map((b) => b.t).join(""), apres = R[i].map((b) => b.t).join(""); if (avant !== apres) nb++; if (lg) { suite[lg[0]] = apres; if (lg[0] === lg[1] - 1) poser(q.f, [{ t: suite.slice(0, lg[1]).join("\n"), s: 0 }]); return; } if (avant !== apres) poser(q.f, R[i]); });
  if (xl) {
    // Un texte resté dans son « run » provisoire reprend sa forme simple.
    for (const n of touches) { const d = await A.xml(n); for (const r of tous(d, "r")) if (r.getAttribute("ct")) { r.removeAttribute("ct"); const p = r.parentElement!; if (p.children.length === 1) { p.appendChild(enfant(r, "t")!); r.remove(); } } }
    for (const { n, C } of tables) { for (const c of C) c.setAttribute("name", fixes.get(attr(c, "name") ?? "") ?? attr(c, "name")!); touches.add(n); }
    // Les résultats de formules sont recalculés à l'ouverture.
    const w = await A.xml("xl/workbook.xml"); if (w) { let c = tous(w, "calcPr")[0]; if (!c) { c = w.createElementNS(w.documentElement.namespaceURI, "calcPr"); const avantLui = ["workbookPr", "bookViews", "sheets", "functionGroups", "externalReferences", "definedNames"], der = [...w.documentElement.children].filter((e) => avantLui.includes(e.localName)).at(-1); w.documentElement.insertBefore(c, der?.nextSibling ?? null); } c.setAttribute("fullCalcOnLoad", "1"); touches.add("xl/workbook.xml"); }
  }
  if (genre === "docx") { const s = await A.xml("word/styles.xml"); for (const e of tous(s, "lang")) if (attr(e, "val")) { e.setAttributeNS(e.namespaceURI, "w:val", langue); touches.add("word/styles.xml"); } }
  for (const n of touches) { const d = await A.xml(n); A.z.file(n, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${new XMLSerializer().serializeToString(d!.documentElement)}`); }
  const type = { docx: "wordprocessingml.document", xlsx: "spreadsheetml.sheet", pptx: "presentationml.presentation" }[genre]; return { blob: await A.z.generateAsync({ type: "blob", mimeType: `application/vnd.openxmlformats-officedocument.${type}`, compression: "DEFLATE" }), phrases: nb, gardes: [...gardes] };
}
