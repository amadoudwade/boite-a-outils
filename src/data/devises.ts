import { l, type L } from "./langue";

/** Le franc CFA est arrimé à l'euro : ce taux-là ne bouge jamais. */
export const PARITE = 655.957;
export type Code = "XOF" | "EUR" | "USD" | "GBP" | "CAD" | "CHF" | "CNY" | "JPY" | "MAD" | "GNF" | "GMD" | "MRU" | "CVE" | "NGN" | "GHS" | "XAF" | "ZAR" | "AED" | "SAR" | "TRY" | "BRL" | "INR";
export type Cours = Partial<Record<Code, number>>;
export type Point = { d: string; v: Cours };

export const devises: Record<Code, L> = {
  XOF: l("Franc CFA (Afrique de l'Ouest)", "CFA franc (West Africa)"), EUR: l("Euro", "Euro"), USD: l("Dollar américain", "US dollar"), GBP: l("Livre sterling", "Pound sterling"), CAD: l("Dollar canadien", "Canadian dollar"), CHF: l("Franc suisse", "Swiss franc"), CNY: l("Yuan chinois", "Chinese yuan"), JPY: l("Yen japonais", "Japanese yen"),
  MAD: l("Dirham marocain", "Moroccan dirham"), GNF: l("Franc guinéen", "Guinean franc"), GMD: l("Dalasi gambien", "Gambian dalasi"), MRU: l("Ouguiya mauritanien", "Mauritanian ouguiya"), CVE: l("Escudo du Cap-Vert", "Cape Verdean escudo"), NGN: l("Naira nigérian", "Nigerian naira"), GHS: l("Cedi ghanéen", "Ghanaian cedi"), XAF: l("Franc CFA (Afrique centrale)", "CFA franc (Central Africa)"), ZAR: l("Rand sud-africain", "South African rand"),
  AED: l("Dirham des Émirats", "UAE dirham"), SAR: l("Riyal saoudien", "Saudi riyal"), TRY: l("Livre turque", "Turkish lira"), BRL: l("Real brésilien", "Brazilian real"), INR: l("Roupie indienne", "Indian rupee"),
};
export const codes = Object.keys(devises) as Code[];
const avant: Partial<Record<Code, string>> = { EUR: "€", USD: "$", GBP: "£", XOF: "CFA " }, apres: Partial<Record<Code, string>> = { EUR: "€", USD: "$", GBP: "£", XOF: "F CFA" };
/** « 65 596 F CFA » en français, « CFA 65,596 » en anglais. */
export const montant = (n: string, c: Code, fr: boolean) => (fr ? `${n}\u00a0${(apres[c] ?? c).replace(" ", "\u00a0")}` : avant[c] ? avant[c]!.replace(" ", "\u00a0") + n : `${n}\u00a0${c}`);
export const fixe = (a: Code, b: Code) => (["XOF", "XAF", "EUR"] as Code[]).includes(a) && (["XOF", "XAF", "EUR"] as Code[]).includes(b);
/** Tous les cours sont gardés « pour 1 euro » : un seul pivot suffit pour toutes les paires. */
export const complete = (c: Cours): Cours => ({ ...c, EUR: 1, XOF: PARITE, XAF: PARITE });
export const taux = (c: Cours, a: Code, b: Code) => (c[a] && c[b] ? c[b]! / c[a]! : null);

