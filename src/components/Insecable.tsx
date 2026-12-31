/** Un titre où un mot composé (« avez-vous », « Parlons-en ») ne se coupe jamais en deux lignes. */
export default function Insecable({ texte }: { texte: string }) {
  return texte.split(/(\S*\w-\w\S*)/).map((m, i) => (i % 2 ? <span key={i} style={{ whiteSpace: "nowrap" }}>{m}</span> : m));
}
