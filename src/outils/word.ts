/* Word vers PDF : le document est affiché dans un cadre invisible, puis recopié en PDF. Rien ne quitte l'appareil. */
import { enPdf, preparer, type Feuille } from "./pagePdf";

const romain = (n: number) => { let r = ""; for (const [v, s] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as const) while (n >= v) { r += s; n -= v; } return r; };
const lettres = (n: number) => { let r = ""; while (n > 0) { n--; r = String.fromCharCode(97 + (n % 26)) + r; n = Math.floor(n / 26); } return r; };
const ecrire = (n: number, style: string) => (style === "lower-alpha" ? lettres(n) : style === "upper-alpha" ? lettres(n).toUpperCase() : style === "lower-roman" ? romain(n) : style === "upper-roman" ? romain(n).toUpperCase() : style === "decimal-leading-zero" ? String(n).padStart(2, "0") : style === "none" ? "" : String(n));

/** Les puces et les numéros de Word sont dessinés par le style : on les écrit vraiment dans la page, pour qu'ils soient recopiés. */
function puces(racine: HTMLElement) {
  const C = new Map<string, number>(), lit = (s: string) => [...s.matchAll(/([\w-]+)\s+(-?\d+)/g)].forEach((m) => C.set(m[1], +m[2]));
  racine.querySelectorAll<HTMLElement>(".docx-wrapper, .docx").forEach((e) => lit(getComputedStyle(e).counterReset)); lit(getComputedStyle(racine).counterReset);
  const faits: [HTMLElement, HTMLElement][] = [];
  for (const p of racine.querySelectorAll<HTMLElement>('p[class*="docx-num-"]')) {
    const s = getComputedStyle(p), v = getComputedStyle(p, "::before"), k = s.getPropertyValue("counter-set"); if (k && k !== "none") lit(k);
    for (const m of v.counterIncrement.matchAll(/([\w-]+)\s+(-?\d+)/g)) C.set(m[1], (C.get(m[1]) ?? 0) + +m[2]);
    if (!v.content || v.content === "none" || v.content === "normal") continue;
    let t = ""; for (const m of v.content.matchAll(/"((?:[^"\\]|\\.)*)"|counter\(\s*([\w-]+)\s*(?:,\s*([\w-]+))?\s*\)/g)) t += m[2] ? ecrire(C.get(m[2]) ?? 1, m[3] ?? "decimal") : m[1].replace(/\\([0-9a-f]{1,6}) ?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
    if (!t.trim()) continue;
    const e = document.createElement("span"), i = parseFloat(s.textIndent); e.textContent = t.replace(/\t/g, "").trimEnd(); e.style.cssText = `color:${v.color};font-family:${/symbol|wingdings/i.test(v.fontFamily) ? "calibri" : v.fontFamily === s.fontFamily && p.querySelector("span") ? getComputedStyle(p.querySelector("span")!).fontFamily : v.fontFamily};font-size:${v.fontSize === s.fontSize && p.querySelector("span") ? getComputedStyle(p.querySelector("span")!).fontSize : v.fontSize};font-weight:${v.fontWeight};font-style:${v.fontStyle};display:inline-block;text-indent:0;min-width:${i < 0 ? -i : 18}px;white-space:pre;`; faits.push([p, e]);
  }
  for (const [p, e] of faits) { p.prepend(e); p.dataset.puce = "1"; p.style.listStyleType = "none"; }
}

