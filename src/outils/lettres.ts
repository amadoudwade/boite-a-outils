/* Écrit un montant en toutes lettres, comme sur une facture ou un chèque. */
const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"], D = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
/** « fin » : rien ne suit dans le nom du nombre, donc « vingts » et « cents » prennent leur s. */
function cent(n: number, fin: boolean): string {
  const c = Math.floor(n / 100), r = n % 100, d = Math.floor(r / 10); let s = "";
  if (r < 20) s = r ? U[r] : ""; else { const u = d === 7 || d === 9 ? r - d * 10 + 10 : r % 10; s = D[d] + (u === 0 ? (d === 8 && fin ? "s" : "") : (u === 1 || u === 11) && d < 8 ? ` et ${U[u]}` : `-${U[u]}`); }
  return [c > 1 ? U[c] : "", c ? (c > 1 && !r && fin ? "cents" : "cent") : "", s].filter(Boolean).join(" ");
}
export function enFrancais(n: number): string {
  if (n === 0) return U[0]; const M = Math.floor(n / 1e9), m = Math.floor((n % 1e9) / 1e6), k = Math.floor((n % 1e6) / 1000), r = n % 1000;
  return [M && `${enFrancais(M)} milliard${M > 1 ? "s" : ""}`, m && `${cent(m, true)} million${m > 1 ? "s" : ""}`, k && (k > 1 ? `${cent(k, false)} mille` : "mille"), r && cent(r, true)].filter(Boolean).join(" ");
}
const E = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], T = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const hund = (n: number): string => { const c = Math.floor(n / 100), r = n % 100, s = r < 20 ? (r ? E[r] : "") : T[Math.floor(r / 10)] + (r % 10 ? `-${E[r % 10]}` : ""); return [c ? `${E[c]} hundred` : "", c && s ? "and" : "", s].filter(Boolean).join(" "); };
export function enAnglais(n: number): string { if (n === 0) return E[0]; const P: [number, string][] = [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]], o: string[] = []; for (const [v, w] of P) { const q = Math.floor(n / v); if (q) o.push(`${q > 999 ? enAnglais(q) : hund(q)} ${w}`); n %= v; } if (n) o.push(o.length && n < 100 ? `and ${hund(n)}` : hund(n)); return o.join(" "); }

export type Devise = "XOF" | "EUR" | "USD";
const nomsFr: Record<Devise, [string, string, string]> = { XOF: ["franc CFA", "francs CFA", ""], EUR: ["euro", "euros", "centime"], USD: ["dollar", "dollars", "cent"] }, nomsEn: Record<Devise, [string, string, string]> = { XOF: ["CFA franc", "CFA francs", ""], EUR: ["euro", "euros", "cent"], USD: ["dollar", "dollars", "cent"] };
export function somme(x: number, d: Devise, fr: boolean): string {
  const dec = d === "XOF" ? 0 : 2, t = Math.round(Math.abs(x) * 10 ** dec), n = dec ? Math.floor(t / 100) : t, c = dec ? t % 100 : 0, [un, pl, ct] = (fr ? nomsFr : nomsEn)[d];
  if (!fr) return `${enAnglais(n)} ${n === 1 ? un : pl}${c ? ` and ${enAnglais(c)} ${ct}${c > 1 ? "s" : ""}` : ""}`;
  const de = n >= 1e6 && n % 1e6 === 0 ? (/^[aeiouyh]/.test(pl) ? "d'" : "de ") : ""; return `${enFrancais(n)} ${de}${n < 2 ? un : pl}${c ? ` et ${enFrancais(c)} ${ct}${c > 1 ? "s" : ""}` : ""}`;
}
