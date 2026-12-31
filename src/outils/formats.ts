/* Les formats de nombre d'Excel : « # ##0,00 », dates, pourcentages. Le résultat suit la langue de la page. */
import type { Langue } from "@/data/langue";

export const integres = (fr: boolean): Record<number, string> => ({ 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00", 14: fr ? "dd/mm/yyyy" : "m/d/yyyy", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: fr ? "dd/mm/yyyy hh:mm" : "m/d/yyyy h:mm", 37: "#,##0;-#,##0", 38: "#,##0;[Red]-#,##0", 39: "#,##0.00;-#,##0.00", 40: "#,##0.00;[Red]-#,##0.00", 41: "#,##0", 42: "#,##0", 43: "#,##0.00", 44: "#,##0.00", 45: "mm:ss", 46: "[h]:mm:ss", 47: "mm:ss.0", 49: "@" });
const couleurs: Record<string, string> = { red: "#ff0000", rouge: "#ff0000", blue: "#0000ff", bleu: "#0000ff", green: "#00b050", vert: "#00b050", black: "#000000", noir: "#000000", white: "#ffffff", yellow: "#ffff00", magenta: "#ff00ff", cyan: "#00ffff" };
/** Une date d'Excel, comptée en jours depuis 1900 (ou 1904). */
export const dateExcel = (n: number, de1904 = false) => new Date(Math.round((n + (de1904 ? 1462 : n < 60 ? 1 : 0) - 25569) * 86400000));

function general(n: number, fr: boolean) { if (!Number.isFinite(n)) return String(n); const a = Math.abs(n); let s = a !== 0 && (a >= 1e11 || a < 1e-9) ? n.toExponential(5).replace(/\.?0+e/, "e").replace("e", "E") : String(+n.toPrecision(11)); if (/e/.test(s)) s = n.toFixed(10).replace(/0+$/, ""); return fr ? s.replace(".", ",") : s; }
function morceaux(f: string) { const R: string[] = []; let c = "", q = false; for (let i = 0; i < f.length; i++) { if (f[i] === '"') q = !q; if (f[i] === "\\" && !q) { c += f[i] + (f[++i] ?? ""); continue; } if (f[i] === ";" && !q) { R.push(c); c = ""; } else c += f[i]; } return [...R, c]; }
type Jeton = { g: "lit" | "code"; t: string };
const jetons = (f: string): Jeton[] => { const J: Jeton[] = []; for (const m of f.matchAll(/"([^"]*)"|\\(.)|_(.)|\*(.)|\[\$([^\]-]*)[^\]]*\]|\[(h+|m+|s+)\]|\[[^\]]*\]|(AM\/PM|A\/P|General|Standard|y+|m+|d+|h+|s+(?:\.0+)?|E[+-]0+|[#0?][#0?,. ]*[#0?]|[#0?]|[.,%@/])|([\s\S])/gi)) { if (m[1] !== undefined) J.push({ g: "lit", t: m[1] }); else if (m[2] !== undefined) J.push({ g: "lit", t: m[2] }); else if (m[3] !== undefined) J.push({ g: "lit", t: " " }); else if (m[5] !== undefined) J.push({ g: "lit", t: m[5] }); else if (m[6] !== undefined) J.push({ g: "code", t: `[${m[6]}]` }); else if (m[7] !== undefined) J.push({ g: "code", t: m[7] }); else if (m[8] !== undefined) J.push({ g: "lit", t: m[8] }); } return J; };

export function formater(v: number | string, format: string | undefined, langue: Langue, de1904 = false): { t: string; k?: string } {
  const fr = langue === "fr", S = morceaux(format ?? "General"); if (typeof v === "string") { const f = S.length > 3 ? S[3] : S.length === 1 && S[0].includes("@") ? S[0] : ""; return { t: f ? jetons(f).map((j) => (j.t === "@" ? v : j.g === "lit" ? j.t : "")).join("") : v }; }
  const cond = (s: string) => /\[(<=|>=|<>|<|>|=)(-?[\d.]+)\]/.exec(s); let f = S[0], n = v;
  if (S.some(cond)) { f = S.find((s) => { const c = cond(s); if (!c) return true; const x = +c[2]; return { "<": v < x, ">": v > x, "<=": v <= x, ">=": v >= x, "=": v === x, "<>": v !== x }[c[1]]; }) ?? S[S.length - 1]; n = Math.abs(v); if (v < 0) f = `-${f}`; }
  else if (v < 0 && S.length > 1) { f = S[1]; n = -v; } else if (v === 0 && S.length > 2) f = S[2];
  const kc = /\[(red|rouge|blue|bleu|green|vert|black|noir|white|yellow|magenta|cyan)\]/i.exec(f), k = kc ? couleurs[kc[1].toLowerCase()] : undefined; if (!f) return { t: "" };
  const J = jetons(f), code = (r: RegExp) => J.some((j) => j.g === "code" && r.test(j.t));
  if (code(/^(y+|d+|h+|s+(\.0+)?|\[[hms]+\]|m{3,})$/i) || (code(/^m+$/i) && !code(/[0#?]/))) {
    const d = dateExcel(n, de1904), h24 = d.getUTCHours(), douze = code(/^(AM\/PM|A\/P)$/i), p = (x: number, l: number) => String(x).padStart(l, "0"), nom = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(fr ? "fr-FR" : "en-GB", { ...o, timeZone: "UTC" }).format(d); let avantH = false;
    return { k, t: J.map((j, i) => {
      if (j.g === "lit") return j.t; const c = j.t.toLowerCase(), l = j.t.length;
      if (/^y/.test(c)) return l > 2 ? String(d.getUTCFullYear()) : p(d.getUTCFullYear() % 100, 2); if (/^d/.test(c)) return l > 3 ? nom({ weekday: "long" }) : l === 3 ? nom({ weekday: "short" }) : p(d.getUTCDate(), l);
      if (/^\[h/.test(c)) { avantH = true; return p(Math.floor(n * 24 + 1e-9), l - 2); } if (/^\[m/.test(c)) return String(Math.floor(n * 1440 + 1e-9)); if (/^\[s/.test(c)) return String(Math.round(n * 86400));
      if (/^h/.test(c)) { avantH = true; return p(douze ? h24 % 12 || 12 : h24, l); } if (/^s/.test(c)) { avantH = false; return p(d.getUTCSeconds(), Math.min(2, c.replace(/\..*/, "").length)); }
      if (/^m/.test(c)) { const s = J.slice(i + 1).find((x) => x.g === "code"); if (l < 3 && (avantH || (s && /^s/i.test(s.t)))) { avantH = false; return p(d.getUTCMinutes(), l); } return l >= 4 ? nom({ month: "long" }) : l === 3 ? nom({ month: "short" }) : p(d.getUTCMonth() + 1, l); }
      if (/^a/.test(c)) return h24 < 12 ? "AM" : "PM"; return j.t; }).join("") };
  }
  if (code(/^(General|Standard)$/i)) return { k, t: (v < 0 && S.length < 2 ? "-" : "") + J.map((j) => (/^(General|Standard)$/i.test(j.t) && j.g === "code" ? general(Math.abs(n), fr) : j.g === "lit" ? j.t : "")).join("") };
  const nums = J.filter((j) => j.g === "code" && /[#0?]/.test(j.t) && !/^E/i.test(j.t)); if (!nums.length) return { k, t: J.map((j) => (j.t === "@" ? general(n, fr) : j.g === "lit" || j.t === "%" ? j.t : "")).join("") };
  if (code(/^\/$/) && nums.length > 1) return { k, t: general(n, fr) }; // les fractions s'écrivent en décimales
  let modele = nums.map((j) => j.t).join(""), x = Math.abs(n); if (code(/^%$/)) x *= 100; const fin = /,+$/.exec(modele.trim()) ?? null; if (fin) { x /= 1000 ** fin[0].length; modele = modele.replace(/,+\s*$/, ""); }
  const exp = J.find((j) => /^E/i.test(j.t)), [ent, dec = ""] = modele.split("."), max = (dec.match(/[#0?]/g) ?? []).length, min = (dec.match(/0/g) ?? []).length, zeros = (ent.match(/0/g) ?? []).length; let suffixe = "";
  if (exp) { const e = x ? Math.floor(Math.log10(x)) : 0; x /= 10 ** e; suffixe = `E${e < 0 ? "-" : "+"}${String(Math.abs(e)).padStart(2, "0")}`; }
  let [a, b = ""] = (Math.round(+(x * 10 ** max).toPrecision(15)) / 10 ** max).toFixed(max).split("."); while (b.length > min && b.endsWith("0")) b = b.slice(0, -1); a = a === "0" && !zeros ? "" : a.padStart(zeros, "0"); if (/,/.test(ent) || /[#0] [#0]/.test(ent)) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, fr ? "\u00a0" : ",");
  const ecrit = a + (b ? (fr ? "," : ".") + b : "") + suffixe; let pose = false; const zero = !/[1-9]/.test(a + b);
  return { k, t: (v < 0 && S.length < 2 && !zero ? "-" : "") + J.map((j) => { if (j.g === "lit") return j.t; if (j.t === "%") return fr ? "\u00a0%" : "%"; if (/[#0?]/.test(j.t) && !/^E/i.test(j.t)) { if (pose) return ""; pose = true; return ecrit; } return ""; }).join("").replace(/\u00a0{2,}%/g, "\u00a0%").replace(/ \u00a0%/g, "\u00a0%") };
}
