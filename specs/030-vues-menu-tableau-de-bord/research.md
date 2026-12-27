# Recherche

## R-01 : une réponse pour les deux formats
- **Décision** : `GET /api/admin/dashboard` garde ses champs et l'ordre actuel des tâches ; les nouveaux champs
  s'ajoutent. L'ordre de FR-008 est appliqué par le front sur ordinateur ; le téléphone ignore les nouvelles natures.
- **Raison** : téléphone hors lot, une seule requête (FR-011). `actions` et `recentMessages`, lus seulement par la vue
  PC remplacée, sont retirés (le front les traite déjà comme facultatifs).
- **Écarté** : deux routes selon le format.

## R-02 : numéros de don
- **Décision** : nature `DONATION_NUMBERS` en plus ; sur ordinateur, son nombre est retiré de « paramètres à
  compléter », masqué s'il n'en reste aucun.
- **Raison** : le téléphone garde son affichage.

## R-03 : recherche globale
- **Décision** : `GET /api/admin/search?q=`, à la frappe (attente 250 ms), comparaison avec `SearchFold`, six résultats
  et le total ; sources selon le rôle (éditeur : actions et actualités ; trésorier : membres ; administrateur : tout).
- **Raison** : quelques centaines d'éléments au plus ; les actualités figurent dans la planche.
- **Écarté** : tout charger dans le navigateur (enverrait les noms des membres sans besoin) ; index dédié.

## R-04 : cotisations à relancer
- **Décision** : le nombre et le montant sont ceux de l'écran des relances (SPEC 014.3), pour égaler la vue ouverte.
  Tâche `DUES_TO_REMIND` (en retard ou partiels), trésorier et administrateur, sur ordinateur ; le téléphone garde
  `LATE_DUES` (en retard seuls, trésorier), inchangé.

## R-05 : mois à clôturer
- **Décision** : `MonthClosingService.overview().nextMonth` s'il est terminé ; détail tiré de ses vérifications.
  Administrateur seulement (lui seul clôture). L'écart n'est affiché que si chaque caisse a été comptée depuis le début
  du mois ; les écarts s'additionnent en valeur absolue. Sinon : « caisse pas encore comptée ».

## R-06 : menu
- **Décision** : l'ordre de la planche et « Mon compte » ne changent que le menu latéral ; la barre d'onglets et
  « Plus » gardent les leurs. Repli d'office par `matchMedia('(max-width: 1300px)')`, sans écrire le choix mémorisé.

## R-07 : journal sur la liste commune
- **Décision** : réutiliser `ui-data-list` et `shared/list/list-state` ; serveur : `tab`, `sort`, `direction`, nombres
  par onglet, `ids`, `export.xlsx` et `export.pdf` avec `common/listing`, comme la caisse. `export.csv` reste pour le
  téléphone. Tri par date en base ; par personne, action, détail ou domaine en mémoire, refusé au-delà de
  10 000 lignes (les noms et les phrases ne sont pas en base).
- **Écarté** : tri côté navigateur (50 000 lignes).

## R-08 : « Voir dans {vue} »
- **Décision** : table de correspondance côté front, domaine et type d'élément vers la route de la vue (la liste, pas
  l'élément) ; absente pour « Connexion » et « Autre ».
