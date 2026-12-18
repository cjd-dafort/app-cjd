# ADR-0010 — Rendu des cartes de membre : Java2D et PDFBox plutôt qu'OpenHTMLtoPDF

- Statut : accepté
- Date : 2026-12-17
- Spec : `specs/021-cartes-membre/` (research R-01, R-02)

## Contexte

La SPEC 021 v1.4 cite OpenHTMLtoPDF et Thymeleaf pour produire la carte de membre (PDF d'une carte, planche A4 de
10 cartes, image pour WhatsApp). La carte est bilingue : nom du club, attestation et libellés en arabe doivent être mis
en forme (ligatures) et ordonnés de droite à gauche.

## Décision

- Recto et verso dessinés en **Java2D** (`TextLayout`, `LineBreakMeasurer`) aux coordonnées de la planche
  `Carte-Membre` ; le JDK met en forme l'arabe (HarfBuzz intégré) avec des polices OFL fusionnées latin + arabe
  (`api/src/main/resources/fonts/cards/`).
- **Un seul rendu** sert au PNG (300 dpi) et aux PDF : carte seule (2 pages de 89,6 × 58 mm, fond perdu de 2 mm,
  600 dpi) et planche A4 (2 × 5, rectos puis versos en ordre miroir, traits de coupe), assemblés par **Apache PDFBox**.
- QR code **ZXing** (niveau M), dessiné en un seul tracé sans anticrénelage pour rester lisible.

## Conséquences

- Dépendances ajoutées côté API : `org.apache.pdfbox:pdfbox`, `com.google.zxing:core` (Apache-2.0).
- Le texte des PDF n'est pas sélectionnable (images) : sans effet pour une carte.
- OpenHTMLtoPDF écarté : LGPL-2.1 (copyleft à faire valider), mise en forme arabe dépendant d'ICU4J.