/** Ce que la bibliothèque d'affichage laisse de côté : rangées colorées des tableaux, espacement des listes, images calées sur la page. */
async function completer(racine: HTMLElement, f: Blob) {
  for (const t of racine.querySelectorAll<HTMLTableElement>("table.docx, table[class*='docx_']")) {
    const R = [...t.rows], c = t.classList; if (R.some((r) => /row/.test(r.className))) continue; let n = 0;
    R.forEach((r, i) => { if (!i && c.contains("first-row")) r.classList.add("first-row"); else if (i === R.length - 1 && c.contains("last-row")) r.classList.add("last-row"); else r.classList.add(n++ % 2 ? "even-row" : "odd-row"); const D = [...r.cells]; if (c.contains("first-col")) D[0]?.classList.add("first-col"); if (c.contains("last-col")) D[D.length - 1]?.classList.add("last-col"); D.slice(c.contains("first-col") ? 1 : 0).forEach((d, j) => d.classList.add(j % 2 ? "even-col" : "odd-col")); });
  }
  const z = await (await import("jszip")).default.loadAsync(f), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", xml = async (n: string) => { const s = await z.file(n)?.async("string"); return s ? new DOMParser().parseFromString(s, "application/xml") : null; };
  const st = await xml("word/styles.xml"), serre = new Map<string, boolean>();
  if (st) { const S = new Map([...st.getElementsByTagNameNS(W, "style")].map((e) => [e.getAttributeNS(W, "styleId") ?? "", e])); const est = (id: string, p = 0): boolean => { const e = S.get(id); if (!e || p > 9) return false; const c = e.getElementsByTagNameNS(W, "contextualSpacing")[0]; if (c) return !["0", "false"].includes(c.getAttributeNS(W, "val") ?? ""); const b = e.getElementsByTagNameNS(W, "basedOn")[0]?.getAttributeNS(W, "val"); return b ? est(b, p + 1) : false; }; for (const id of S.keys()) serre.set(`docx_${id.replace(/[ .]+/g, "-").replace(/[&]+/g, "and").toLowerCase()}`, est(id)); }
  for (const p of racine.querySelectorAll<HTMLElement>("p")) { const c = [...p.classList].find((x) => serre.get(x)), v = p.nextElementSibling; if (c && v?.tagName === "P" && v.classList.contains(c)) { p.style.marginBottom = "0"; (v as HTMLElement).style.marginTop = "0"; } }
  for (const n of Object.keys(z.files).filter((x) => /^word\/(header\d*|footer\d*|document)\.xml$/.test(x))) {
    const d = await xml(n); for (const a of d?.getElementsByTagName("wp:anchor") ?? []) {
      const pos = (t: string) => { const e = a.getElementsByTagName(t)[0]; return e?.getAttribute("relativeFrom") === "page" ? +(e.getElementsByTagName("wp:posOffset")[0]?.textContent ?? NaN) / 9525 : NaN; }, x = pos("wp:positionH"), y = pos("wp:positionV"), e = a.getElementsByTagName("wp:extent")[0]; if (!e || (isNaN(x) && isNaN(y))) continue;
      const w = +e.getAttribute("cx")! / 9525, h = +e.getAttribute("cy")! / 9525;
      for (const i of racine.querySelectorAll<HTMLElement>(n.includes("header") ? "header img" : n.includes("footer") ? "footer img" : "article img")) { const r = i.getBoundingClientRect(), s = i.closest("section")?.getBoundingClientRect(); if (!s || i.dataset.cale || Math.abs(r.width - w) > 2 || Math.abs(r.height - h) > 2) continue; i.dataset.cale = "1"; i.style.position = "relative"; if (!isNaN(x)) i.style.left = `${s.left + x - r.left}px`; if (!isNaN(y)) i.style.top = `${s.top + y - r.top}px`; }
    }
  }
}

/** Les tabulations « de position » de Word (en-têtes, dates à droite) deviennent des tabulations ordinaires, que l'affichage sait caler. */
async function ordonner(f: Blob): Promise<Blob> {
  const z = await (await import("jszip")).default.loadAsync(f), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"; let change = false, large = 9026;
  for (const n of ["word/document.xml", ...Object.keys(z.files).filter((x) => /^word\/(header|footer)\d*\.xml$/.test(x))]) {
    const s = await z.file(n)?.async("string"); if (!s) continue; const T = /<w:pgSz[^>]*w:w="(\d+)"/.exec(s), g = /<w:pgMar[^>]*w:left="(\d+)"/.exec(s), dr = /<w:pgMar[^>]*w:right="(\d+)"/.exec(s); if (T && g && dr) large = +T[1] - +g[1] - +dr[1]; if (!s.includes("<w:ptab")) continue;
    const d = new DOMParser().parseFromString(s, "application/xml"), cree = (t: string, a: Record<string, string> = {}) => { const e = d.createElementNS(W, `w:${t}`); for (const k in a) e.setAttributeNS(W, `w:${k}`, a[k]); return e; };
    for (const t of [...d.getElementsByTagNameNS(W, "ptab")]) { let p: Element | null = t; while (p && p.localName !== "p") p = p.parentElement; if (!p) continue; const al = t.getAttributeNS(W, "alignment") ?? "left"; let pr = [...p.children].find((x) => x.localName === "pPr"); if (!pr) { pr = cree("pPr"); p.prepend(pr); } let tb = [...pr.children].find((x) => x.localName === "tabs"); if (!tb) { tb = cree("tabs"); const av = [...pr.children].find((x) => ["pStyle", "keepNext", "keepLines", "numPr", "pBdr", "shd"].includes(x.localName)); if (av) av.after(tb); else pr.prepend(tb); } tb.append(cree("tab", { val: al, pos: String(al === "right" ? large : al === "center" ? Math.round(large / 2) : 0), leader: t.getAttributeNS(W, "leader") ?? "none" })); t.replaceWith(cree("tab")); }
    z.file(n, new XMLSerializer().serializeToString(d)); change = true;
  }
  return change ? z.generateAsync({ type: "blob" }) : f;
}

