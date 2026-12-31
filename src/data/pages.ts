import type { Metadata, Viewport } from "next";
import { l, type L, type Langue } from "./langue";
import { outils } from "./outils";
import { site } from "./site";

export type Page = "accueil" | "suggestions" | "statistiques" | "confidentialite" | "gestion";
const chemins: Record<Page, string> = { accueil: "/", suggestions: "/suggestions", statistiques: "/en-direct", confidentialite: "/confidentialite", gestion: "/admin" };
/** L'adresse d'une page : /suggestions en français, /en/suggestions en anglais. « En direct » a son propre nom en anglais. */
export const adresse = (page: Page, langue: Langue) => (langue === "fr" ? chemins[page] : page === "statistiques" ? "/en/live" : `/en${page === "accueil" ? "" : chemins[page]}`);
/** L'adresse complète d'un outil, à partager : il s'ouvre sur l'accueil. */
export const adresseOutil = (id: string, langue: Langue) => `${site}${adresse("accueil", langue)}#${id}`;

/** Version d'essai (npm run essai) : demandes inventées, tout reste dans le navigateur, sans le service du serveur. */
export const essai = process.env.NEXT_PUBLIC_SUGGESTIONS === "essai";

const textes: Record<Page, { titre: L; description: L }> = {
  accueil: { titre: l("Boîte à outils", "Boîte à outils"), description: l(`${outils.length} outils gratuits pour les collaborateurs du groupe, sans compte.`, `${outils.length} free tools for the group's staff, no account.`) },
  suggestions: { titre: l("Suggestions | Boîte à outils", "Suggestions | Boîte à outils"), description: l("Proposer une amélioration ou un nouvel outil.", "Suggest an improvement or a new tool.") },
  statistiques: { titre: l("En direct | Boîte à outils", "Live | Boîte à outils"), description: l("La plateforme en direct : collègues en ligne, outils les plus utilisés, documents préparés.", "The platform live: colleagues online, most used tools, documents prepared.") },
  confidentialite: { titre: l("Confidentialité | Boîte à outils", "Privacy | Boîte à outils"), description: l("Ce que fait la plateforme de vos documents et de vos informations.", "What the platform does with your documents and information.") },
  gestion: { titre: l("Gestion | Boîte à outils", "Admin | Boîte à outils"), description: l("Page réservée à l'administrateur.", "Page for the administrator only.") },
};
export function meta(page: Page, langue: Langue): Metadata {
  return {
    metadataBase: new URL(site), title: textes[page].titre[langue], description: textes[page].description[langue],
    alternates: { canonical: adresse(page, langue), languages: { fr: adresse(page, "fr"), en: adresse(page, "en") } },
    // La plateforme est interne : elle ne doit pas apparaître dans les moteurs de recherche.
    robots: { index: false, follow: false },
  };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f1f5fe" }, { media: "(prefers-color-scheme: dark)", color: "#0d1430" }] };
