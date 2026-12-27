# Research — SPEC 006.3

- **R-01 Chiffre = texte court.** `value` ≤ 15 caractères, avec au moins un chiffre ou un repère entre crochets.
  Conserve « 11 / 34 » et accepte « 85 % » ou « [À CONFIRMER] ». Écarté : entier (perd les résultats existants).
- **R-02 Compatibilité N-1 de `action_result`.** `V022_6` ajoute `value`, le remplit, rend `admitted` et `total`
  facultatifs. L'ancienne API continue d'écrire ses deux colonnes : un déclencheur calcule alors `value`. Elle ignore à
  l'affichage un résultat sans `admitted`. Retrait des colonnes et du déclencheur : version suivante.
- **R-03 JSON (`draft`, `action_revision.content`) non réécrit.** `ActionResult` sait lire `admitted` / `total` et en
  déduit `value`. Écarté : migration du JSON, qui modifierait des versions d'historique déclarées immuables.
- **R-04 Contrainte `action_published_complete`.** Recréée sans `title_ar`. La description française n'y est pas : des
  actions en ligne peuvent ne pas en avoir ; l'API l'exige à la prochaine publication.
- **R-05 Une directe.** `PUT /api/admin/actions/{id}/featured` `{version, featured}`. En ligne : colonnes publiées et
  brouillon éventuel changent ensemble, l'ancienne une est retirée avant (index unique partiel existant). Brouillon :
  version de travail seulement. L'opération change la version de l'action (verrou optimiste). En ligne, pas
  de version d'historique : c'est un réglage, comme l'ordre, et le journal le trace. Pour un brouillon, la version de
  travail change : elle entre dans l'historique comme un enregistrement.
- **R-06 Changement d'année.** À la publication, une action en ligne à la une qui change d'année perd la une si la
  nouvelle année en a déjà une. SPEC-006 le prévoyait ; le code prenait la place de l'autre.
- **R-07 Carte partagée `ui-action-card`.** Présentationnelle : date formatée, textes traduits reçus en entrée. Entrée
  `layout` : `auto` (site, bascule `lg:`), `phone` et `desktop` (aperçu, sans dépendre de la largeur de la fenêtre).
- **R-08 Photo de l'aperçu.** Construite depuis `Media.variants` ; pour une action à la une, l'aperçu utilise l'image
  de la carte dans un cadre 16:9 si la version « mise en avant » n'est pas exposée par l'API des médias.
- **R-09 Routes.** `/actions/:id` = fiche ; `/actions/new` et `/actions/:id/edit` = éditeur, une seule route (comme les
  actualités) pour garder l'écran et son message après la création.
- **R-10 Sélecteur de photo.** Variante `controls` de `ui-media-picker` : boutons et descriptions sans vignette, la carte
  d'aperçu servant d'image (planche PC).