export type Apercu = { racine: HTMLElement; retirer: () => void };
/** Affiche le .docx hors écran, avec les polices embarquées. */
export async function afficher(f0: Blob): Promise<Apercu> {
  const f = await ordonner(f0);
  const { renderAsync } = await import("docx-preview"), racine = document.createElement("div"), corps = document.createElement("div"), style = document.createElement("div");
  racine.style.cssText = "position:absolute;left:-30000px;top:0;width:2400px;contain:layout style;color:#000;background:#fff;font-size:16px;line-height:normal;letter-spacing:normal;"; racine.append(style, corps); document.body.append(racine);
  const retirer = () => racine.remove();
  const vrai = window.setTimeout, retard: (() => void)[] = [];
  try {
    // La bibliothèque cale les tabulations une demi-seconde plus tard : on attend plutôt que les polices soient là.
    window.setTimeout = ((g: () => void, ms?: number, ...a: unknown[]) => (ms === 500 && typeof g === "function" ? (retard.push(g), 0) : vrai(g, ms, ...a))) as typeof window.setTimeout;
    await renderAsync(f, corps, style, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: false, ignoreFonts: true, experimental: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, useBase64URL: true });
    const regles = document.createElement("style"); regles.textContent = `[data-puce]::before{content:none!important}.docx-wrapper{padding:0!important;display:block!important;background:none!important}.docx-wrapper>section.docx{box-shadow:none!important;margin:0 0 40px!important;overflow:visible!important}.docx p,.docx span{hyphens:manual!important}`; racine.append(regles);
    await Promise.all([...racine.querySelectorAll("img")].map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 4000); }))));
    window.setTimeout = vrai; await completer(corps, f); puces(racine); await preparer(corps); retard.forEach((g) => g()); return { racine: corps, retirer };
  } catch (e) { window.setTimeout = vrai; retirer(); throw e; }
}
export async function wordEnPdf(f: File, uneFois = false) {
  const a = await afficher(f);
  try {
    const F: Feuille[] = [];
    for (const s of a.racine.querySelectorAll<HTMLElement>("section.docx")) {
      const c = getComputedStyle(s), r = s.getBoundingClientRect(), h = parseFloat(s.style.minHeight) ? parseFloat(c.minHeight) : r.height, art = [...s.children].find((x) => x.tagName === "ARTICLE") as HTMLElement | undefined, en = s.querySelector<HTMLElement>(":scope > header"), pi = s.querySelector<HTMLElement>(":scope > footer"); if (!art) continue;
      const haut = art.getBoundingClientRect().top - r.top, bas = Math.max(parseFloat(c.paddingBottom) || 0, pi ? pi.getBoundingClientRect().height + 10 : 0); art.dataset.gauche = String(art.getBoundingClientRect().left - r.left);
      if (en) en.dataset.y = String(en.getBoundingClientRect().top - r.top); if (pi) pi.dataset.b = String(Math.max(12, (parseFloat(c.paddingBottom) || 40) - Math.max(0, pi.getBoundingClientRect().height - 24)) * 0.6);
      // Une page Word à peine trop longue reste sur une page : les polices de remplacement ont les mêmes largeurs, mais pas toujours le même interligne.
      const trop = art.getBoundingClientRect().height - (h - haut - bas); F.push({ el: art, l: r.width, h, haut, bas: trop > 0 && trop < 48 ? Math.max(8, bas - trop) : bas, entete: en, pied: pi, uneFois });
    }
    if (!F.length) throw new Error("vide"); return await enPdf(F, { titre: f.name.replace(/\.docx?$/i, "") });
  } finally { a.retirer(); }
}