/* Derniers cours connus, relevés le 25 décembre 2026 sur frankfurter.dev : ils servent quand la connexion manque. */
export const RELEVE = "2026-12-25";
export const secours: Cours = complete({ USD: 1.0688, GBP: .83631, CAD: 1.5349, CHF: .92467, CNY: 7.1494, JPY: 173.07, MAD: 11.0284, GNF: 9590, GMD: 78.885, MRU: 43.741, CVE: 110.26, NGN: 1499.3, GHS: 12.745, ZAR: 18.9697, AED: 3.9252, SAR: 4.008, TRY: 55.102, BRL: 6.0436, INR: 99.14 });
const suite = (debut: string, pas: "jour" | "mois", t: Partial<Record<Code, string>>): Point[] => {
  const k = Object.keys(t) as Code[], L = k.map((c) => t[c]!.split(" ").map(Number));
  return L[0].map((_, i) => { const d = new Date(`${debut}T00:00:00Z`); if (pas === "jour") d.setUTCDate(d.getUTCDate() + i); else d.setUTCMonth(d.getUTCMonth() + i); return { d: d.toISOString().slice(0, 10), v: complete(Object.fromEntries(k.map((c, j) => [c, L[j][i]]))) }; });
};
export const secoursJours = suite("2026-11-25", "jour", {
  USD: "1.0949 1.0965 1.0965 1.0964 1.0962 1.0925 1.0903 1.0879 1.084 1.0823 1.082 1.0819 1.0837 1.0854 1.0866 1.0869 1.0818 1.0815 1.0807 1.0781 1.0749 1.0737 1.0698 1.0711 1.0711 1.0709 1.0706 1.0699 1.069 1.0687 1.0688",
  GBP: "0.83654 0.83685 0.83558 0.83533 0.8352 0.83512 0.83443 0.83399 0.83358 0.83361 0.83366 0.8336 0.83432 0.83488 0.834 0.83403 0.83399 0.8341 0.83408 0.83446 0.83596 0.83782 0.8373 0.83692 0.83684 0.83665 0.83691 0.83656 0.83655 0.83634 0.83631",
  CAD: "1.5634 1.5623 1.5613 1.5612 1.561 1.5565 1.5555 1.5504 1.5446 1.5424 1.542 1.5416 1.5434 1.5458 1.5488 1.5538 1.5521 1.552 1.5517 1.5509 1.549 1.5505 1.5457 1.5463 1.5462 1.5457 1.5432 1.5379 1.5364 1.535 1.5349",
  CNY: "7.2999 7.3069 7.2988 7.2963 7.2937 7.2661 7.2528 7.2419 7.2149 7.2083 7.2069 7.2096 7.2189 7.2328 7.2446 7.2506 7.2213 7.2196 7.2116 7.2007 7.1918 7.1942 7.1738 7.1775 7.177 7.1748 7.1729 7.169 7.1627 7.1518 7.1494",
  MAD: "10.97 10.985 10.991 10.993 11.001 10.988 10.982 10.973 10.974 10.992 10.995 11.002 11.012 11.026 11.025 11.02 11.005 11.004 11.022 11.009 11.028 11.049 11.04 11.071 11.074 11.087 11.09 11.078 11.041 11.028 11.028",
});
export const secoursMois = suite("2021-12-01", "mois", {
  USD: "1.1301 1.1319 1.134 1.1027 1.0829 1.058 1.0575 1.0196 1.0134 0.99145 0.98396 1.0196 1.0581 1.0771 1.072 1.0704 1.0961 1.0878 1.0839 1.1054 1.0916 1.069 1.0568 1.0799 1.0904 1.0907 1.0794 1.087 1.0727 1.0808 1.0768 1.0842 1.1009 1.1102 1.0909 1.0639 1.0484 1.0356 1.0413 1.0792 1.1213 1.1282 1.1512 1.1686 1.1632 1.1731 1.1644 1.156 1.1706 1.1734 1.1825 1.1566 1.1691 1.1677 1.1523 1.1423 1.1588 1.152 1.1213 1.1072 1.0786",
  GBP: "0.84926 0.83502 0.83769 0.83661 0.83611 0.84989 0.85734 0.85002 0.84492 0.87474 0.87149 0.86896 0.86908 0.88123 0.88615 0.88208 0.88079 0.87138 0.85847 0.8584 0.85887 0.86112 0.86818 0.87005 0.86135 0.85836 0.85428 0.85492 0.85654 0.85538 0.84666 0.84329 0.85115 0.84028 0.83487 0.83373 0.82807 0.83833 0.8307 0.83639 0.85336 0.84379 0.84931 0.86467 0.86504 0.86846 0.87097 0.87945 0.87453 0.86772 0.8699 0.86622 0.869 0.86532 0.86353 0.85362 0.85574 0.85786 0.84322 0.83534 0.83509",
  CAD: "1.4461 1.4286 1.4418 1.3956 1.3659 1.3593 1.3542 1.3193 1.3078 1.3182 1.3489 1.3702 1.4373 1.4467 1.4404 1.4644 1.4775 1.4699 1.4415 1.461 1.4702 1.4464 1.4472 1.4814 1.4647 1.4627 1.4556 1.4712 1.4654 1.477 1.4751 1.4858 1.5045 1.5028 1.4988 1.4865 1.492 1.4903 1.4892 1.5498 1.5686 1.5648 1.574 1.599 1.6056 1.6214 1.6291 1.6246 1.6156 1.6164 1.6136 1.5855 1.6086 1.6016 1.6156 1.6122 1.6118 1.6065 1.5848 1.5706 1.5459",
  CNY: "7.1979 7.1943 7.1922 6.9951 6.9598 7.0915 7.0782 6.8677 6.8934 6.955 7.0755 7.3208 7.389 7.3173 7.3277 7.3825 7.5495 7.5984 7.7527 7.9434 7.909 7.7943 7.714 7.8017 7.7864 7.8175 7.763 7.826 7.7636 7.816 7.8099 7.8723 7.8769 7.8565 7.7278 7.6657 7.6313 7.5572 7.5747 7.8238 8.1821 8.1359 8.2651 8.3782 8.342 8.3532 8.2851 8.2107 8.241 8.1728 8.1656 7.9692 7.9888 7.935 7.8038 7.736 7.802 7.7245 7.4926 7.378 7.2034",
  MAD: "10.461 10.525 10.652 10.739 10.611 10.594 10.559 10.413 10.534 10.661 10.805 11.039 11.16 11.052 11.037 11.084 11.133 10.993 10.907 10.799 10.815 10.899 10.876 10.986 10.971 10.852 10.87 10.951 10.848 10.808 10.705 10.721 10.77 10.802 10.718 10.575 10.506 10.405 10.407 10.487 10.502 10.438 10.516 10.53 10.512 10.603 10.689 10.722 10.744 10.754 10.816 10.8 10.841 10.726 10.698 10.695 10.765 10.916 11.024 10.976 11.029",
});

