# Data model — Page d'accueil : accroche

## Table `accroche` (migration `V004__accroche.sql`)

Une seule ligne, créée par la migration, **sans contenu** (principe V). Aucune ligne n'est jamais ajoutée ni supprimée.

| Colonne | Type | Contrainte | Rôle |
|---|---|---|---|
| `id` | smallint | PK, `CHECK (id = 1)` | singleton |
| `titre_fr`, `titre_ar` | text | `NULL` ou non blanc, ≤ 90 caractères | titre publié |
| `mot_valeur_fr`, `mot_valeur_ar` | text | `NULL` ou non blanc, ≤ 90 | mot en or publié |
| `intro_fr`, `intro_ar` | text | `NULL` ou non blanc, ≤ 220 | texte d'introduction publié |
| `bouton1_fr`, `bouton1_ar` | text | `NULL` ou non blanc, ≤ 24 | libellé du bouton principal publié |
| `bouton2_fr`, `bouton2_ar` | text | `NULL` ou non blanc, ≤ 24 | libellé du bouton secondaire publié |
| `photo_id` | uuid | `NULL`, FK → `media(id)` `ON DELETE RESTRICT` | photo publiée |
| `brouillon` | jsonb | `NULL` = « identique à la version publiée » | version de travail (voir ci-dessous) |
| `statut` | text | `CHECK IN ('BROUILLON','PUBLIE','PUBLIE_MODIFIE')` | état affiché |
| `version` | integer | `NOT NULL DEFAULT 0` | numéro de version (`@Version`, concurrence) |
| `modifie_par` | uuid | `NULL`, FK → `utilisateur(id)` | auteur de la dernière modification du brouillon |
| `modifie_le` | timestamptz | `NULL` | date de cette modification |
| `publie_par` | uuid | `NULL`, FK → `utilisateur(id)` | auteur de la dernière publication |
| `publie_le` | timestamptz | `NULL` | date de cette publication |

Les contraintes de longueur dupliquent celles de l'API : la base reste la dernière barrière (une ligne ne peut pas être
écrite hors limite, même par un script). `char_length` compte des points de code, comme l'API (R-07).

Valeur initiale : `INSERT INTO accroche (id, statut) VALUES (1, 'BROUILLON')`.

## Brouillon (`brouillon jsonb`)

Instantané **complet** de la version de travail, jamais un différentiel :

```json
{
  "titre":      { "fr": "…", "ar": "…" },
  "motValeur":  { "fr": "…", "ar": "…" },
  "intro":      { "fr": "…", "ar": "…" },
  "bouton1":    { "fr": "…", "ar": "…" },
  "bouton2":    { "fr": "…", "ar": "…" },
  "photoId":    "uuid"
}
```

Toute clé absente ou `null` = champ vide. Pas de FK sur `photoId` (JSON) : c'est le `FournisseurUsageMedias` qui protège
la photo d'une suppression (R-10). Le JSON est désérialisé dans un `record ContenuAccroche`, qui porte aussi les règles
de validation.

## États et transitions

> **Vocabulaire** : « Brouillon » (avec majuscule) est l'**état** « jamais publiée » affiché à l'écran. La colonne
> `brouillon` et le mot « version de travail » désignent le contenu en cours de modification, qui existe aussi pour une
> accroche déjà publiée (état « Modifications non publiées »).

```text
                 enregistrer(≠ publié)                 publier()
   BROUILLON ───────────────────────────► BROUILLON ─────────────────► PUBLIE
  (jamais publié,                    (brouillon présent,           (brouillon = NULL)
   brouillon NULL ou rempli)          publie_le NULL)                  │
                                                                       │ enregistrer(≠ publié)
                                                                       ▼
                                                                PUBLIE_MODIFIE
                                                                       │
              enregistrer(= publié) ───────────────────────────────────┤ (brouillon ramené à NULL)
                                                                       ▼
                                                                    PUBLIE
```

| Situation | `publie_le` | `brouillon` | `statut` |
|---|---|---|---|
| Rien d'enregistré ni de publié | `NULL` | `NULL` | `BROUILLON` |
| Enregistré, jamais publié | `NULL` | rempli | `BROUILLON` |
| Publié, rien changé depuis | non nul | `NULL` | `PUBLIE` |
| Publié, puis modifié et enregistré | non nul | rempli | `PUBLIE_MODIFIE` |
| Publié, puis modifié et remis à l'identique | non nul | `NULL` | `PUBLIE` |

