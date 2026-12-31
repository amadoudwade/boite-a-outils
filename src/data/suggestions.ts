import { l, type L } from "./langue";
import type { IdOutil } from "./outils";

export type Etat = "relire" | "vote" | "retenue" | "encours" | "livree" | "refusee" | "privee" | "masquee";
export type Suggestion = {
  id: string; numero?: string; // le numéro de suivi n'est connu que de l'auteur et de l'administrateur
  genre: "ameliorer" | "creer"; outil: IdOutil | ""; titre: string; texte: string;
  publier: boolean; anonyme: boolean; nom: string; service: string;
  jour: string; etat: Etat; haut: number; bas: number; reponse: string; modifiee?: boolean;
};
export const etats: Record<Etat, L> = {
  relire: l("À relire", "To review"), vote: l("Ouverte au vote", "Open for votes"), retenue: l("Retenue", "Accepted"), encours: l("En cours", "In progress"),
  livree: l("Livrée", "Delivered"), refusee: l("Non retenue", "Not accepted"), privee: l("Non publiée", "Not published"), masquee: l("Masquée", "Hidden"),
};
export const publics: Etat[] = ["vote", "retenue", "encours", "livree", "refusee"];
/** Le vote s'arrête quand la demande est livrée ou non retenue. */
export const votable = (e: Etat) => e === "vote" || e === "retenue" || e === "encours";

/** De 0 à 5, à la demi-étoile. Rien avant trois votes. Les nombres 2 et 4 évitent qu'un seul vote donne la meilleure note. */
export const note = (haut: number, bas: number) => (haut + bas < 3 ? null : Math.round((10 * (haut + 2)) / (haut + bas + 4)) / 2);
/** Pour classer : la valeur exacte, avant l'arrondi. Une demande sans vote part du milieu. */
export const valeur = (haut: number, bas: number) => (haut + 2) / (haut + bas + 4);

const signes = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const numero = () => { const o = crypto.getRandomValues(new Uint8Array(7)), s = [...o].map((x) => signes[x % signes.length]).join(""); return `CT-${s.slice(0, 4)}-${s.slice(4)}`; };

/** Demandes inventées, pour montrer l'espace en service. */
export const exemples: Suggestion[] = process.env.NEXT_PUBLIC_SUGGESTIONS !== "essai" ? [] : [
  { id: "CT-7KQ2-MPR", genre: "ameliorer", outil: "fusion", titre: "Voir les pages avant de fusionner", texte: "Quand je réunis plusieurs bons de livraison, je ne sais pas toujours quel fichier est lequel. Une petite image de la première page aiderait à les mettre dans le bon ordre.", publier: true, anonyme: false, nom: "Awa", service: "Comptabilité", jour: "2026-12-22", etat: "encours", haut: 30, bas: 2, reponse: "Bonne idée. L'aperçu est en préparation, pour les fichiers de moins de 50 pages." },
  { id: "CT-R4XD-8HV", genre: "creer", outil: "", titre: "Calcul des frais de mission", texte: "Un outil qui additionne le carburant, le péage, l'hôtel et les repas, puis donne une fiche en PDF à joindre à la demande de remboursement.", publier: true, anonyme: false, nom: "Moussa", service: "Logistique", jour: "2026-12-24", etat: "vote", haut: 21, bas: 1, reponse: "" },
  { id: "CT-N9TA-3JC", genre: "creer", outil: "", titre: "Convertir des unités", texte: "Kilos, litres, mètres carrés, pouces : nous recevons des fiches techniques avec des unités différentes et nous cherchons à chaque fois sur Internet.", publier: true, anonyme: true, nom: "", service: "", jour: "2026-12-26", etat: "vote", haut: 10, bas: 3, reponse: "" },
  { id: "CT-B2WF-6QE", genre: "ameliorer", outil: "signature", titre: "Garder ma signature d'une fois sur l'autre", texte: "Je signe une dizaine de documents par semaine. Pouvoir garder ma signature sur mon ordinateur, si je le choisis, me ferait gagner du temps.", publier: true, anonyme: false, nom: "Fatou", service: "Direction commerciale", jour: "2026-12-23", etat: "retenue", haut: 17, bas: 4, reponse: "Retenue. La signature restera sur l'appareil, avec un bouton pour l'effacer." },
  { id: "CT-H5ZM-9LU", genre: "ameliorer", outil: "facture", titre: "Reprendre le dernier numéro de facture", texte: "Le numéro pourrait avancer tout seul après chaque facture téléchargée.", publier: true, anonyme: false, nom: "Ibrahima", service: "", jour: "2026-12-18", etat: "livree", haut: 12, bas: 0, reponse: "C'est fait : l'outil propose le numéro suivant." },
  { id: "CT-E8PC-4YN", genre: "creer", outil: "", titre: "Un chat entre collègues", texte: "Une messagerie dans la plateforme pour échanger pendant la journée.", publier: true, anonyme: true, nom: "", service: "", jour: "2026-12-19", etat: "refusee", haut: 3, bas: 11, reponse: "Teams remplit déjà ce rôle. La plateforme reste une boîte à outils sans compte." },
  { id: "CT-V6GS-2KB", genre: "ameliorer", outil: "image-texte", titre: "Lire aussi les tableaux", texte: "Sur une photo de tableau, le texte sort en vrac. Garder les colonnes serait très utile pour l'inventaire.", publier: true, anonyme: false, nom: "Mariama", service: "Magasin", jour: "2026-12-28", etat: "relire", haut: 0, bas: 0, reponse: "" },
  { id: "CT-Q3JX-7DA", genre: "creer", outil: "", titre: "Modèle de compte rendu de réunion", texte: "Un formulaire court : présents, décisions, qui fait quoi et pour quand. À la fin, un document Word prêt à envoyer.", publier: true, anonyme: true, nom: "", service: "", jour: "2026-12-29", etat: "relire", haut: 0, bas: 0, reponse: "" },
];
