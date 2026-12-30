# Tasks: Vues PC — rapports, subventions et transparence (SPEC 037)

- [x] T001 015.5 « Nouvelle subvention » : aperçu de la fiche, statut en boutons, raison du blocage, champs de la planche (`grant-form`, `bo-form-page`, logo du partenaire dans les options).
- [x] T002 015.4 « Rapports : synthèse » : en-tête, onglets, colonne « Transparence » et « Exports » (`reports-page`, `transparency-card`, `exports-card`).
- [x] T003 015.1 « Fiche d'une subvention » : en-tête, chiffres, carte « Subvention », « Rattacher des dépenses » dans la colonne, annulation (`grant-page`, `grant-allocate-dialog`).
- [x] T004 015.2 « Publier la transparence » : phrase, bailleurs, volets de réglages, aperçu sur le site (`transparency-editor`).
- [x] T005 Tests Vitest et parcours `grants`, `reports`, `transparency` en mobile et ordinateur.
- [x] T006 Revues (spec, sécurité, accessibilité et RTL, maquette), PR, CI.

## Écarts avec les planches, imposés par une règle

- Fiche : « À recevoir », convention, dépenses par catégorie et rappel sur les libellés (SPEC 015.1, FR-006 et FR-010).
- Transparence : aucun nom de donateur particulier (SPEC 015, FR-010) ; postes et textes arabes en volets ; lien « Ouvrir la page ».
- Nouvelle subvention : « Référence de la convention » et « Action concernée » gardées sur ordinateur (SPEC 015.1, FR-002).
- Fiche : lien « Recettes et autres dates » sous le rattachement (SPEC 015.1, FR-009).
- Transparence : « Bailleurs cités » et « Tous les bailleurs cochés sont publiés » au lieu de l'accord, qui n'est pas enregistré.
- Rapports : « État des cotisations » et export du bilan de l'exercice dans l'onglet « Catégories ».
- Non repris : en-tête commun du backoffice, phrase de résultat affichée en « suite du montant » avec « {suivant} », phrase d’explication du graphique (aucune source), onglets de la SPEC 015.3.
