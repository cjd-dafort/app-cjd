# Research

## R-01 Droits de l'éditeur sur l'accroche et le constat
- Décision : `hasAnyRole('ADMIN','EDITOR')` sur les contrôleurs et les règles d'URL (`HeroAuthorizations`,
  `FindingsAuthorizations`), gardes de routes et menu alignés.
- Raison : vues 004.2 / 005.1, spec fonctionnelle point n° 36. Alternative (administrateur seul) : SPEC 004/005
  initiales, remplacées.

## R-02 Limite de 4 résultats
- Décision : validation à 4 à l'enregistrement et à la publication ; pas de migration destructive.
- Raison : point n° 34. Une version à plus de 4 reste lisible et publiée ; l'écran demande de retirer des lignes.

## R-03 Ratios de cadrage
- Décision : `Slot.HERO` 27:20 (1,35:1), `ACTION` 12:7 et 16:9, `NEWS` 12:7. `MediaFormatUpgrade` reprend au démarrage
  les médias au format précédent : la zone enregistrée est réduite au nouveau ratio, centrée ; l'original est gardé.
- Raison : vues 004.3 / 006.4. Sans reprise, les zones enregistrées échoueraient à la validation.
- Conséquence : les photos déjà en ligne sont rognées un peu différemment sur le site.
- Compatibilité N-1 : aucune colonne modifiée ; les versions d'image sont nommées par révision.

## R-04 Listes actions et actualités
- Décision : `data-list` de la SPEC 011.2 avec fiche à droite, comme les vues 031 et 033. Filtres et tri côté client
  (volumes faibles, liste déjà chargée en entier).

## R-05 Aperçu en direct de l'accroche
- Décision : rendre le composant du site public dans le backoffice (SPEC-004.2/FR-001), à partir de la saisie.
