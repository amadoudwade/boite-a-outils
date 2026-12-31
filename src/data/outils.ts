import { l, type L } from "./langue";

export type IdOutil = "qr" | "fusion" | "images-pdf" | "extraire" | "numeroter" | "compresser" | "recadrer" | "signature" | "motdepasse" | "texte" | "chiffrer" | "connexion" | "cahier" | "monnaie" | "devises" | "prudence" | "telephone" | "pdf-word" | "modifier" | "compresser-pdf" | "pdf-images" | "detourage" | "image-texte" | "facture" | "priere" | "organiser" | "entete" | "proteger" | "comparer" | "formulaire" | "lire" | "traduire" | "redresser";
export type Outil = { id: IdOutil; f: string; icone: string; nom: L; phrase: L };
export const quais: { id: string; nom: L; mot: L }[] = [
  { id: "pdf", nom: l("Documents PDF", "PDF documents"), mot: l("Convertir, corriger, alléger, assembler.", "Convert, edit, compress, assemble.") },
  { id: "bureau", nom: l("Vie de bureau", "Office life"), mot: l("Ce que l'on cherche toujours au mauvais moment.", "What you always need at the wrong moment.") },
  { id: "image", nom: l("Images", "Images"), mot: l("Détourer, lire, alléger, recadrer.", "Cut out, read, compress, crop.") },
  { id: "securite", nom: l("Sécurité et réseau", "Security and network"), mot: l("Protéger, vérifier, réagir.", "Protect, check, react.") },
];
/** Les tickets mis en avant à la gare de l'accueil, dans cet ordre. */
export const vedettes: IdOutil[] = ["devises", "monnaie", "qr", "signature"];
/** Ceux que l'accueil ne montre pas, pour rester court : on les trouve sur la page Outils. */
export const reserves: IdOutil[] = ["texte", "priere"];
/** Les outils absents de l'accueil : trois d'entre eux, tirés au sort, sont cités sous « Voir les outils ». */
export const aussi: [IdOutil, L][] = [["priere", l("les heures de prière", "prayer times")], ["prudence", l("les liens douteux", "suspicious links")], ["motdepasse", l("les mots de passe solides", "strong passwords")], ["chiffrer", l("les fichiers protégés", "protected files")], ["telephone", l("le contrôle du téléphone", "phone check-ups")], ["connexion", l("le test de connexion", "connection tests")], ["texte", l("le compteur de mots", "word counts")]];
export const outils: Outil[] = [
  { id: "qr", f: "bureau", icone: "qr", nom: l("Créateur de QR code", "QR code maker"), phrase: l("Un lien, un Wi-Fi ou une conversation WhatsApp, prêt à imprimer.", "A link, a Wi-Fi network or a WhatsApp chat, ready to print.") },
  { id: "facture", f: "bureau", icone: "facture", nom: l("Facture, devis, proforma", "Invoice, quote, proforma"), phrase: l("En francs CFA, avec TVA, acompte et montant en lettres.", "In CFA francs, with VAT, deposit and amount in words.") },
  { id: "pdf-word", f: "pdf", icone: "echange", nom: l("Convertir un PDF", "Convert a PDF"), phrase: l("Word, Excel et PowerPoint en PDF, et le chemin inverse.", "Word, Excel and PowerPoint to PDF, and back again.") },
  { id: "modifier", f: "pdf", icone: "retouche", nom: l("Modifier un PDF", "Edit a PDF"), phrase: l("Changer le texte, déplacer une image, surligner ou censurer.", "Change text, move an image, highlight or redact.") },
  { id: "entete", f: "pdf", icone: "entete", nom: l("En-tête et pied de page", "Header and footer"), phrase: l("Poser votre logo, vos coordonnées ou une image en haut et en bas d'un PDF, d'un Word ou d'un Excel.", "Add your logo, contact details or an image at the top and bottom of a PDF, Word or Excel file.") },
  { id: "organiser", f: "pdf", icone: "pages", nom: l("Organiser un PDF", "Organise a PDF"), phrase: l("Déplacer, tourner, rogner ou supprimer des pages, réunir des fichiers.", "Move, rotate, crop or delete pages, combine files.") },
  { id: "redresser", f: "pdf", icone: "aplomb", nom: l("Redresser un PDF", "Straighten a PDF"), phrase: l("Remettre droites les pages scannées de travers.", "Level pages that were scanned at an angle.") },
  { id: "compresser-pdf", f: "pdf", icone: "plume", nom: l("Alléger ou réparer un PDF", "Compress or repair a PDF"), phrase: l("Le passer sous 1, 2 ou 5 Mo, ou sauver un fichier abîmé.", "Bring it under 1, 2 or 5 MB, or rescue a damaged file.") },
  { id: "fusion", f: "pdf", icone: "couches", nom: l("Fusionner des PDF", "Merge PDFs"), phrase: l("Réunir plusieurs fichiers en un seul, dans l'ordre choisi.", "Combine several files into one, in the order you choose.") },
  { id: "images-pdf", f: "pdf", icone: "image", nom: l("Numériser, images en PDF", "Scan, images to PDF"), phrase: l("Photographier un papier, le redresser et en faire un PDF.", "Photograph a paper, straighten it and make a PDF.") },
  { id: "extraire", f: "pdf", icone: "ciseaux", nom: l("Extraire des pages", "Extract pages"), phrase: l("Garder seulement les pages utiles d'un PDF.", "Keep only the pages you need from a PDF.") },
  { id: "pdf-images", f: "pdf", icone: "image", nom: l("PDF en images", "PDF to images"), phrase: l("Chaque page devient une image, à envoyer sur WhatsApp.", "Each page becomes an image to send on WhatsApp.") },
  { id: "numeroter", f: "pdf", icone: "pdf", nom: l("Filigrane et numéros", "Watermark and numbers"), phrase: l("Un texte ou un logo en transparence, et des numéros de page.", "A see-through text or logo, and page numbers.") },
  { id: "proteger", f: "pdf", icone: "cadenas", nom: l("Protéger ou déverrouiller un PDF", "Protect or unlock a PDF"), phrase: l("Mettre un mot de passe, ou retirer celui que vous connaissez.", "Add a password, or remove one that you know.") },
  { id: "comparer", f: "pdf", icone: "loupe", nom: l("Comparer deux documents", "Compare two documents"), phrase: l("Voir ce qui a changé entre deux versions d'un PDF ou d'un Word.", "See what changed between two versions of a PDF or Word file.") },
  { id: "traduire", f: "pdf", icone: "langues", nom: l("Traduire un document", "Translate a document"), phrase: l("PDF, Word, Excel, PowerPoint, image ou texte, du français à l'anglais et retour.", "PDF, Word, Excel, PowerPoint, image or text, between French and English.") },
  { id: "formulaire", f: "pdf", icone: "cahier-vide", nom: l("Formulaires PDF", "PDF forms"), phrase: l("Remplir un formulaire, ou en créer un à partir d'un document.", "Fill in a form, or create one from a document.") },
  { id: "detourage", f: "image", icone: "detourage", nom: l("Enlever le fond d'une photo", "Remove a photo background"), phrase: l("Fond transparent, blanc ou flouté, pour une personne ou un objet.", "Transparent, white or blurred background, for a person or an object.") },
  { id: "image-texte", f: "image", icone: "scan", nom: l("Image en texte", "Image to text"), phrase: l("Récupérer le texte d'une photo ou d'un PDF scanné.", "Get the text out of a photo or a scanned PDF.") },
  { id: "compresser", f: "image", icone: "image", nom: l("Compresser une image", "Compress an image"), phrase: l("Alléger une photo et changer de format avant de l'envoyer.", "Make a photo lighter and change its format before sending.") },
  { id: "recadrer", f: "image", icone: "cadre", nom: l("Recadrer pour les réseaux", "Crop for social media"), phrase: l("LinkedIn, Instagram, WhatsApp, YouTube, ou photo d'identité.", "LinkedIn, Instagram, WhatsApp, YouTube, or an ID photo.") },
  { id: "signature", f: "bureau", icone: "stylo", nom: l("Signature manuscrite", "Handwritten signature"), phrase: l("Signer au doigt ou au clavier, puis l'apposer sur un PDF ou un Word.", "Sign with a finger or the keyboard, then place it on a PDF or Word file.") },
  { id: "motdepasse", f: "securite", icone: "cle", nom: l("Mot de passe solide", "Strong password"), phrase: l("Créer un mot de passe ou une phrase secrète, avec sa résistance.", "Create a password or a passphrase, and see how strong it is.") },
  { id: "chiffrer", f: "securite", icone: "cadenas", nom: l("Chiffrer un fichier", "Encrypt a file"), phrase: l("Protéger un fichier par mot de passe avant de l'envoyer.", "Protect a file with a password before sending it.") },
  { id: "prudence", f: "securite", icone: "bouclier", nom: l("Lien ou PDF douteux", "Suspicious link or PDF"), phrase: l("Repérer les pièges avant de cliquer ou d'ouvrir.", "Spot the traps before you click or open.") },
  { id: "telephone", f: "securite", icone: "portable", nom: l("Contrôle du téléphone", "Phone check-up"), phrase: l("Écran, tactile, son, micro, caméras et capteurs, avec un bilan.", "Screen, touch, sound, microphone, cameras and sensors, with a report.") },
  { id: "connexion", f: "securite", icone: "signal", nom: l("Diagnostic de connexion", "Connection check"), phrase: l("Mesurer la réactivité du réseau et lire les informations de l'appareil.", "Measure network responsiveness and read device information.") },
  { id: "lire", f: "bureau", icone: "livre", nom: l("Lire un livre ou un document", "Read a book or document"), phrase: l("EPUB, PDF, Word ou texte : lire à l'écran, écouter, et reprendre plus tard.", "EPUB, PDF, Word or text: read on screen, listen, and resume later.") },
  { id: "texte", f: "bureau", icone: "texte", nom: l("Compter et nettoyer un texte", "Count and clean text"), phrase: l("Mots, caractères, temps de lecture, espaces en trop et casse.", "Words, characters, reading time, extra spaces and case.") },
  { id: "cahier", f: "bureau", icone: "dossier", nom: l("Cahier des charges express", "Quick specifications"), phrase: l("Répondre à huit questions pour obtenir une première trame.", "Answer eight questions to get a first outline.") },
  { id: "devises", f: "bureau", icone: "echange", nom: l("Devises en direct", "Live currencies"), phrase: l("Convertir 22 devises au cours du moment et suivre leur évolution.", "Convert 22 currencies at the current rate and follow how they move.") },
  { id: "monnaie", f: "bureau", icone: "monnaie", nom: l("Francs CFA, euros et TVA", "CFA francs, euros and VAT"), phrase: l("Convertir au taux fixe et passer du hors taxe au toutes taxes.", "Convert at the fixed rate and move between net and gross.") },
  { id: "priere", f: "bureau", icone: "croissant", nom: l("Heures de prière", "Prayer times"), phrase: l("Les villes du Sénégal et d'ailleurs, la prochaine prière et le calendrier du mois.", "Cities in Senegal and beyond, the next prayer and the monthly calendar.") },
];
