/* Recherche d'un outil : on accepte les mots de tous les jours, les accents oubliés et une faute de frappe. */
import type { Langue } from "@/data/langue";
import { outils, quais, type IdOutil, type Outil } from "@/data/outils";

const mots: Record<IdOutil, string> = {
  facture: "devis proforma recu bon commande commerce client ninea tva invoice quote receipt",
  entete: "entete papier lettre logo coordonnees adresse haut bas image word docx excel xlsx classeur tableur letterhead header footer",
  "pdf-word": "excel xlsx tableur powerpoint pptx ppt presentation diapositive slide spreadsheet convertir conversion docx doc transformer modifiable convert word en pdf", organiser: "rogner recadrer couper marges crop reorganiser ranger ordre deplacer tourner rotation pivoter supprimer enlever ajouter inserer dupliquer fusionner reunir reorder rotate delete arrange", modifier: "censurer censure noircir caviarder masquer cacher anonymiser redact corriger editer changer texte pdf edit surligner cacher highlight", "compresser-pdf": "reparer reparation abime corrompu endommage repair fix corrupted damaged compresser reduire taille poids leger lourd mo compress reduce size", fusion: "assembler reunir combiner joindre coller plusieurs merge combine join", "images-pdf": "numeriser numerisation redresser camera scanner photographier photo scan scanner jpg png convertir image en pdf", extraire: "separer decouper diviser couper garder pages split", "pdf-images": "jpg png photo capture convertir pdf en image", numeroter: "numeroter numero page logo image transparence tampon tamponner filigrane confidentiel cachet stamp watermark",
 redresser: "redresser pencher penche penchee incline inclinee inclinaison travers droit droite aligner angle tourner rotation scan scanne pdf straighten deskew skew tilted crooked level rotate", traduire: "traduire traduction translate translation anglais francais english french langue document word excel powerpoint image photo", lire: "livre liseuse lecture lecteur epub ebook roman ecouter voix haute audio reader read book listen aloud", comparer: "pdf word docx comparaison difference changement version ancienne nouvelle contrat modification diff compare changes", formulaire: "remplir completer champ case cocher liste interactif acroform fill form field checkbox questionnaire", proteger: "proteger deverrouiller verrouiller mot de passe securiser debloquer cadenas retirer enlever chiffrer password unlock lock encrypt decrypt",
  detourage: "detourer detourage fond arriere plan transparent blanc background remove identite produit decouper", "image-texte": "ocr copier texte photo scan lire extraire reconnaitre recopier", compresser: "reduire taille poids photo leger webp jpg png format convertir compress resize", recadrer: "couper dimension taille instagram linkedin whatsapp youtube facebook story identite passeport crop resize",
  qr: "code barre lien wifi whatsapp flash scanner", signature: "signer electronique numerique manuscrite contrat apposer sign word pdf", texte: "mots caracteres compteur majuscule minuscule lettres word count", cahier: "charges projet specification besoin application site", devises: "change taux euro dollar livre naira yuan convertisseur monnaie argent cours currency exchange", monnaie: "cfa fcfa xof euro tva ht ttc taxe hors taxe argent convertir vat", priere: "salat islam mosquee ramadan qibla mecque fajr dohr asr maghrib isha tisbaar takkusaan timis fajar gee calendrier muslim",
  motdepasse: "password mdp securite code secret phrase generateur", chiffrer: "proteger crypter verrouiller secret mot de passe encrypt lock", prudence: "arnaque phishing hameconnage virus verifier danger sms site faux scam", telephone: "test diagnostic ecran batterie micro camera haut parleur occasion iphone samsung android phone", connexion: "internet reseau wifi debit vitesse ping speed test",
};
export const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Vrai si l'on passe d'un mot à l'autre en une seule faute : lettre en trop, oubliée, changée ou inversée. */
export function presque(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i === a.length && i === b.length) return true;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
const vides = new Set("un une des les le la l de du d en et a au aux pour mon ma mes avec sur je veux faire comment outil the an to my of for and i want how".split(" "));
/** Les outils qui répondent à la demande, le plus proche en premier. Une demande vide rend tout, dans l'ordre. */
export function chercher(q: string, langue: Langue): Outil[] {
  const tous = plat(q).split(" ").filter(Boolean), utiles = tous.filter((m) => !vides.has(m)), M = utiles.length ? utiles : tous; if (!M.length) return outils;
  const note = (o: Outil) => {
    const autre: Langue = langue === "fr" ? "en" : "fr", champs: [string[], number][] = [[plat(o.nom[langue]).split(" "), 10], [plat(`${mots[o.id]} ${o.nom[autre]}`).split(" "), 5], [plat(`${o.phrase[langue]} ${quais.find((k) => k.id === o.f)!.nom[langue]}`).split(" "), 2]]; let s = 0;
    for (const m of M) { let n = 0; for (const [L, p] of champs) for (const w of L) { const v = w === m ? p * 1.5 : w.startsWith(m) ? p : m.length > 3 && w.length > 3 && m.startsWith(w) ? p * 0.8 : m.length > 2 && w.includes(m) ? p * 0.5 : m.length > 3 && (presque(m, w) || (w.length > m.length && presque(m, w.slice(0, m.length)))) ? p * 0.4 : 0; if (v > n) n = v; } if (!n) return 0; s += n; }
    return s;
  };
  return outils.map((o, i) => ({ o, s: note(o) - i / 1000 })).filter((x) => x.s > 0.1).sort((a, b) => b.s - a.s).map((x) => x.o);
}