export type Periode = "7j" | "1m" | "1a" | "5a";
export const periodes: Record<Periode, { nom: L; jours: number; groupe: "" | "week" | "month" }> = {
  "7j": { nom: l("7 jours", "7 days"), jours: 7, groupe: "" }, "1m": { nom: l("1 mois", "1 month"), jours: 30, groupe: "" }, "1a": { nom: l("1 an", "1 year"), jours: 365, groupe: "week" }, "5a": { nom: l("5 ans", "5 years"), jours: 1826, groupe: "month" },
};
const lire = async (u: string) => { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const juste = (x: unknown) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : undefined; };

/** Cours du moment : Coinbase (public, sans clé), sinon le cours de référence du jour. */
export async function coursDuMoment(): Promise<{ v: Cours; direct: boolean; d: string }> {
  try {
    const r = (await lire("https://api.coinbase.com/v2/exchange-rates?currency=EUR")).data.rates as Record<string, string>, v: Cours = {};
    for (const c of codes) { const n = juste(r[c]); if (n) v[c] = n; }
    if (!v.USD) throw new Error("vide");
    return { v: complete(v), direct: true, d: new Date().toISOString() };
  } catch {
    const p = await historique("7j"), z = p[p.length - 1];
    return { v: z.v, direct: false, d: z.d };
  }
}
/** Historique : Frankfurter réunit les cours publiés par les banques centrales. Un jour sans cotation garde le cours de la veille. */
export async function historique(p: Periode): Promise<Point[]> {
  const { jours, groupe } = periodes[p], de = new Date(Date.now() - jours * 864e5).toISOString().slice(0, 10), q = codes.filter((c) => c !== "EUR").join(",");
  const L = (await lire(`https://api.frankfurter.dev/v2/rates?base=EUR&quotes=${q}&from=${de}${groupe ? `&group=${groupe}` : ""}`)) as { date: string; quote: Code; rate: number }[];
  const par = new Map<string, Cours>();
  for (const x of L) { const n = juste(x.rate); if (n) par.set(x.date, { ...par.get(x.date), [x.quote]: n }); }
  let veille: Cours = {};
  const S = [...par.keys()].sort().map((d) => ({ d, v: complete((veille = { ...veille, ...par.get(d) })) }));
  if (!S.length) throw new Error("vide");
  return S;
}
export const historiqueDeSecours = (p: Periode) => (p === "7j" ? secoursJours.slice(-8) : p === "1m" ? secoursJours : p === "1a" ? secoursMois.slice(-13) : secoursMois);
