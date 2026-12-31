import type { IdOutil } from "./outils";

/** La couleur de fond de chaque vitrine : 1 brume, 2 ciel, 3 bleu du logo, 4 nuit. */
export const tons: Record<IdOutil, 1 | 2 | 3 | 4> = {
  "pdf-word": 3, entete: 1, modifier: 1, organiser: 2, "compresser-pdf": 1, fusion: 2, "images-pdf": 1, extraire: 4, "pdf-images": 1, numeroter: 2, proteger: 3, comparer: 1, formulaire: 2, lire: 3, traduire: 4, redresser: 4,
  signature: 1, qr: 4, facture: 2, texte: 1, devises: 3, monnaie: 2, cahier: 1, priere: 4,
  detourage: 2, "image-texte": 1, compresser: 3, recadrer: 1,
  motdepasse: 4, chiffrer: 1, telephone: 2, prudence: 1, connexion: 3,
};
/** L'ordre des vitrines. Avec le titre de la famille, chaque famille remplit un rectangle entier à cinq colonnes ; les largeurs changent aux tailles plus petites. */
export const planches: { f: string; outils: [IdOutil, string?][] }[] = [
  { f: "pdf", outils: [["pdf-word", "deux-c5 deux-c2"], ["traduire"], ["entete"], ["modifier"], ["organiser", "deux-c5"], ["redresser"], ["compresser-pdf"], ["fusion"], ["images-pdf"], ["proteger", "deux-c5"], ["comparer"], ["formulaire", "deux-c5"], ["extraire"], ["pdf-images"], ["numeroter"]] },
  { f: "bureau", outils: [["signature", "deux-c2"], ["lire"], ["qr"], ["facture"], ["texte"], ["devises"], ["monnaie"], ["cahier"], ["priere"]] },
  { f: "image", outils: [["detourage", "deux-c3"], ["image-texte"], ["compresser"], ["recadrer", "deux-c3"]] },
  { f: "securite", outils: [["motdepasse", "deux-c5 deux-c3"], ["prudence", "deux-c5"], ["telephone", "deux-c5"], ["chiffrer"], ["connexion", "deux-c5 deux-c2"]] },
];
