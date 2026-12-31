/* PDF vers Excel : on retrouve les lignes et les colonnes d'après la place des mots, et les nombres redeviennent de vrais nombres. */
import type { Langue } from "@/data/langue";
import { echap } from "./ooxml";
import { lignes, lire, type Mot } from "./pdfWord";
import { moteur, ouvrirPdf } from "./pdfjs";

type Case = { t: string; g: boolean; droite: boolean };
type Rang = (Case | null)[];
const colle = (m: Mot[]) => m.map((w, i) => (i && w.x - m[i - 1].r > 0.13 * w.c && !/\s$/.test(m[i - 1].t) && !/^\s/.test(w.t) ? " " : "") + w.t).join("").replace(/\s+/g, " ").trim();
type Bande = { x: number; r: number };
const croise = (a: Bande, b: Bande) => Math.min(a.r, b.r) - Math.max(a.x, b.x);

/** Les colonnes d'un tableau : on part des rangées les plus découpées, puis on réunit ce qui se recouvre. */
function colonnes(R: Bande[][]): Bande[] {
  const max = Math.max(...R.map((r) => r.length)), C: Bande[] = [];
  for (const r of [...R].sort((a, b) => b.length - a.length)) for (const c of r) {
    const T = C.filter((k) => croise(k, c) > 0); if (!T.length) { if (r.length >= Math.max(2, max * 0.5)) C.push({ ...c }); continue; }
    if (T.length === 1) { const k = T[0], x = Math.min(k.x, c.x), z = Math.max(k.r, c.r); if (!C.some((o) => o !== k && croise(o, { x, r: z }) > 0)) { k.x = x; k.r = z; } } // une case qui couvre plusieurs colonnes est un titre commun : elle ne les réunit pas
  }
  return C.sort((a, b) => a.x - b.x);
}
export function tableau(M: Mot[]): Rang[] {
  const L = lignes(M), R: Rang[] = []; let i = 0;
  while (i < L.length) {
    let j = i, seules = 0; while (j < L.length && (L[j].cases.length > 1 || (j > i && seules < 2 && L.slice(j + 1, j + 3).some((l) => l.cases.length > 1) && L[j].y - L[j - 1].y < 3.2 * L[j].c))) { seules = L[j].cases.length > 1 ? 0 : seules + 1; j++; }
    const bloc = L.slice(i, j), multi = bloc.filter((l) => l.cases.length > 1);
    if (multi.length < 2) { for (const l of L.slice(i, Math.max(j, i + 1))) R.push(l.cases.map((c) => ({ t: colle(c), g: c.every((m) => m.g), droite: false }))); i = Math.max(j, i + 1); continue; }
    const B = multi.map((l) => l.cases.map((c) => ({ x: c[0].x, r: c[c.length - 1].r }))), C = colonnes(B); let avant = -99, plein: Rang | null = null;
    for (const l of bloc) {
      const rg: Rang = C.map(() => null); for (const c of l.cases) { const b = { x: c[0].x, r: c[c.length - 1].r }; let q = 0, m = -Infinity; C.forEach((k, n) => { const v = croise(k, b); if (v > m) { m = v; q = n; } }); if (l.cases.length === 1 && C.filter((k) => croise(k, b) > 0).length > 1) q = C.findIndex((k) => croise(k, b) > 0); const t = colle(c), o = rg[q]; rg[q] = o ? { ...o, t: `${o.t} ${t}` } : { t, g: c.every((w) => w.g), droite: Math.abs(C[q].r - b.r) < 3 && b.x - C[q].x > 6 }; }
      // La suite d'une case sur plusieurs lignes : peu de cases, collée à la ligne du dessus, et rien dans la première colonne remplie
      const n = rg.filter(Boolean).length, tete = plein?.findIndex(Boolean) ?? 0; if (plein && l.y - avant < 1.45 * l.c && n < plein.filter(Boolean).length && (!rg[tete] || n === 1) && rg.every((c, z) => !c || (plein![z] && !/^[\d\s.,-]+$/.test(c.t)))) rg.forEach((c, z) => { if (c) plein![z]!.t += ` ${c.t}`; }); else { R.push(rg); plein = rg; } avant = l.y;
    }
    i = j;
  }
  return R;
}
export type Valeur = { v: number; f: string } | string;
/** « 1 250 000 F CFA », « 12 %», « (1 200) », « 24/12/2026 ». Les numéros, comme un téléphone ou un code à zéros, restent du texte. */
export function valeur(s: string, langue: Langue): Valeur {
  const t = s.replace(/[\u00a0\u202f\u2009]/g, " ").trim(), d = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (d) { const [j, m] = langue === "fr" || +d[1] > 12 ? [+d[1], +d[2]] : [+d[2], +d[1]], x = Date.UTC(+d[3], m - 1, j); if (m >= 1 && m <= 12 && new Date(x).getUTCDate() === j && +d[3] > 1900) return { v: x / 86400000 + 25569, f: langue === "fr" ? "dd/mm/yyyy" : "m/d/yyyy" }; return t; }
  const q = /^(\()?([-–−+])?\s*(€|\$|£)?\s*(\d[\d .,']*?)\s*(%|€|\$|£|F ?CFA|FCFA|XOF|EUR|USD|F)?\s*(\))?$/i.exec(t); if (!q || !!q[1] !== !!q[6]) return t; let n = q[4].trim();
  if (/^0\d/.test(n) || /^\d{1,2}( \d{2,3})( \d{2}){2,}$/.test(n)) return t; const g = "[ .,']"; let dec = "";
  const D = /^(.*?)([.,])(\d+)$/.exec(n); if (D && !/[.,]/.test(D[1])) { const milliers = D[3].length === 3 && /^\d{1,3}$/.test(D[1]) && (langue === "fr" ? D[2] === "." : D[2] === ","); if (!milliers) { n = D[1]; dec = D[3]; } } else if (D && D[1].includes(D[2] === "," ? "." : ",") && !D[1].includes(D[2])) { n = D[1]; dec = D[3]; }
  if (!/^\d+$/.test(n)) { if (!new RegExp(`^\\d{1,3}(${g}\\d{3})+$`).test(n) || new Set(n.replace(/\d/g, "")).size > 1) return t; } const chiffres = n.replace(/\D/g, ""); if (chiffres.length > 15) return t;
  let v = +(chiffres + (dec ? `.${dec}` : "")); if (q[1] || /[-–−]/.test(q[2] ?? "")) v = -v; const gr = /\D/.test(n) || !!q[3] || (!!q[5] && q[5] !== "%"), corps = (gr ? "#,##0" : "0") + (dec ? `.${"0".repeat(dec.length)}` : ""), u = q[5] ?? q[3];
  if (u === "%") return { v: +(v / 100).toPrecision(15), f: `${corps}%` }; return { v, f: u ? (q[3] ? `"${u}"${corps}` : `${corps}" ${u}"`) : corps === "0" ? "" : corps };
}
const col = (n: number): string => (n < 26 ? "" : col(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));
/** Écrit un vrai classeur : une feuille par tableau donné. */
export async function classeur(F: { nom: string; R: Rang[] }[], langue: Langue): Promise<Blob> {
  const Z = new (await import("jszip")).default(), formats: string[] = [], styles = ["|0"], style = (f: string, g: boolean) => { const k = `${f}|${+g}`; if (!styles.includes(k)) styles.push(k); if (f && !formats.includes(f)) formats.push(f); return styles.indexOf(k); }, NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', T = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  F.forEach(({ R }, n) => {
    const W: number[] = []; const X = R.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => { if (!c?.t) return ""; const v = valeur(c.t, langue), ref = `${col(x)}${y + 1}`; W[x] = Math.max(W[x] ?? 0, r.filter(Boolean).length > 1 || x ? c.t.length : Math.min(c.t.length, 24)); if (typeof v === "string") return `<c r="${ref}" s="${style("", c.g)}" t="inlineStr"><is><t xml:space="preserve">${echap(v.slice(0, 32000))}</t></is></c>`; return `<c r="${ref}" s="${style(v.f, c.g)}"><v>${v.v}</v></c>`; }).join("")}</row>`).join("");
    Z.file(`xl/worksheets/sheet${n + 1}.xml`, `${T}<worksheet ${NS}><cols>${Array.from({ length: Math.max(1, W.length) }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, Math.max(8, (W[i] ?? 6) * 1.12 + 2)).toFixed(1)}" customWidth="1"/>`).join("")}</cols><sheetData>${X}</sheetData></worksheet>`);
  });
  const noms = new Set<string>(); const N = F.map(({ nom }) => { const b = nom.replace(/[\\/?*[\]:]/g, " ").slice(0, 28); let x = b, i = 2; while (noms.has(x.toLowerCase())) x = `${b} ${i++}`; noms.add(x.toLowerCase()); return x; });
  Z.file("xl/styles.xml", `${T}<styleSheet ${NS}>${formats.length ? `<numFmts count="${formats.length}">${formats.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${echap(f)}"/>`).join("")}</numFmts>` : ""}<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${styles.length}">${styles.map((s) => { const i = s.lastIndexOf("|"), f = s.slice(0, i), g = s.slice(i + 1); return `<xf numFmtId="${f ? 164 + formats.indexOf(f) : 0}" fontId="${g}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`; }).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  Z.file("xl/workbook.xml", `${T}<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${N.map((n, i) => `<sheet name="${echap(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  const RT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PR = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"', CT = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  Z.file("xl/_rels/workbook.xml.rels", `${T}<Relationships ${PR}>${F.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RT}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${F.length + 1}" Type="${RT}/styles" Target="styles.xml"/></Relationships>`);
  Z.file("_rels/.rels", `${T}<Relationships ${PR}><Relationship Id="rId1" Type="${RT}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  Z.file("[Content_Types].xml", `${T}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}.styles+xml"/>${F.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}.worksheet+xml"/>`).join("")}</Types>`);
  return Z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: `${CT}.sheet` });
}
export type BilanTableur = { blob: Blob; feuilles: number; rangees: number; nombres: number; vides: number };
export async function pdfEnExcel(f: Blob, langue: Langue, ensemble: boolean, avance?: (n: number, sur: number) => void): Promise<BilanTableur> {
  const d = await ouvrirPdf(f), { OPS } = await moteur(), P: { nom: string; R: Rang[] }[] = []; let vides = 0;
  for (let n = 1; n <= d.numPages; n++) { avance?.(n, d.numPages); const p = await d.getPage(n), { M } = await lire(p, OPS as unknown as Record<string, number>), R = tableau(M); p.cleanup(); if (R.length) P.push({ nom: `Page ${n}`, R }); else vides++; }
  await d.loadingTask.destroy(); const F = ensemble && P.length > 1 ? [{ nom: langue === "fr" ? "Toutes les pages" : "All pages", R: P.flatMap((p) => p.R) }] : P, C = F.flatMap((p) => p.R).flat().filter((c): c is Case => !!c);
  return { blob: F.length ? await classeur(F, langue) : new Blob(), feuilles: F.length, rangees: F.reduce((s, p) => s + p.R.length, 0), nombres: C.filter((c) => typeof valeur(c.t, langue) !== "string").length, vides };
}
