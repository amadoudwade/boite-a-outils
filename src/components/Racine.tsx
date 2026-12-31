import "@fontsource-variable/ysabeau-office";
import "@fontsource-variable/hanken-grotesk";
import "@/app/base.css";
import "@/app/outils.css";
import "@/app/plateforme.css";
import type { Langue } from "@/data/langue";
import { LangueDeLaPage } from "./Reglages";

// Pose le mode avant le premier affichage, pour éviter un clignotement.
const mode = `(function(){var d=document.documentElement,m;try{m=localStorage.getItem("ct-mode")}catch(e){}d.dataset.mode=m==="sombre"||m==="clair"?m:(matchMedia("(prefers-color-scheme: dark)").matches?"sombre":"clair")})();`;
// Un collaborateur qui a choisi l'anglais retrouve la page anglaise.
const choix = `(function(){try{if(localStorage.getItem("ct-langue")!=="en")return}catch(e){return}var p=location.pathname;location.replace("/en"+(p==="/"?"":p)+location.search+location.hash)})();`;

/** Le cadre commun aux deux langues et à la page d'erreur. */
export default function Racine({ langue, erreur = false, children }: { langue: Langue; erreur?: boolean; children: React.ReactNode }) {
  return <html lang={langue} data-mode="clair" suppressHydrationWarning><body><script dangerouslySetInnerHTML={{ __html: mode + (langue === "fr" && !erreur ? choix : "") }} /><LangueDeLaPage langue={langue}>{children}</LangueDeLaPage></body></html>;
}
