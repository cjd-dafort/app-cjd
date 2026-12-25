# Recherche

## R-01 — Statut « Accordée » compatible avec la version précédente

- **Décision** : garder `status` (`ONGOING`, `CLOSED`) et ajouter `awaiting_start boolean`. Le domaine expose trois statuts : `CLOSED` si clôturée, sinon `GRANTED` si `awaiting_start`, sinon `ONGOING`.
- **Raison** : l'API N-1 lit `status` comme une énumération de deux valeurs ; une ligne `GRANTED` la ferait échouer après un retour arrière. Avec la colonne, elle voit « En cours ».
- **Écarté** : élargir la contrainte `CHECK` et écrire `GRANTED` ; le livrer en deux versions.

## R-02 — Nom du bailleur lié à un partenaire

- **Décision** : à l'enregistrement, un partenaire visible impose son nom dans `funder`. Partenaire masqué déjà lié : `funder` inchangé. La fiche, la liste et le rapport affichent le nom actuel du partenaire (`partnerName`), à défaut `funder`.
- **Raison** : la page « Transparence » et la version N-1 lisent `funder` ; le nom survit à la suppression du partenaire (SPEC 007.2).

## R-03 — Opérations rattachables

- **Décision** : `CashFigures.allocatable(...)` cherche dans la caisse ; `reports` lui passe les identifiants déjà rattachés à une subvention, exclus par tableau SQL. 100 lignes au plus, avec le total trouvé.
- **Raison** : le module `cashbook` ne connaît pas les rattachements (frontières Modulith).
- **Lot** : une transaction, subvention verrouillée pour exclure une clôture simultanée, chaque ligne passant par la règle existante d'`AllocationService`. La première opération refusée annule tout et est nommée. L'action déjà liée est conservée.

## R-04 — PDF et Excel remplacent l'impression et le CSV

- **Décision** : `report.pdf` et `report.xlsx` ; retrait de `report/export.csv` et de la page d'impression de la subvention.
- **Raison** : la spec fonctionnelle v1.4 et la planche demandent les deux fichiers ; garder quatre sorties pour un même rapport multiplierait les écarts. Le bilan, les cotisations et la transparence gardent leur impression.
- **Excel** : montants en nombres, dates en dates, textes jamais écrits comme formule. Feuilles « Synthèse », « Opérations », « Catégories ».

## R-05 — Rendu du PDF

- **Décision** : pages A4 dessinées avec `PrintText` (Java2D, 200 ppp) puis placées par PDFBox, comme `DueReceiptPdf`. Une page est dessinée, écrite puis libérée avant la suivante.
- **Conséquence** : texte non sélectionnable ; titre et langue du document renseignés.

## R-06 — Logo du partenaire

- **Décision** : `TeamApi.partnerLogo(id)` s'appuie sur `MediaApi.printImage(mediaId)`, qui rend le plus grand JPEG. Logo SVG ou illisible : le nom seul est imprimé.
- **Raison** : Java2D ne lit pas le SVG ; une bibliothèque de conversion serait lourde et élargirait la surface d'attaque.

## R-07 — Numéros de justificatifs

- **Décision** : calculés par l'API à la lecture (`receiptNumber`, « J-01 »), dans l'ordre date puis enregistrement, pour les dépenses ayant un justificatif. La référence permanente (`receiptReference`) reste dans l'Excel.
- **Raison** : une seule source pour l'écran et les deux fichiers ; rien à stocker ni à renuméroter.

## R-08 — Écrans

- **Formulaire** : coque `bo-form-page` (Annuler et Enregistrer selon le format). La clôture et la réouverture passent par le champ « Statut » ; les routes `close` et `reopen` sont retirées. La suppression reste en bas du formulaire, avec `bo-confirm-dialog`.
- **Convention après création** : si son envoi échoue, l'écran passe en modification de la subvention créée ; réessayer ne crée pas de doublon.
- **Rattacher** : `bo-form-dialog` (plein écran au téléphone, boîte sur ordinateur) ; le focus revient au bouton.
- **Justificatif** : la visionneuse `bo-receipt-viewer` s'ouvre sur la fiche ; l'API ajoute le type du fichier.
- **Exports** : téléchargés par `HttpClient` puis `saveBlob`, pour afficher l'attente et l'erreur sans quitter la fiche.
