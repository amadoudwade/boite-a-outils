/* Lien ou PDF douteux : tout est lu sur l'appareil, rien n'est envoyé ni ouvert. On relève des indices, jamais une garantie. */
import { l, type L } from "@/data/langue";

/** 3 : signe fort de piège, 2 : à vérifier, 1 : simple information. */
export type Indice = { n: 1 | 2 | 3; titre: L; texte: L };
export type Lien = { brut: string; site: string; hote: string; indices: Indice[] };

/** Les marques les plus imitées ici, et leurs adresses officielles. */
const marques: { nom: string; mots: string[]; sites: string[] }[] = [
  { nom: "Wave", mots: ["wave"], sites: ["wave.com"] },
  { nom: "Orange", mots: ["orange", "orangemoney", "sonatel"], sites: ["orange.sn", "orange.com", "orange.fr", "orange-sonatel.com", "sonatel.sn"] },
  { nom: "Yas", mots: ["yas", "mixx"], sites: ["yas.sn"] },
  { nom: "PayPal", mots: ["paypal"], sites: ["paypal.com", "paypal.me"] },
  { nom: "Facebook", mots: ["facebook"], sites: ["facebook.com", "fb.com", "fb.me", "meta.com"] },
  { nom: "WhatsApp", mots: ["whatsapp"], sites: ["whatsapp.com", "whatsapp.net", "wa.me"] },
  { nom: "Instagram", mots: ["instagram"], sites: ["instagram.com"] },
  { nom: "TikTok", mots: ["tiktok"], sites: ["tiktok.com"] },
  { nom: "LinkedIn", mots: ["linkedin"], sites: ["linkedin.com", "lnkd.in"] },
  { nom: "Google", mots: ["google", "gmail"], sites: ["google.com", "google.sn", "google.fr", "gmail.com", "goo.gl", "withgoogle.com", "google.dev"] },
  { nom: "Microsoft", mots: ["microsoft", "outlook", "office365", "onedrive"], sites: ["microsoft.com", "microsoftonline.com", "office.com", "outlook.com", "live.com", "sharepoint.com", "onedrive.com", "microsoft365.com"] },
  { nom: "Apple", mots: ["apple", "icloud"], sites: ["apple.com", "icloud.com"] },
  { nom: "Amazon", mots: ["amazon"], sites: ["amazon.com", "amazon.fr", "amazonaws.com"] },
  { nom: "Netflix", mots: ["netflix"], sites: ["netflix.com"] },
  { nom: "DHL", mots: ["dhl"], sites: ["dhl.com", "dhl.fr"] },
  { nom: "Ecobank", mots: ["ecobank"], sites: ["ecobank.com"] },
  { nom: "BCEAO", mots: ["bceao"], sites: ["bceao.int"] },
  { nom: "Senelec", mots: ["senelec"], sites: ["senelec.sn"] },
];
const doubles = new Set("com.sn gouv.sn edu.sn org.sn art.sn perso.sn univ.sn co.uk org.uk gov.uk ac.uk gouv.fr com.ng gov.ng co.za com.gh co.ke com.ci gouv.ci com.br com.au co.in co.jp com.tr com.cn com.mx gouv.ml gouv.bj".split(" "));
const heberges = "vercel.app github.io netlify.app web.app firebaseapp.com pages.dev workers.dev blogspot.com weebly.com wixsite.com 000webhostapp.com herokuapp.com ngrok.io ngrok-free.app glitch.me wordpress.com framer.app onrender.com sites.google.com forms.gle docs.google.com my.canva.site godaddysites.com".split(" ");
const courts = new Set("bit.ly tinyurl.com t.co goo.gl is.gd cutt.ly rb.gy ow.ly rebrand.ly s.id shorturl.at tiny.cc urlz.fr lnkd.in v.gd t.ly shorturl.asia bitly.com clck.ru".split(" "));
const finales = new Set("top xyz click icu tk ml ga cf gq buzz cyou rest zip mov quest sbs cfd bond monster lol".split(" "));
const programmes = /\.(apk|xapk|exe|scr|msi|bat|cmd|com|vbs|vbe|js|jse|wsf|hta|jar|lnk|ps1|iso|img|dmg|pif|reg)$/i, archives = /\.(zip|rar|7z|tar|gz)$/i;
const appats = /(login|signin|connexion|verif|confirm|compte|account|secur|update|suspen|unlock|debloq|gagn|cadeau|prime|bonus|gift|reward|bourse|recrut|remboursement|paiement|wallet|promo)/gi;

