# Research — SPEC 010.2

## R1. Photo exigée
- **Décision** : `NewsValidation.forPublication` ajoute l'erreur `coverId`. La contrainte SQL `news_online_complete` reste telle quelle.
- **Raison** : entrée de spec ; les lignes en ligne sans photo existent et la version N-1 doit rester compatible : pas de migration.

## R2. « Brouillon » sur une actualité en ligne ou programmée
- **Décision** : en ligne, `PUT` seul (site inchangé) ; programmée, `unschedule` puis `PUT`. Aucune nouvelle route.

## R3. « Aperçu »
- **Décision** : boîte de dialogue dans le backoffice (article, texte rendu par `preview-body`, partage par `share-preview`).
- **Écarté** : page d'aperçu du site avec lien signé (004.1) : routes publiques et site à étendre, hors périmètre.

## R4. Carte d'aperçu
- **Décision** : `ui-news-card`, présentation seule ; le site l'enveloppe (libellé et lien).

## Écarts avec les planches
- « G » de la planche PC et « B » de la planche mobile : suivis chacun.
- Description de la photo, « Supprimer la photo », « Dépublier », « Abandonner les modifications », « Supprimer le brouillon » : non dessinés, conservés.
- Carte d'aperçu au téléphone : ajoutée (entrée de spec).
