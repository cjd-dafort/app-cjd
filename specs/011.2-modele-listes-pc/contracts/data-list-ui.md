# Contrat : `ui-data-list`

Présentation seule : ni appel réseau, ni service métier.

## Entrées et sorties

| Entrées | Sorties |
|---|---|
| `label`, `columns`, `rows`, `rowId`, `rowLabel` | `sortChange` |
| `tabs`, `tab` ; `query`, `searchPlaceholder` ; `filters` | `tabChange`, `queryChange`, `filterChange`, `clear` |
| `total`, `page`, `pageSize`, `sort`, `direction` | `pageChange`, `pageSizeChange`, `fitChange` |
| `selected`, `selectedCount`, `actions` | `selectionChange`, `selectAll`, `action` |
| `openId`, `hasPrevious`, `hasNext`, `detailTitle`, `detailSubtitle` | `open`, `close`, `previous`, `next` |
| `status` : `loading`, `ready`, `error` ; `error`, `emptyText` ; `exportable`, `exporting` | `retry`, `export` (`xlsx` ou `pdf`) |

Méthode : `focusList()`, quand la commande qui avait le focus a disparu.

Gabarits : `ng-template uiCell="<colonne>"` par colonne, `[uiListDetail]` pour la fiche.

## Textes

| Élément | Texte |
|---|---|
| Aucun résultat | « Aucun résultat pour ces filtres » ; « Modifiez la recherche ou effacez les filtres pour revoir la liste. » ; « Effacer les filtres » |
| Pied | « 1 à 10 sur 52 », « 0 résultat », « Lignes », « Auto (8) », 10, 25, 50 |
| Pagination | « Première page », « Page précédente », « Page {n} », « Page suivante », « Dernière page » |
| Sélection | « 1 ligne sélectionnée », « {n} lignes sélectionnées », « Sélectionner les {n} », « Annuler la sélection » |
| Cases | « Tout sélectionner sur cette page », « Sélectionner {ligne} » |
| Export | « Exporter », « Excel (.xlsx) », « PDF à imprimer », « {n} lignes, filtres compris », « {n} lignes sélectionnées » |
| Fiche | « Ligne précédente », « Ligne suivante », « Fermer le détail » |

## Clavier et lecteur d'écran

- Onglets : `role="tab"`, une seule tabulation, flèches (inversées en RTL).
- Tri : bouton dans le titre, `aria-sort` sur la colonne.
- Ligne : le bouton du titre ouvre la fiche (`aria-expanded`) ; un clic ailleurs sur la ligne aussi, sauf sur la case.
- Fiche : `<aside>` nommé ; le focus va à son titre à l'ouverture et revient à la ligne à la fermeture. Échap ferme d'abord le menu d'export, puis la fiche ; un dialogue ouvert garde la priorité.
- Résultat annoncé par une région `role="status"` après recherche, filtre ou page.
- Nombre de lignes sélectionnées et titre de la fiche atteinte par les flèches : annoncés aussi.
- Animations supprimées avec `prefers-reduced-motion`.

## Dimensions

Ligne 44 px, en-tête 38 px, fiche 348 px (328 px sous 1390 px, 380 px au-dessus du tableau sous 1180 px). Moins de lignes que la place disponible : la carte
s'ajuste au contenu. Tableau de moins de 641 px (fiche ouverte, petit écran) : colonnes `compact` masquées, « Exporter » et
« Effacer » réduits à leur icône, sans perdre leur nom.
