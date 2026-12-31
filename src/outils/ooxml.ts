/* Ce que Word, Excel et PowerPoint ont en commun : une archive de fichiers XML, reliés entre eux, et un thème de couleurs. */
import type JSZip from "jszip";

export const attr = (e: Element | null | undefined, n: string) => (e ? (e.getAttribute(n) ?? [...e.attributes].find((a) => a.localName === n)?.value ?? null) : null);
export const enfants = (e: Element | null | undefined, n?: string) => (e ? [...e.children].filter((x) => !n || x.localName === n) : []);
export const enfant = (e: Element | null | undefined, ...chemin: string[]): Element | null => { let r: Element | null = e ?? null; for (const n of chemin) r = enfants(r, n)[0] ?? null; return r; };
export const tous = (e: Element | Document | null | undefined, n: string) => (e ? [...e.getElementsByTagNameNS("*", n)] : []);
export const vrai = (v: string | null, defaut = false) => (v === null ? defaut : !["0", "false", "off"].includes(v));
export const echap = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export class Archive {
  private vus = new Map<string, Promise<Document | null>>();
  constructor(readonly z: JSZip) {}
  static async ouvrir(f: Blob) { return new Archive(await (await import("jszip")).default.loadAsync(f)); }
  xml(n: string) { if (!this.vus.has(n)) this.vus.set(n, (async () => { const s = await this.z.file(n)?.async("string"); if (!s) return null; const d = new DOMParser().parseFromString(s, "application/xml"); return d.getElementsByTagName("parsererror").length ? null : d; })()); return this.vus.get(n)!; }
  /** Les liens d'un fichier vers les autres : identifiant, puis chemin complet. */
  async liens(n: string) {
    const i = n.lastIndexOf("/"), dossier = n.slice(0, i + 1), d = await this.xml(`${dossier}_rels/${n.slice(i + 1)}.rels`), R = new Map<string, { cible: string; genre: string }>();
    for (const r of tous(d, "Relationship")) { const c = r.getAttribute("Target") ?? "", P: string[] = []; if (r.getAttribute("TargetMode") !== "External") for (const x of (c.startsWith("/") ? c.slice(1) : dossier + c).split("/")) if (x === "..") P.pop(); else if (x && x !== ".") P.push(x); R.set(r.getAttribute("Id") ?? "", { cible: P.join("/") || c, genre: (r.getAttribute("Type") ?? "").split("/").pop()! }); }
    return R;
  }
  /** Une image de l'archive, si le navigateur sait la lire. */
  async image(n: string): Promise<string | null> { const t = ({ png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", bmp: "bmp", webp: "webp", svg: "svg+xml" } as Record<string, string>)[n.split(".").pop()!.toLowerCase()], o = t && (await this.z.file(n)?.async("base64")); return o ? `data:image/${t};base64,${o}` : null; }
}

export type Couleur = { r: number; v: number; b: number; a: number };
export const hexa = (h: string): Couleur => { const s = h.replace("#", "").padStart(6, "0").slice(-6); return { r: parseInt(s.slice(0, 2), 16), v: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), a: 1 }; };
export const css = (c: Couleur) => `rgba(${Math.round(c.r)},${Math.round(c.v)},${Math.round(c.b)},${+c.a.toFixed(3)})`;
const versTsl = ({ r, v, b }: Couleur) => { const R = r / 255, V = v / 255, B = b / 255, M = Math.max(R, V, B), m = Math.min(R, V, B), l = (M + m) / 2, d = M - m; if (!d) return { t: 0, s: 0, l }; return { t: (M === R ? ((V - B) / d + 6) % 6 : M === V ? (B - R) / d + 2 : (R - V) / d + 4) / 6, s: d / (1 - Math.abs(2 * l - 1)), l }; };
const deTsl = (t: number, s: number, l: number, a: number): Couleur => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((t * 6) % 2) - 1)), m = l - c / 2, [r, v, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(t * 6) % 6]; return { r: (r + m) * 255, v: (v + m) * 255, b: (b + m) * 255, a }; };
/** Change la clarté : multipliée par « m », puis augmentée de « p ». */
export const clarte = (c: Couleur, m: number, p = 0): Couleur => { const h = versTsl(c); return deTsl(h.t, h.s, Math.min(1, Math.max(0, h.l * m + p)), c.a); };
/** La nuance d'Excel : négative vers le noir, positive vers le blanc. */
export const nuance = (c: Couleur, t: number) => (t < 0 ? clarte(c, 1 + t) : clarte(c, 1 - t, t));
const lineaire = (x: number) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, courbe = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), melange = (c: Couleur, f: (v: number) => number): Couleur => ({ r: courbe(f(lineaire(c.r))), v: courbe(f(lineaire(c.v))), b: courbe(f(lineaire(c.b))), a: c.a });
const predef: Record<string, string> = { black: "000000", white: "FFFFFF", red: "FF0000", green: "008000", blue: "0000FF", yellow: "FFFF00", gray: "808080", orange: "FFA500", darkBlue: "00008B", lightGray: "D3D3D3" };
/** Une couleur de dessin (PowerPoint, graphiques) : écrite en clair ou prise dans le thème, puis éclaircie ou assombrie. */
export function couleurTheme(e: Element | null | undefined, cherche: (nom: string) => Couleur | null, base?: Couleur | null): Couleur | null {
  if (!e) return null; const c = ["srgbClr", "schemeClr", "sysClr", "prstClr"].includes(e.localName) ? e : enfants(e).find((x) => /Clr$/.test(x.localName)); if (!c) return null; const v = attr(c, "val") ?? "";
  let r: Couleur | null = c.localName === "srgbClr" ? hexa(v) : c.localName === "sysClr" ? hexa(attr(c, "lastClr") ?? "000000") : c.localName === "prstClr" ? hexa(predef[v] ?? "000000") : v === "phClr" ? (base ?? null) : cherche(v); if (!r) return null; r = { ...r };
  for (const m of enfants(c)) { const n = +(attr(m, "val") ?? 100000) / 100000; if (m.localName === "lumMod") r = clarte(r, n); else if (m.localName === "lumOff") r = clarte(r, 1, n); else if (m.localName === "shade") r = melange(r, (x) => x * n); else if (m.localName === "tint") r = melange(r, (x) => x * n + 1 - n); else if (m.localName === "alpha") r.a = n; }
  return r;
}
export const theme = (d: Document | null) => { const T: Record<string, Couleur> = {}; for (const e of enfants(tous(d, "clrScheme")[0])) { const c = e.firstElementChild; T[e.localName] = hexa(attr(c, "lastClr") ?? attr(c, "val") ?? "000000"); } return T; };