/** Décodage du « punycode » (RFC 3492) : xn--ornge-cta redevient une adresse lisible. */
export function lisible(hote: string) {
  return hote.split(".").map((m) => {
    if (!m.startsWith("xn--")) return m;
    const s = m.slice(4), c = s.lastIndexOf("-"), r = c > 0 ? [...s.slice(0, c)].map((x) => x.codePointAt(0)!) : [];
    let n = 128, i = 0, b = 72;
    for (let k = c > 0 ? c + 1 : 0; k < s.length; ) {
      const avant = i;
      for (let p = 1, q = 36; ; q += 36) {
        const x = s.charCodeAt(k++), d = x >= 48 && x < 58 ? x - 22 : x >= 97 && x < 123 ? x - 97 : 99; if (d > 35) return m;
        i += d * p; const t = q <= b ? 1 : q >= b + 26 ? 26 : q - b; if (d < t) break; p *= 36 - t;
      }
      const long = r.length + 1; let e = avant ? (i - avant) >> 1 : Math.floor((i - avant) / 700), f = 0; e += Math.floor(e / long); for (; e > 455; f += 36) e = Math.floor(e / 35);
      b = f + Math.floor((36 * e) / (e + 38)); n += Math.floor(i / long); i %= long; if (n > 0x10ffff) return m; r.splice(i++, 0, n);
    }
    return String.fromCodePoint(...r);
  }).join(".");
}
/** Le nom de domaine que quelqu'un a vraiment acheté : « orange.sn.gain-client.com » donne « gain-client.com ». */
export function domaine(hote: string) {
  const h = heberges.find((x) => hote === x || hote.endsWith("." + x)); if (h) return hote === h ? h : hote.slice(0, -h.length - 1).split(".").pop() + "." + h;
  const p = hote.split("."); return p.slice(doubles.has(p.slice(-2).join(".")) ? -3 : -2).join(".");
}
const sosies: Record<string, string> = { а: "a", е: "e", о: "o", р: "p", с: "c", х: "x", у: "y", і: "i", ӏ: "l", ѕ: "s", ԁ: "d", ո: "n", ց: "g", ɡ: "g", ı: "i", ο: "o", α: "a", ν: "v", "0": "o", "1": "l", "3": "e", "5": "s" };
const latin = (s: string) => [...s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")].map((c) => sosies[c] ?? c).join("").replace(/rn/g, "m").replace(/vv/g, "w");
function ecart(a: string, b: string) { let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const w = [i]; for (let j = 1; j <= b.length; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = w; } return v[b.length]; }

export function analyser(brut: string): Lien | null {
  let s = brut.trim().replace(/^[<("'«\s]+|[>)"'»\s.,;!]+$/g, "").replace(/^hxxp/i, "http").replace(/\[\.\]|\(\.\)/g, ".");
  const I: Indice[] = [], ajoute = (n: 1 | 2 | 3, titre: L, texte: L) => I.push({ n, titre, texte });
  if (/^(javascript|data|vbscript|file):/i.test(s)) { ajoute(3, l("Ce n'est pas une adresse de site", "This is not a website address"), l("Ce lien exécute quelque chose au lieu d'ouvrir une page. Ne le touchez pas.", "This link runs something instead of opening a page. Do not touch it.")); return { brut: s, site: s.split(":")[0] + ":", hote: "", indices: I }; }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
  let u: URL; try { u = new URL(s); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return null;
  const hote = u.hostname.toLowerCase().replace(/\.$/, ""), clair = lisible(hote), site = domaine(hote), officiel = (d: string) => marques.find((m) => m.sites.includes(d)), ip = /^\d+(\.\d+){3}$/.test(hote);
  const heberge = heberges.some((x) => hote === x || hote.endsWith("." + x)), chez = officiel(site) && !heberge;

  if (u.username || u.password) ajoute(3, l("Une fausse adresse est placée avant le @", "A fake address sits before the @"), l(`Ce qui précède le @ ne compte pas. Le lien mène en réalité à ${clair}.`, `Whatever comes before the @ is ignored. The link actually leads to ${clair}.`));
  if (ip) ajoute(3, l("Des chiffres à la place d'un nom de site", "Numbers instead of a site name"), l("Un service sérieux a un nom. Une adresse faite de chiffres cache souvent un piège.", "A serious service has a name. An address made of numbers often hides a trap."));
  const nus = ip || chez ? [] : clair.split(".").slice(0, -1).flatMap((m) => m.split("-")).filter(Boolean);
  // Une adresse officielle recopiée devant la vraie : orange.sn.gain-client.com
  const devant = chez ? undefined : marques.flatMap((m) => m.sites.map((x) => ({ m, x }))).find(({ x }) => x.length > 5 && (hote.startsWith(x + ".") || hote.includes("." + x + ".")));
  if (devant) ajoute(3, l(`Imitation de ${devant.m.nom}`, `Imitation of ${devant.m.nom}`), l(`L'adresse commence par « ${devant.x} » pour rassurer, mais le vrai site est ${site}.`, `The address starts with “${devant.x}” to reassure you, but the real site is ${site}.`));
  else if (!chez && !ip) {
    const exact = marques.find((m) => nus.some((x) => m.mots.includes(x)));
    const proche = exact ? undefined : marques.map((m) => ({ m, x: nus.find((x) => m.mots.some((w) => { const y = latin(x); return w.length > 3 && x !== w && (y === w || y.replace(/[^a-z]/g, "").startsWith(w) && y.length - w.length < 5 && w.length > 5 || (w.length > 5 && ecart(y, w) === 1)); })) })).find((y) => y.x);
    if (exact) ajoute(heberge || /[-]/.test(site.split(".")[0]) || finales.has(site.split(".").pop()!) ? 3 : 2, l(`Le nom ${exact.nom} apparaît, mais ce n'est pas son site`, `The name ${exact.nom} appears, but this is not its site`), l(`Si le message dit venir de ${exact.nom}, méfiez-vous : son adresse officielle est ${exact.sites[0]}, pas ${site}.`, `If the message claims to be from ${exact.nom}, be careful: its official address is ${exact.sites[0]}, not ${site}.`));
    else if (proche) ajoute(proche.m.mots.some((w) => proche.x!.startsWith(w)) ? 2 : 3, l(`Presque ${proche.m.nom}, mais pas tout à fait`, `Almost ${proche.m.nom}, but not quite`), l(`« ${proche.x} » ressemble à ${proche.m.nom}. L'adresse officielle est ${proche.m.sites[0]}.`, `“${proche.x}” looks like ${proche.m.nom}. The official address is ${proche.m.sites[0]}.`));
  }
  if (clair !== hote) ajoute(/[^\u0000-\u024f]/.test(clair) ? 3 : 2, l("Des lettres trompeuses dans l'adresse", "Misleading letters in the address"), l(`L'adresse contient des lettres spéciales qui imitent l'alphabet courant : ${clair}. Son vrai nom technique est ${hote}.`, `The address contains special letters that imitate ordinary ones: ${clair}. Its true technical name is ${hote}.`));
  if (courts.has(site)) ajoute(2, l("Lien raccourci", "Shortened link"), l("On ne voit pas où il mène. Demandez l'adresse complète à la personne qui vous l'a envoyé.", "You cannot see where it leads. Ask the sender for the full address."));
  if (programmes.test(u.pathname)) { const e = u.pathname.split(".").pop()!.toLowerCase(); ajoute(3, l(`Il télécharge un programme (.${e})`, `It downloads a program (.${e})`), /apk/.test(e) ? l("Une application Android s'installe depuis le Play Store, jamais depuis un message.", "Android apps are installed from the Play Store, never from a message.") : l("N'ouvrez pas ce fichier : un programme peut prendre le contrôle de l'appareil.", "Do not open this file: a program can take control of the device.")); }
  else if (archives.test(u.pathname)) ajoute(2, l("Il télécharge un fichier compressé", "It downloads a compressed file"), l("On ne sait pas ce qu'il contient avant de l'ouvrir. Demandez confirmation à l'expéditeur.", "You cannot tell what is inside before opening it. Ask the sender to confirm."));
  const suite = [...u.searchParams.values()].find((v) => /^https?:\/\//i.test(v) && (() => { try { return domaine(new URL(v).hostname) !== site; } catch { return false; } })());
  if (suite) ajoute(2, l("Il vous renvoie vers un autre site", "It sends you on to another site"), l(`Destination cachée dans le lien : ${new URL(suite).hostname}.`, `Destination hidden in the link: ${new URL(suite).hostname}.`));
  if (u.protocol === "http:") ajoute(2, l("Connexion non protégée (http)", "Unprotected connection (http)"), l("N'y tapez ni mot de passe, ni numéro de carte.", "Do not type a password or card number there."));
  if (!chez && !ip && finales.has(site.split(".").pop()!)) ajoute(2, l(`Terminaison peu courante (.${site.split(".").pop()})`, `Uncommon ending (.${site.split(".").pop()})`), l("Ces adresses coûtent très peu et servent souvent à des sites jetables.", "These addresses are very cheap and often used for throwaway sites."));
  if (u.port && !["80", "443"].includes(u.port)) ajoute(2, l("Adresse inhabituelle", "Unusual address"), l(`Le lien utilise un accès particulier (:${u.port}), rare pour un site public.`, `The link uses a special port (:${u.port}), rare for a public site.`));
  const mots = chez ? [] : [...new Set((clair + decodeURIComponent(u.pathname.replace(/%(?![0-9a-f]{2})/gi, "%25"))).toLowerCase().match(appats) ?? [])];
  if (mots.length > 1) ajoute(2, l("Des mots qui poussent à cliquer", "Words that push you to click"), l(`On lit dans l'adresse : ${mots.slice(0, 4).join(", ")}. C'est courant dans les pièges.`, `The address contains: ${mots.slice(0, 4).join(", ")}. This is common in traps.`));
  if (!chez && (hote.split("-").length > 4 || hote.split(".").length > 5)) ajoute(2, l("Adresse longue et compliquée", "Long, complicated address"), l("Les tirets et les points en série servent à noyer le vrai nom du site.", "Strings of hyphens and dots are used to bury the real site name."));
  if (heberge) ajoute(1, l("Page hébergée gratuitement", "Hosted for free"), l("N'importe qui peut créer une adresse ici. Cela ne prouve rien, ni en bien ni en mal.", "Anyone can create an address here. It proves nothing either way."));
  if (chez) ajoute(1, l(`Adresse officielle de ${officiel(site)!.nom}`, `Official ${officiel(site)!.nom} address`), l("Le nom du site est le bon. Restez prudent si on vous demande un code.", "The site name is correct. Stay careful if you are asked for a code."));
  return { brut: s, site: ip ? hote : lisible(site), hote: clair, indices: I.sort((a, b) => b.n - a.n) };
}

/** Repère les liens dans un message entier, et les phrases typiques des arnaques. */
const motif = /(?:h(?:tt|xx)ps?:\/\/|www\.)[^\s<>"'«»]+|(?:javascript|data):[^\s<>"']+|\b(?:[a-z0-9\u00a1-\uffff-]+(?:\.|\[\.\]))+[a-z\u00a1-\uffff]{2,}(?::\d+)?(?:\/[^\s<>"'«»]*)?/giu;
export const liens = (texte: string) => { const v = new Set<string>(), r: Lien[] = []; for (const m of texte.replace(/\S+@[\w-]+(\.[\w-]+)+(?!\S*\/)/g, " ").match(motif) ?? []) { const x = analyser(m); if (x && !v.has(x.brut)) { v.add(x.brut); r.push(x); } } return r.slice(0, 30); };
export function message(texte: string): Indice[] {
  const t = texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), I: Indice[] = [];
  if (/(code|mot de passe|password|pin|otp|cvv)/.test(t) && /(envoy|donn|communiqu|transmet|partag|send|share|give|reply|repond|confirm|saisi|enter)/.test(t) && !/(ne (jamais|le|la|les)? ?(communiqu|donn|partag|transmet)|never share|do not share|ne partagez)/.test(t)) I.push({ n: 3, titre: l("On vous demande un code ou un mot de passe", "You are asked for a code or password"), texte: l("Ni Wave, ni Orange Money, ni votre banque ne demandent un code. Ne répondez pas.", "Neither Wave, Orange Money nor your bank ever asks for a code. Do not reply.") });
  if (/(gagn|felicitation|loterie|tirage|heritage|winner|won |congratulation|lottery)/.test(t)) I.push({ n: 2, titre: l("Un gain que vous n'attendiez pas", "A prize you did not expect"), texte: l("On ne gagne pas à un jeu auquel on n'a pas joué.", "You cannot win a game you did not enter.") });
  if (/(urgent|immediat|dans les \d+ ?h|sous 24|sous 48|suspendu|bloque|expire|derniere chance|within 24|suspended|last chance)/.test(t)) I.push({ n: 2, titre: l("On vous presse", "You are being rushed"), texte: l("L'urgence sert à vous empêcher de réfléchir. Appelez le service par son numéro habituel.", "Urgency is meant to stop you thinking. Call the service on its usual number.") });
  if (/(frais de dossier|frais d'inscription|avance|western union|carte (pcs|cadeau|recharge)|processing fee|upfront)/.test(t)) I.push({ n: 2, titre: l("On vous demande de payer d'abord", "You are asked to pay first"), texte: l("Un emploi, une bourse ou un prix sérieux ne se paie pas à l'avance.", "A genuine job, grant or prize never requires paying first.") });
  return I;
}

export type Pdf = { indices: Indice[]; liens: Lien[]; pages: number };
/** Ouvre la structure d'un PDF sans l'afficher : liens, scripts, actions automatiques, pièces jointes. */
export async function lirePdf(f: File): Promise<Pdf> {
  const o = new Uint8Array(await f.arrayBuffer()), I: Indice[] = [], tete = String.fromCharCode(...o.slice(0, 1024)), nom = f.name.toLowerCase();
  if (programmes.test(nom)) I.push({ n: 3, titre: l("Ce fichier est un programme", "This file is a program"), texte: l(`Son nom finit par .${nom.split(".").pop()}. Ce n'est pas un document : ne l'ouvrez pas.`, `Its name ends in .${nom.split(".").pop()}. It is not a document: do not open it.`) });
  if (!tete.includes("%PDF-")) {
    const quoi = tete.startsWith("MZ") ? l("Son contenu est celui d'un programme Windows.", "Its content is that of a Windows program.") : tete.startsWith("PK") ? l("Son contenu est celui d'une archive ou d'un fichier Office ou Android.", "Its content is that of an archive, an Office file or an Android app.") : l("Son contenu n'est pas celui d'un PDF.", "Its content is not that of a PDF.");
    I.push({ n: nom.endsWith(".pdf") || tete.startsWith("MZ") ? 3 : 2, titre: nom.endsWith(".pdf") ? l("Un faux PDF", "A fake PDF") : l("Ce n'est pas un PDF", "This is not a PDF"), texte: quoi }); return { indices: I, liens: [], pages: 0 };
  }
  const { PDFDocument, PDFDict, PDFArray, PDFName, PDFString, PDFHexString, PDFRawStream, PDFStream } = await import("pdf-lib");
  let d; try { d = await PDFDocument.load(o, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); } catch { I.push({ n: 2, titre: l("PDF abîmé ou illisible", "Damaged or unreadable PDF"), texte: l("Sa structure n'a pas pu être lue. Demandez un nouvel envoi.", "Its structure could not be read. Ask for it to be sent again.") }); return { indices: I, liens: [], pages: 0 }; }
  const vu = new Set<string>(), adresses = new Set<string>(), N = (s: string) => PDFName.of(s);
  const lit = (x: unknown) => (x instanceof PDFString || x instanceof PDFHexString ? x.decodeText() : "");
  const visite = (x: unknown, p: number) => {
    if (p > 24) return;
    if (x instanceof PDFStream || x instanceof PDFRawStream) { visite(x.dict, p + 1); return; }
    if (x instanceof PDFArray) { for (const y of x.asArray()) visite(y, p + 1); return; }
    if (!(x instanceof PDFDict)) return;
    const s = String(x.get(N("S")) ?? ""), type = String(x.get(N("Type")) ?? "");
    if (s === "/JavaScript" || x.has(N("JavaScript")) || (x.has(N("JS")) && !!s)) vu.add("js");
    if (s === "/Launch") vu.add("launch"); if (s === "/SubmitForm") vu.add("envoi"); if (s === "/URI") { const u = lit(x.lookup(N("URI"))); if (u) adresses.add(u); }
    if (type === "/EmbeddedFile" || x.has(N("EmbeddedFiles")) || type === "/Filespec" && x.has(N("EF"))) vu.add("joint");
    if (x.has(N("AA"))) vu.add("auto"); if (x.has(N("OpenAction"))) { const a = x.lookup(N("OpenAction")); if (a instanceof PDFDict && !/GoTo/.test(String(a.get(N("S")) ?? "/GoTo"))) vu.add("auto"); }
    if (x.has(N("XFA")) || /RichMedia|3D|Screen/.test(String(x.get(N("Subtype")) ?? "")) && type === "/Annot") vu.add("media");
    if (String(x.get(N("FT")) ?? "") !== "") vu.add("form");
    for (const [, v] of x.entries()) visite(v, p + 1);
  };
  for (const [, x] of d.context.enumerateIndirectObjects()) visite(x, 0);
  const chiffre = d.isEncrypted, A = (n: 1 | 2 | 3, titre: L, texte: L) => I.push({ n, titre, texte });
  if (vu.has("launch")) A(3, l("Il cherche à lancer un programme", "It tries to launch a program"), l("Un document normal ne fait jamais cela. Ne l'ouvrez pas.", "A normal document never does this. Do not open it."));
  if (vu.has("js")) A(vu.has("auto") ? 3 : 2, vu.has("auto") ? l("Un script part dès l'ouverture", "A script runs on opening") : l("Il contient un script", "It contains a script"), l("Certains formulaires en utilisent, mais c'est aussi la méthode des PDF piégés.", "Some forms use them, but it is also how booby-trapped PDFs work."));
  else if (vu.has("auto")) A(2, l("Une action part dès l'ouverture", "An action runs on opening"), l("Rare dans un document ordinaire. Vérifiez qui vous l'envoie.", "Rare in an ordinary document. Check who sent it."));
  if (vu.has("joint")) A(2, l("Un fichier est caché à l'intérieur", "A file is hidden inside"), l("N'ouvrez pas cette pièce jointe si vous ne l'attendiez pas.", "Do not open that attachment unless you were expecting it."));
  if (vu.has("envoi")) A(2, l("Ses champs peuvent être envoyés sur Internet", "Its fields can be sent over the Internet"), l("Ne remplissez ni code, ni mot de passe, ni numéro de carte.", "Do not fill in a code, a password or a card number."));
  if (vu.has("media")) A(2, l("Il contient un contenu animé", "It contains interactive content"), l("Un document de travail courant n'en a pas besoin.", "An everyday document does not need it."));
  if (chiffre) A(2, l("PDF protégé par un mot de passe", "Password-protected PDF"), l("Son contenu n'a pas pu être entièrement contrôlé. Les banques le font parfois, les pirates aussi.", "Its content could not be fully checked. Banks sometimes do this, and so do attackers."));
  const L2 = chiffre ? [] : [...adresses].map(analyser).filter((x): x is Lien => !!x).slice(0, 30);
  if (!I.length) A(1, l("Ni script, ni programme, ni fichier caché", "No script, program or hidden file"), l("La structure de ce PDF est ordinaire.", "The structure of this PDF is ordinary."));
  return { indices: I, liens: L2, pages: chiffre ? 0 : d.getPageCount() };
}
export const pire = (I: Indice[]) => I.reduce((m, x) => Math.max(m, x.n), 0);
