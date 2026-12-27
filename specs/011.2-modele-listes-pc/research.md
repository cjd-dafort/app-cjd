# Research: Modèle commun des listes sur ordinateur

Aucune inconnue restante.

## R-01 Tableau écrit dans `ui`, sans dépendance

- **Décision** : `ui-data-list`, un vrai `<table>` dont les cellules sont des gabarits fournis par l'écran.
- **Pourquoi** : la pagination limite la page à 50 lignes ; ni virtualisation ni grille éditable ne sont utiles.
- **Écarté** : CDK Table (n'apporte ni tri, ni fiche, ni sélection) ; PrimeNG, AG Grid (poids, style).

## R-02 État de la liste

- **Décision** : une classe `ListState<Row>` à base de signaux : requête, page, tri, sélection, ligne ouverte. Elle reçoit les fonctions d'appel de l'écran. Recherche différée de 250 ms ; une réponse périmée est ignorée grâce à un numéro de requête.
- **Retour depuis une page entière** : `CashPage` reste montée quand une route enfant s'ouvre ; l'état est donc conservé sans rien écrire dans l'adresse. La recherche peut contenir un nom : elle n'entre pas dans l'historique du navigateur.
- **Écarté** : état dans l'adresse (données personnelles, plus de code) ; NgRx (interdit par `front.md`).

## R-03 Lignes « Auto » et absence de défilement

- **Décision** : `ResizeObserver` sur la zone de travail ; lignes = max(3, ⌊(hauteur − barres − en-tête) ÷ 44⌋), comme la planche. La première requête attend cette mesure. La page Caisse prend `100dvh` sur ordinateur ; seuls le tableau (nombre fixe de lignes) et le corps de la fiche peuvent défiler.
- **Changement de hauteur** : la page est recalculée pour garder à l'écran la première ligne visible.
- **Bandeau haut** : une seule ligne (disponible, solde de la période, comptes) au format `.kpi` de la planche, car les cartes actuelles ne tiennent pas en 760 px. Leur contenu définitif vient du lot 035. Il se masque sous 660 px de haut.
- **Largeur** : container queries ; colonnes `compact` masquées sous 641 px de tableau, `secondary` sous 860 px, `optional` sous 1390 px de fenêtre.

## R-04 Recherche sans accents ni majuscules

- **Décision** : colonne calculée `search_text` = `audit_fold(libellé + tiers)`, la fonction de la SPEC 011.1 ; `SearchFold` passe dans `common`. Chaque mot doit se trouver dans `search_text`, la catégorie ou un compte (repliés à la volée : quelques dizaines de noms). `%`, `_` et `\` sont échappés.
- **Compatibilité N-1** : colonne ajoutée et calculée par la base ; l'ancienne API ne la voit pas. Le déclencheur d'immuabilité n'est pas concerné, les lignes n'étant pas modifiées par un `UPDATE`.
- **Écarté** : extension `unaccent` (droits, ne traite pas les voyelles arabes) ; index trigramme (inutile à 5 000 lignes, à revoir si SC-002 échoue).

## R-05 Tri, page et nombres des onglets

- **Décision** : `sort=<colonne>,<asc|desc>`, colonnes en énumération fermée ; `t.id` départage toujours les égalités. Texte trié sur sa forme repliée, donc sans dépendre de la langue du serveur. Montant trié signé, comme il est affiché.
- **Nombres** : une seule requête `count(*) FILTER (…)` avec recherche et filtres, sans l'onglet. Une page trop grande est ramenée à la dernière.
- **Écarté** : pagination par curseur (la planche demande des numéros de page).

## R-06 Sélection

- **Décision** : toujours un ensemble d'identifiants. « Sélectionner les {n} » les demande à l'API (`/ids`, 10 000 au plus). Après une recherche, l'effectif est l'intersection avec ce même résultat ; une ligne redevenue visible retrouve sa coche, comme sur la planche.
- **Sécurité** : chaque action renvoie les identifiants **et** les filtres ; l'API recalcule l'intersection.
- **Écarté** : « tout sauf… » côté serveur (deux représentations à tester partout).

## R-07 Validation groupée

- **Décision** : deux appels. L'aperçu renvoie les dépenses éligibles avec leur version, leur total et le nombre d'écartées par raison ; la validation reçoit ces couples identifiant et version. Une transaction, une ligne de journal par dépense.
- **Solde** : les dépenses sont traitées par date ; le solde de chaque compte est diminué au fur et à mesure. Celle qui le rendrait négatif est écartée, pas confirmée d'office.
- **Concurrence** : une ligne changée depuis l'aperçu est comptée comme écartée. Un conflit pendant l'écriture annule tout (409) et invite à recommencer.
- **Écarté** : n appels depuis le navigateur (résultat partiel si le réseau coupe).

## R-08 Excel et PDF

- **Décision** : `POST …/export.xlsx` et `…/export.pdf`, car 10 000 identifiants ne tiennent pas dans une adresse ; téléchargement par `saveBlob`. L'entrée proposait `GET`.
- **Excel** : fastexcel, montants en nombres, dates en dates, textes jamais interprétés comme formules.
- **PDF** : A4 paysage, titre, filtres en clair sans la recherche, en-tête répété, « page x sur y ». Texte écrit par PDFBox avec Readex Pro ; les cellules arabes, ou sans glyphe, sont tracées en contours par Java2D, qui met l'arabe en forme.
- **Écarté** : pages en images comme `GrantReportPdf` (plus de 300 pages pour 10 000 lignes : trop lourd et trop lent) ; impression par le navigateur (l'export ne serait pas journalisé).
- **CSV** : conservé pour le téléphone.

## R-09 Fiche à droite

- **Décision** : `TransactionDetail` reçoit une entrée `panel` et reprend sa disposition étroite. Une seule logique de décision pour la page et la fiche.
- **Précédente et suivante** : en bout de page, la page voisine est chargée puis sa première ou sa dernière ligne s'ouvre.
- **Bouton doré** : celui de l'en-tête devient ordinaire dès qu'une fiche est ouverte.
- **Liens existants** : `/cash?status=PENDING` (tableau de bord) ouvre l'onglet « À valider » ; `/cash/:id` reste une page entière.

## R-10 Filtre « Période » de la Caisse

- **Décision** : sur ordinateur, aucune période par défaut, comme la planche ; les choix livrés restent (« Ce mois-ci », « Mois précédent », « Exercice en cours »). Sans période, le libellé est « Solde de la période » (SPEC 013, FR-019). Le téléphone garde « Ce mois-ci ».
- **Statut** : « Rejetée » et « Annulée » restent proposées en plus des trois statuts de la planche, sinon ces opérations seraient introuvables.

## R-11 Contrôles communs (SC-001)

- **Décision** : `describeListContract(…)` (Vitest) et `expectListContract(page, …)` (Playwright) reçoivent la configuration d'une liste et vérifient tri, filtre, pagination, sélection, clavier et absence de défilement. Chaque lot les appelle.
