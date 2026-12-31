# Boîte à outils

Trente-trois outils du quotidien sur une seule page : fusionner un PDF, traduire un contrat, signer, chiffrer, convertir. Sans compte, et sans jamais envoyer un document.

Conçue et développée par **Amadou Doudou Wade**, coordonnateur IT et développeur full stack à Dakar. La plateforme d'origine est en service depuis décembre 2026 dans un groupe de plusieurs filiales. Ce dépôt en est la version publique : le nom, le logo, les suggestions et les chiffres montrés sont fictifs.

[Essayer les outils dans le portfolio](https://amadouwade.vercel.app/outils)

![L'accueil de la plateforme](docs/accueil.webp)

## Ce qu'elle fait

- **Documents PDF** : convertir vers Word, Excel et PowerPoint et retour, fusionner, organiser, redresser un scan de travers, rogner, comparer, remplir un formulaire, protéger, réparer, censurer.
- **Traduire** : PDF, Word, Excel, PowerPoint et images, entre le français et l'anglais, en gardant la mise en page.
- **Vie de bureau** : signature, factures en francs CFA, devises, QR code, lecture de livres à l'écran ou à voix haute, heures de prière.
- **Images et sécurité** : enlever un fond, lire le texte d'une photo, chiffrer un fichier, repérer un lien douteux.
- **Suggestions** : chacun propose une idée, avec son nom ou de façon anonyme, et vote pour celles des autres.
- **En direct** : collègues en ligne, outils les plus utilisés et documents préparés, sans compter aucun nom.

| En direct | Suggestions |
| --- | --- |
| ![Les collègues en ligne et les outils les plus utilisés](docs/en-direct.webp) | ![Les idées et leurs votes](docs/suggestions.webp) |

## Technique

Next.js 16 en pages statiques, React 19, TypeScript, Motion, CSS sans framework. Un petit service Node.js et PostgreSQL ne sert qu'aux suggestions et aux compteurs.

Quelques choix :

- **Tout se passe dans le navigateur** : pdf.js, pdf-lib, qpdf, Tesseract, ONNX Runtime et le moteur de traduction de Firefox tournent sur l'appareil, en WebAssembly quand il le faut.
- **De vrais fichiers** : un Word chiffré ici s'ouvre dans Word avec son mot de passe, un tableau traduit garde ses formules.
- **Censurer pour de bon** : le texte caché quitte le fichier, il n'est pas seulement recouvert.
- **Anonyme veut dire anonyme** : la base de données elle-même refuse un nom sur une demande anonyme.
- **Accessible** : clavier, lecteur d'écran, 320 pixels de large, mode sombre et animations réduites sont vérifiés par des tests.

```
src/components/          les pages et les fenêtres des outils
src/components/scenes/   les illustrations animées, dessinées en SVG
src/outils/              les calculs, sans affichage
src/data/                les textes, en français et en anglais
service/                 suggestions, votes et compteurs
public/moteurs/          les moteurs servis par le site, avec leurs licences
outillage/               mise en ligne sur un serveur Linux avec Nginx
tests/                   Playwright, et relecture des fichiers par d'autres logiciels
```

## L'essayer chez soi

Il faut Node.js 22. La version d'essai se passe de base de données : les suggestions et les chiffres sont inventés.

```bash
git clone https://github.com/amadoudwade/boite-a-outils.git
cd boite-a-outils
npm install
node outillage/modeles-traduction.mjs   # pour l'outil de traduction : 50 Mo, facultatif
npm run essai
```

La page s'ouvre sur http://localhost:3000.

## Licences

Les logiciels libres utilisés gardent leur licence, rangée à côté de chaque moteur dans `public/moteurs`.

© 2026 Amadou Doudou Wade. Code publié pour présenter mon travail : le lire et l'essayer est bienvenu, merci de demander avant de le réutiliser.