**Version de travail effective** = `brouillon` s'il existe, sinon la version publiée. C'est elle que l'écran charge et
que l'aperçu affiche.

`enregistrer` : incrémente `version` seulement si le contenu change ; `modifie_par` / `modifie_le` ne changent que dans
ce cas. L'événement de journal est publié à chaque enregistrement accepté (SC-006), modifié ou non.
`publier` : exige les règles ci-dessous, copie le brouillon dans les colonnes, `brouillon = NULL`, `publie_par` /
`publie_le` = acteur / maintenant, `statut = PUBLIE`, `version` + 1. Publier sans brouillon (`brouillon IS NULL`) n'a
rien à publier : la réponse est **409** « Aucune modification à publier » (la version de travail est déjà la version en
ligne, ou rien n'a encore été enregistré).

## Règles de validation

| Règle | Quand | Erreur (champ) |
|---|---|---|
| Titre ≤ 90, mot ≤ 90, intro ≤ 220, boutons ≤ 24 (points de code, NFC) | enregistrer, publier | « 220 caractères au plus » (champ concerné) |
| Texte sans caractère de contrôle ni de formatage bidirectionnel invisible | enregistrer | « Caractères non autorisés » |
| Mot ∈ titre de la même langue, après NFC, casse comprise | enregistrer, publier | « Doit apparaître tel quel dans le titre » (`motValeur.fr` / `.ar`) |
| `photoId` existe et son emplacement est `ACCROCHE` | enregistrer, publier | « Photo inconnue » / « Cette photo n'est pas prévue pour l'accroche » |
| Titre, intro, bouton 1, bouton 2 en français renseignés | publier | « À renseigner pour publier » (champ) |
| Photo choisie | publier | « Choisissez une photo pour publier » (`photoId`) |
| Description FR de la photo présente | publier | « Description française manquante » (`photoId`) |
| Description AR de la photo présente | publier | « Description arabe manquante » (`photoId`) |
| `version` de la requête = `version` en base | enregistrer, publier | 409 (`modifiePar`, `modifieLe`) |

Champs arabes de texte vides alors que le français est rempli : **avertissement**, pas erreur (`champsArVides`).
Les champs `motValeur` ne comptent que si le mot français est renseigné.

**Complétude AR** : `remplis_ar / remplis_fr` sur les champs `titre`, `intro`, `bouton1`, `bouton2` (et `motValeur` s'il
est renseigné en français) ; renvoyée sous la forme `{ remplis, total }` pour la pastille « 3 / 4 champs ».

## Entités applicatives

- **`Accroche`** (`@Entity`, étend `ContenuPubliable`) : colonnes publiées en `TexteBilingue`, `brouillon` typé
  `ContenuAccroche`. Méthodes de domaine : `enregistrerBrouillon(ContenuAccroche, acteur, instant)`,
  `publier(acteur, instant)`, `versionDeTravail()`, `champsArVides()`. Aucune règle dans le contrôleur.
- **`ContenuAccroche`** (`record`) : instantané décrit ci-dessus ; `valider()` renvoie les erreurs de champ.
- **`TexteBilingue`** (`@Embeddable`, `commun`) : `fr`, `ar`.
- **`AffichageAccroche`** (`record`, `contenus.api`) : ce que lit le site pour une langue — `titre`, `motValeur`,
  `intro`, `bouton1`, `bouton2` (chaînes ou `null`), `photo` (`ImagePublique` de la SPEC 003 ou `null`), `apercu`.

## Journal d'activité

`ActiviteEffectuee(acteur, action, "ACCROCHE", "1", libelle, instant)` :

| Action | Libellé |
|---|---|
| `accroche.enregistree` | « Accroche de la page d'accueil : version de travail enregistrée » |
| `accroche.publiee` | « Accroche de la page d'accueil : publiée » |

Le libellé ne contient jamais le texte de l'accroche (ni adresse, ni jeton).

## Lecture publique

`GET /api/public/accroche?lang=` → `AffichageAccroche` construit **uniquement** depuis les colonnes publiées ; tant que
`publie_le` est `NULL`, tous les champs sont `null` (le site affiche les repères). Avec un jeton d'aperçu valide : depuis
la version de travail effective, `apercu = true`.
