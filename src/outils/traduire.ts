/* Traduire sur l'appareil, avec le moteur de Firefox (Bergamot). Ce fichier prépare les phrases, protège ce qui ne se traduit pas, et vérifie les nombres. */
import { base } from "./pagePdf";

export type Sens = "fr-en" | "en-fr";
/** Un bout de phrase et le style qu'il portait (un numéro). */
export type Bout = { t: string; s: number };
export type Doute = { avant: string; apres: string };

/** Ces mots seuls dans une case ou un titre n'ont pas de phrase autour d'eux : le moteur se tromperait. */
const LEXIQUE: Record<Sens, Record<string, string>> = {
  "fr-en": Object.fromEntries("note de service=internal memo|ordre du jour=agenda|compte rendu=minutes|compte-rendu=minutes|procès-verbal=minutes|devis=quotation|facture=invoice|facture proforma=proforma invoice|proforma=proforma|bon de commande=purchase order|bon de livraison=delivery note|bordereau=slip|désignation=description|libellé=description|objet=subject|pièces jointes=attachments|ampliation=copies to|montant=amount|montant ht=amount excl. tax|montant ttc=amount incl. tax|total ht=total excl. tax|total ttc=total incl. tax|prix unitaire=unit price|prix unitaire ht=unit price excl. tax|pu=unit price|p.u.=unit price|pu ht=unit price excl. tax|qté=qty|quantité=quantity|unité=unit|tva=VAT|remise=discount|acompte=deposit|solde=balance|reste à payer=balance due|échéance=due date|prénom=first name|nom=last name|nom et prénom=full name|prénom et nom=full name|adresse=address|téléphone=phone|courriel=email|e-mail=email|fonction=position|poste=position|service=department|effectif=headcount|matricule=staff no.|oui=yes|non=no|à faire=to do|en cours=in progress|fait=done|terminé=completed|en retard=late|annulé=cancelled|validé=approved|sommaire=contents|table des matières=table of contents|annexe=appendix|annexes=appendices|signature=signature|lu et approuvé=read and approved|date=date|janvier=January|février=February|mars=March|avril=April|mai=May|juin=June|juillet=July|août=August|septembre=September|octobre=October|novembre=November|décembre=December|lundi=Monday|mardi=Tuesday|mercredi=Wednesday|jeudi=Thursday|vendredi=Friday|samedi=Saturday|dimanche=Sunday|chantier=site|réf.=ref.|référence=reference|stock=stock|recettes=income|dépenses=expenses|trésorerie=cash".split("|").map((x) => x.split("=") as [string, string])),
  "en-fr": Object.fromEntries("agenda=ordre du jour|minutes=compte rendu|quotation=devis|quote=devis|invoice=facture|proforma invoice=facture proforma|purchase order=bon de commande|delivery note=bon de livraison|description=désignation|item=article|items=articles|subject=objet|attachments=pièces jointes|amount=montant|amount due=montant dû|unit price=prix unitaire|qty=qté|quantity=quantité|unit=unité|vat=TVA|discount=remise|deposit=acompte|balance=solde|balance due=reste à payer|due date=échéance|first name=prénom|last name=nom|surname=nom|full name=nom et prénom|name=nom|address=adresse|phone=téléphone|email=e-mail|position=fonction|department=service|headcount=effectif|yes=oui|no=non|to do=à faire|in progress=en cours|done=fait|completed=terminé|late=en retard|overdue=en retard|cancelled=annulé|approved=validé|pending=en attente|contents=sommaire|table of contents=table des matières|appendix=annexe|signature=signature|date=date|terms and conditions=conditions générales|january=janvier|february=février|march=mars|april=avril|may=mai|june=juin|july=juillet|august=août|september=septembre|october=octobre|november=novembre|december=décembre|monday=lundi|tuesday=mardi|wednesday=mercredi|thursday=jeudi|friday=vendredi|saturday=samedi|sunday=dimanche|site=chantier|ref.=réf.|reference=référence|income=recettes|expenses=dépenses|cash=trésorerie|status=statut|total=total|subtotal=sous-total|tax=taxe".split("|").map((x) => x.split("=") as [string, string])),
};
/** Adresses, liens et références : recopiés à la lettre. */
const INTACT = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/|www\.)[^\s<>"»)]+[^\s<>"».,;:!?)]|\b[\w-]+\.(?:com|sn|fr|org|net|io|dev|gouv|eu|co)\b(?:\/[^\s<>"».,;)]*)?|(?<![\p{L}\d])(?=[\p{L}\d/_.-]*\d)(?=[\p{L}\d/_.-]*\p{Lu})[\p{L}\d]+(?:[-/_.][\p{L}\d]+)*(?![\p{L}\d])|(?<![\p{L}\d])\d+(?:[-/]\d+)+(?![\p{L}\d])/gu;
const lettres = (s: string) => s.replace(INTACT, "").match(/\p{L}/gu)?.length ?? 0, x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), clair = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&");
const majuscule = (s: string) => { const L = s.replace(INTACT, "").match(/\p{L}/gu) ?? []; return L.length > 3 && L.every((c) => c === c.toUpperCase() && c !== c.toLowerCase()); }, capitale = (s: string) => s.replace(/\p{L}/u, (c) => c.toUpperCase());
const TOUT = new RegExp(`${INTACT.source}|\\d+(?:[ \u00a0\u202f.,]\\d+)*`, "gu"), exacts = (s: string) => [...s.matchAll(INTACT)].map((m) => m[0]);
/** Le moteur « corrige » parfois une adresse ou une référence : l'original est remis à sa place, si l'on sait laquelle. Faux quand on ne sait pas. */
function restituer(avant: Bout[], apres: Bout[]): boolean {
  const manque = avant.flatMap((b) => exacts(b.t)); for (const b of apres) for (const m of exacts(b.t)) { const i = manque.indexOf(m); if (i >= 0) manque.splice(i, 1); } if (!manque.length) return true;
  const source = new Set(avant.flatMap((b) => exacts(b.t))), P: [Bout, string][] = apres.flatMap((b) => exacts(b.t).filter((m) => !source.has(m)).map((m): [Bout, string] => [b, m])); if (P.length !== manque.length) return false; P.forEach(([b, m], i) => { b.t = b.t.replace(m, () => manque[i]); }); return true;
}
/** Les suites de chiffres, sans leurs séparateurs : « 1 250 000 » et « 1,250,000 » sont le même nombre. */
const nombres = (s: string) => (s.replace(/(\d)[ \u00a0\u202f.,'’](?=\d{3}(?!\d))/g, "$1").match(/\d+/g) ?? []).sort().join(" ");
/** Les usages de la langue d'arrivée autour de la ponctuation. */
const usage = (s: string, sens: Sens) => (sens === "fr-en" ? s.replace(/[ \u00a0\u202f]+([:;?!%])/g, "$1").replace(/«[ \u00a0\u202f]*/g, "“").replace(/[ \u00a0\u202f]*»/g, "”").replace(/\bn[°º] ?(?=\S)/g, "No. ") : s.replace(/([\p{L}\d)”"»])([;?!:])(?=\s|$)/gu, "$1\u00a0$2").replace(/“/g, "« ").replace(/”/g, " »").replace(/(\d)%/g, "$1\u00a0%"));

export class Traducteur {
  private w: Worker; private n = 0; private attente = new Map<number, { ok: (r: unknown) => void; non: (e: Error) => void }>(); private vus = new Map<string, Bout[]>(); suivi: ((p: number) => void) | null = null; doutes: Doute[] = [];
  private constructor(readonly sens: Sens) {
    this.w = new Worker(base("traduction/travail.js")); this.w.onmessage = ({ data }) => { if (data.avance !== undefined) { this.suivi?.(data.avance); return; } const a = this.attente.get(data.id); this.attente.delete(data.id); if (data.erreur) a?.non(new Error(data.erreur)); else a?.ok(data.r); };
    this.w.onerror = () => { for (const a of this.attente.values()) a.non(new Error("moteur")); this.attente.clear(); };
  }
  static async ouvrir(sens: Sens, suivi: (p: number) => void) { const t = new Traducteur(sens); t.suivi = suivi; try { await t.dire({ sens }); } catch (e) { t.fermer(); throw e; } t.suivi = null; return t; }
  private dire(m: object) { return new Promise<unknown>((ok, non) => { const id = ++this.n; this.attente.set(id, { ok, non }); this.w.postMessage({ id, ...m }); }); }
  fermer() { this.w.terminate(); for (const a of this.attente.values()) a.non(new Error("arret")); this.attente.clear(); }

  /** Traduit des phrases faites de bouts de styles différents. L'ordre des bouts peut changer, comme dans la phrase traduite. */
  async phrases(L: Bout[][], avance?: (p: number) => void): Promise<Bout[][]> {
    const cle = (b: Bout[]) => b.map((q) => `${q.s}\u0001${q.t}`).join("\u0002"), neuves = new Map<string, Bout[]>(); for (const b of L) { const k = cle(b); if (!this.vus.has(k) && !neuves.has(k)) neuves.set(k, b); }
    const A = [...neuves], total = A.reduce((s, [, b]) => s + b.reduce((n, q) => n + q.t.length, 0), 0) || 1; let fait = 0;
    for (let i = 0; i < A.length; ) { let j = i, n = 0; while (j < A.length && (j === i || (n < 2400 && j - i < 48))) n += A[j++][1].reduce((s, q) => s + q.t.length, 0); const R = await this.lot(A.slice(i, j).map((a) => a[1])); R.forEach((r, k) => this.vus.set(A[i + k][0], r)); fait += n; avance?.(fait / total); i = j; }
    return L.map((b) => this.vus.get(cle(b))!);
  }
  async texte(s: string, avance?: (p: number) => void) { const L = s.split("\n"), R = await this.phrases(L.map((t) => [{ t, s: 0 }]), avance); return R.map((b) => b.map((q) => q.t).join("")).join("\n"); }

  private async lot(L: Bout[][]): Promise<Bout[][]> {
    const { sens } = this, R: Bout[][] = L.slice(), F: { i: number; av: string; ap: string; b: Bout[]; maj: boolean; plein: string }[] = [];
    L.forEach((b0, i) => {
      const plein = b0.map((q) => q.t).join(""), nu = plein.trim(); if (lettres(nu) < 2) return; const av = /^\s*/.exec(plein)![0], ap = /\s*$/.exec(plein)![0], fin = /[ \u00a0]*[:*]+$/.exec(nu)?.[0] ?? "", mot = nu.slice(0, nu.length - fin.length), dit = LEXIQUE[sens][mot.toLowerCase().replace(/’/g, "'")];
      if (dit !== undefined) { const c = mot.length > 1 && mot === mot.toUpperCase() ? dit.toUpperCase() : mot[0] === mot[0].toUpperCase() ? capitale(dit) : dit; R[i] = [{ t: av + c + usage(fin, sens) + ap, s: b0.reduce((a, q) => (q.t.length > a.t.length ? q : a)).s }]; return; }
      // Un sigle seul (« CNSS ») reste tel quel.
      if (!/\s/.test(nu) && majuscule(nu) && (nu.length < 5 || !/[AEIOUYÉÈ]/.test(nu))) return;
      const maj = majuscule(nu); let b = b0.filter((q) => q.t).map((q) => ({ ...q })); b[0].t = b[0].t.replace(/^\s+/, ""); b[b.length - 1].t = b[b.length - 1].t.replace(/\s+$/, ""); b = b.filter((q) => q.t);
      if (maj) { let prem = true; b = b.map((q) => { let z = 0, t = ""; for (const m of q.t.matchAll(INTACT)) { t += q.t.slice(z, m.index).toLowerCase() + m[0]; z = m.index + m[0].length; } t += q.t.slice(z).toLowerCase(); if (prem && /\p{L}/u.test(t)) { t = capitale(t); prem = false; } return { ...q, t }; }); }
      if (sens === "fr-en" && !maj) b = b.map((q) => ({ ...q, t: q.t.replace(/(?<![\p{L}\d.])H\.?T\.?(?![\p{L}\d])/gu, "hors taxes").replace(/(?<![\p{L}\d.])T\.?T\.?C\.?(?![\p{L}\d])/gu, "toutes taxes comprises") }));
      F.push({ i, av, ap, b, maj, plein: nu });
    });
    const balise = (f: (typeof F)[number], chiffres: boolean) => f.b.map((q) => { let z = 0, h = ""; if (chiffres) for (const m of q.t.matchAll(TOUT)) { h += x(q.t.slice(z, m.index)) + `<code>${x(m[0])}</code>`; z = m.index + m[0].length; } h += x(q.t.slice(z)); return f.b.length > 1 ? `<span id="${q.s}">${h}</span>` : h; }).join("");
    const lire = (h: string, f: (typeof F)[number]): Bout[] => { const S: Bout[] = []; let s = f.b[0].s, code = false, colle = false; for (const m of h.matchAll(/<span id="(\d+)">|<\/span>|<(\/?)code>|<[^>]*>|[^<]+/g)) { if (m[1]) s = +m[1]; else if (m[2] !== undefined) { code = !m[2]; colle = !!m[2]; } else if (m[0][0] !== "<") { const brut = clair(m[0]), t0 = code ? brut : f.maj ? usage(brut, sens).toUpperCase() : usage(brut, sens), av = S.at(-1)?.t ?? "", t = code ? (/[\p{L}\d,;:.!?)]$/u.test(av) && !/[-/]$/.test(av) ? " " : "") + (/\s$/.test(av) ? brut.trim() : brut) : colle && /^[\p{L}\d(]/u.test(t0) ? ` ${t0}` : t0, d = S[S.length - 1]; colle = false; if (d?.s === s) d.t += t; else S.push({ t, s }); } } return S; };
    const passe = async (G: typeof F, chiffres: boolean) => { const riche = G.map((f) => balise(f, chiffres)), H = riche.map((h) => /<(span|code)/.test(h)), O: Bout[][] = []; for (const html of [false, true]) { const K = G.map((_, k) => k).filter((k) => H[k] === html); if (!K.length) continue; const T = (await this.dire({ textes: K.map((k) => (html ? riche[k] : G[k].b[0].t)), html })) as string[]; K.forEach((k, n) => { O[k] = lire(html ? T[n] : x(T[n]), G[k]); }); } return O; };
    const met = (f: (typeof F)[number], r: Bout[]) => { if (!r.length) return; if (/^\p{Lu}/u.test(f.plein) && /^\p{Ll}/u.test(r[0].t.trimStart())) r[0].t = capitale(r[0].t); r[0].t = f.av + r[0].t.replace(/^\s+/, ""); r[r.length - 1].t = r[r.length - 1].t.replace(/\s+$/, "") + f.ap; R[f.i] = r; }, dit = (r: Bout[]) => r.map((q) => q.t).join("");
    if (!F.length) return R; const P = await passe(F, false), revoir = F.filter((f, k) => !restituer(f.b, P[k]) || nombres(f.plein) !== nombres(dit(P[k]))); F.forEach((f, k) => met(f, P[k]));
    if (revoir.length) { const Q = await passe(revoir, true); revoir.forEach((f, k) => { const bon = restituer(f.b, Q[k]) && nombres(f.plein) === nombres(dit(Q[k])); if (bon) met(f, Q[k]); else this.doutes.push({ avant: f.plein, apres: dit(R[f.i]).trim() }); }); }
    return R;
  }
}
