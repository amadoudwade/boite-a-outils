/* Un PDF coupé a perdu sa table, écrite à la fin du fichier. On relit tout le fichier, on garde chaque morceau complet, et on refait la table.
   « aplat » : on refait aussi la liste des pages, quand elle est perdue ou incomplète. */
const lettres = (o: Uint8Array) => { let s = ""; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return s; };
const octets = (s: string) => { const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i) & 255; return o; };
async function gonfler(s: string): Promise<string> {
  const L = new Blob([octets(s) as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate")).getReader(), M: string[] = [];
  try { for (;;) { const { done, value } = await L.read(); if (done) break; M.push(lettres(value)); } } catch { /* fin perdue : on garde le début */ } return M.join("");
}
export type Morceaux = Map<number, string>;
/** Tous les objets entiers du fichier, y compris ceux rangés dans des paquets compressés. Rien si le fichier est chiffré. */
export async function morceaux(source: Uint8Array): Promise<Morceaux | null> {
  const s = lettres(source), O: Morceaux = new Map(), paquets: string[] = [], re = /(\d+)[ \t\r\n]+(\d+)[ \t\r\n]+obj\b/g; let m: RegExpExecArray | null;
  if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(s)) return null;
  while ((m = re.exec(s))) {
    const a = re.lastIndex, fin = s.indexOf("endobj", a), flux = s.slice(a, fin < 0 ? undefined : fin).search(/>>\s*stream\r?\n/); let z = fin;
    if (flux >= 0) { const f = s.indexOf("endstream", a + flux); if (f < 0) { // le dernier morceau, coupé en route : on garde ce qui en reste
        const c = s.slice(a).trimStart(), i = /stream\r?\n/.exec(c)!, d = c.slice(i.index + i[0].length); O.set(+m[1], `${c.slice(0, i.index).replace(/\/Length\s+\d+(\s+\d+\s+R)?/, `/Length ${d.length}`)}stream\n${d}\nendstream`); break; }
      z = s.indexOf("endobj", f); if (z < 0 || z - f > 40) z = f + 9; }
    if (z < 0) continue; const corps = s.slice(a, z).trim(); re.lastIndex = z;
    const tete = flux >= 0 ? corps.slice(0, corps.indexOf("stream")) : corps; if (/\/Type\s*\/XRef\b/.test(tete)) continue; if (/\/Type\s*\/ObjStm\b/.test(tete)) { paquets.push(corps); continue; } O.set(+m[1], corps);
  }
  for (const p of paquets) {
    const d = /stream\r?\n/.exec(p)!, i = d.index + d[0].length, tete = p.slice(0, d.index), n = +(/\/N\s+(\d+)/.exec(tete)?.[1] ?? 0), un = +(/\/First\s+(\d+)/.exec(tete)?.[1] ?? 0), brut = p.slice(i, p.lastIndexOf("endstream")), t = /FlateDecode/.test(tete) ? await gonfler(brut) : brut, N = t.slice(0, un).trim().split(/\s+/).map(Number);
    for (let k = 0; k < n; k++) { const a = N[2 * k + 1], z = k + 1 < n ? N[2 * k + 3] : t.length - un, c = t.slice(un + a, un + z).trim(); if (c && Number.isFinite(N[2 * k]) && !O.has(N[2 * k]) && (k + 1 < n || !/^<</.test(c) || c.endsWith(">>"))) O.set(N[2 * k], c); }
  }
  return O;
}
export function rebatir(M: Morceaux, aplat: boolean): Uint8Array | null {
  const O = new Map(M), type = (c: string, t: string) => !/^\s*\d/.test(c) && new RegExp(`/Type\\s*/${t}(?![A-Za-z])`).test(c.split(/\bstream\r?\n/)[0]); let racine = [...O].find(([, c]) => type(c, "Catalog"))?.[0];
  if (aplat) {
    const P = [...O].filter(([, c]) => type(c, "Page")).map(([n]) => n); if (!P.length) return null; const max = Math.max(...O.keys()), pages = max + 1; racine = max + 2;
    // Une page peut hériter son format de la liste perdue : on prend celui d'une autre page, sinon l'A4.
    const format = [...O.values()].map((c) => /\/MediaBox\s*\[[^\]]*\]/.exec(c)?.[0]).find(Boolean) ?? "/MediaBox [0 0 595.28 841.89]";
    for (const n of P) { let c = O.get(n)!.replace(/\/Parent\s+\d+\s+\d+\s+R/, ""); const i = c.indexOf("<<") + 2; c = `${c.slice(0, i)} /Parent ${pages} 0 R ${/\/MediaBox/.test(c) ? "" : format} ${c.slice(i)}`; O.set(n, c); }
    O.set(pages, `<< /Type /Pages /Count ${P.length} /Kids [${P.map((n) => `${n} 0 R`).join(" ")}] >>`); O.set(racine, `<< /Type /Catalog /Pages ${pages} 0 R >>`);
  }
  if (racine === undefined) return null; const N = [...O.keys()].sort((a, b) => a - b), T: string[] = ["%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n"], place = new Map<number, number>(); let q = T[0].length;
  for (const n of N) { const x = `${n} 0 obj\n${O.get(n)}\nendobj\n`; place.set(n, q); T.push(x); q += x.length; }
  const taille = N[N.length - 1] + 1; let table = `xref\n0 ${taille}\n0000000000 65535 f \n`; for (let i = 1; i < taille; i++) table += place.has(i) ? `${String(place.get(i)).padStart(10, "0")} 00000 n \n` : "0000000000 65535 f \n";
  return octets(`${T.join("")}${table}trailer\n<< /Size ${taille} /Root ${racine} 0 R >>\nstartxref\n${q}\n%%EOF\n`);
}
