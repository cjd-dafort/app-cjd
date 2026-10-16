# Data model — Constat et résultats

## Table `findings` (migration `V005__findings.sql`)

Une seule ligne, créée par la migration, **sans contenu** (principe V).

| Colonne | Type | Contrainte | Rôle |
|---|---|---|---|
| `id` | smallint | PK, `CHECK (id = 1)` | singleton |
| `title_fr`, `title_ar` | text | `NULL` ou non blanc, ≤ 140 | titre publié |
| `explanation_fr`, `explanation_ar` | text | `NULL` ou non blanc, ≤ 600 | texte d'explication publié |
| `key_figures` | jsonb | `NOT NULL DEFAULT '[]'`, tableau, `jsonb_array_length ≤ 2` | chiffres de départ publiés, dans l'ordre |
| `exam_results` | jsonb | `NOT NULL DEFAULT '[]'`, tableau, `jsonb_array_length ≤ 8` | résultats publiés, dans l'ordre |
| `draft` | jsonb | `NULL` = identique à la version publiée | version de travail complète |
| `status` | text | `CHECK IN ('DRAFT','PUBLISHED','PUBLISHED_MODIFIED')` | état affiché |
| `version` | integer | `NOT NULL DEFAULT 0` | verrou optimiste |
| `updated_by`, `published_by` | uuid | `NULL`, FK → `users(id)` | auteurs |
| `updated_at`, `published_at` | timestamptz | `NULL` | dates |

Valeur initiale : `INSERT INTO findings (id, status) VALUES (1, 'DRAFT')`.

## JSON

Élément de `key_figures` :

```json
{ "value": "14 %", "label": { "fr": "…", "ar": "…" } }
```

Élément de `exam_results` :

```json
{ "admitted": 11, "total": 34, "label": { "fr": "…", "ar": "…" }, "toConfirm": false }
```

`draft` :

```json
{
  "title":       { "fr": "…", "ar": "…" },
  "explanation": { "fr": "…", "ar": "…" },
  "keyFigures":  [ …éléments ci-dessus… ],
  "examResults": [ …éléments ci-dessus… ]
}
```

Clé absente ou `null` = champ vide ; liste absente = liste vide. Désérialisé dans les records `FindingsContent`,
`KeyFigure`, `ExamResult` (avec `BilingualText` de `common`).

## États et transitions

Identiques à l'accroche (specs/004-page-accueil/data-model.md, « États et transitions ») : `DRAFT` → (publier) →
`PUBLISHED` ⇄ `PUBLISHED_MODIFIED` ; une saisie remise à l'identique de la version publiée supprime le brouillon ;
publier sans brouillon → 409.

**Version de travail effective** = `draft` s'il existe, sinon la version publiée.

## Règles de validation

| Règle | Quand | Champ d'erreur | Message |
|---|---|---|---|
| Titre ≤ 140, explication ≤ 600, valeur ≤ 12, libellé de chiffre ≤ 80, libellé de résultat ≤ 160 (points de code, NFC) | enregistrer, publier | `title.fr`, `keyFigures[0].label.ar`… | « N caractères au plus » |
| Aucun caractère de contrôle ni de formatage bidirectionnel invisible | enregistrer | idem | « Caractères non autorisés » |
| ≤ 2 chiffres de départ / ≤ 8 résultats | enregistrer | `keyFigures` / `examResults` | « 2 maximum » / « 8 maximum » |
| Valeur d'un chiffre renseignée | enregistrer | `keyFigures[i].value` | « Valeur obligatoire » |
| Admis et total renseignés, entiers | enregistrer | `examResults[i].admitted` / `.total` | « Nombre entier attendu » |
| `1 ≤ total ≤ 100000` | enregistrer | `examResults[i].total` | « Entre 1 et 100 000 » |
| `0 ≤ admitted ≤ total` | enregistrer | `examResults[i].admitted` | « Le nombre d'admis ne peut pas dépasser le total » (« Nombre positif attendu » si < 0) |
| Titre et explication français renseignés | publier | `title.fr`, `explanation.fr` | « À renseigner pour publier » |
| Libellé français de chaque élément présent | publier | `keyFigures[i].label.fr`, `examResults[i].label.fr` | « À renseigner pour publier » |
| `version` de la requête = `version` en base | enregistrer, publier | 409 | « Une autre personne a modifié le constat. Rechargez la page. » |

**Avertissements** (version de travail, renvoyés par `GET` et par la publication) :

- `emptyArFields` : chemins des champs arabes vides dont le français est rempli (`title`, `explanation`,
  `keyFigures[0].label`, `examResults[2].label`).
- `toConfirmCount` : nombre de résultats `toConfirm` de la version de travail ; l'écran liste leurs libellés FR dans la
  confirmation.

## Entités applicatives

- **`Findings`** (`@Entity`, étend `PublishableContent`) : `title`, `explanation` en `BilingualText` embarqués,
  `keyFigures` / `examResults` en `List<…>` `jsonb`, `draft` en `FindingsContent` `jsonb`. Méthodes :
  `contentPublished()`, `workingVersion()`, `hasDraft()`, `saveDraft(content, actor, when)`, `publish(actor, when)`.
- **`FindingsContent`** (record) : `title`, `explanation`, `keyFigures`, `examResults` ; `empty()`,
  `emptyArFields()`, `toConfirmCount()`.
- **`KeyFigure`** (record) : `value`, `label`.
- **`ExamResult`** (record) : `admitted` (`Integer`, `null` = non saisi), `total` (`Integer`), `label`, `toConfirm`.
- **`FindingsDisplay`** (record, `content.api`) : `title`, `explanation` (`null` si vide), `keyFigures` (`value`,
  `label`), `examResults` (`admitted`, `total`, `label`, `toConfirm`) filtrés par langue, `preview`.

## Journal d'activité

| Action | Libellé |
|---|---|
| `findings.saved` | « Constat et résultats : version de travail enregistrée » |
| `findings.published` | « Constat et résultats : publiés » |

Type `FINDINGS`, identifiant `1`. Jamais de contenu dans le libellé.
