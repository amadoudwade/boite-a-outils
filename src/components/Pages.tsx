import Accueil from "./Accueil";
import Confidentialite from "./Confidentialite";
import Gestion from "./Gestion";
import Plateforme from "./Plateforme";
import Statistiques from "./Statistiques";
import Suggestions from "./Suggestions";

/** Les pages du site, écrites une seule fois et servies en français et en anglais. */
export const PageAccueil = () => <Plateforme page="accueil"><Accueil /></Plateforme>;
export const PageSuggestions = () => <Plateforme page="suggestions"><Suggestions /></Plateforme>;
export const PageStatistiques = () => <Plateforme page="statistiques"><Statistiques /></Plateforme>;
export const PageConfidentialite = () => <Plateforme page="confidentialite"><Confidentialite /></Plateforme>;
export const PageGestion = () => <Plateforme page="gestion"><Gestion /></Plateforme>;
