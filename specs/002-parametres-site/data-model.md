# Modèle de données — SPEC 002

## Table `parametre` (migration `V002__parametres.sql`)

| Colonne | Type | Contraintes |
|---|---|---|
| `cle` | text | PK, valeur parmi le catalogue ci-dessous |
| `groupe` | text | NOT NULL, CHECK ∈ (`DONS`, `CONTACT`, `ASSOCIATION`, `RESEAUX`) |
| `type` | text | NOT NULL, CHECK ∈ (`TELEPHONE`, `EMAIL`, `URL`, `TEXTE`, `DATE`, `IMAGE`) |
| `obligatoire` | boolean | NOT NULL |
| `sensible` | boolean | NOT NULL DEFAULT false |
| `repere` | text | NOT NULL (repère provisoire affiché quand vide) |
| `valeur` | text | NULL = vide ; jamais de chaîne d'espaces |
| `modifie_par` | uuid | NULL, FK `utilisateur(id)` |
| `modifie_le` | timestamptz | NULL |

`updated_at`/`updated_by` des tables éditoriales (convention `api/CLAUDE.md`) sont ici nommés `modifie_le` /
`modifie_par`, comme dans la spec fonctionnelle. Index : clé primaire seulement (17 lignes).

## Catalogue des 17 clés (insérées avec `valeur = NULL`)

| Clé | Groupe | Type | Oblig. | Sensible | Repère | Public |
|---|---|---|---|---|---|---|
| `don_bankily` | DONS | TELEPHONE | oui | non | `[NUMÉRO BANKILY]` | oui |
| `don_masrvi` | DONS | TELEPHONE | oui | non | `[NUMÉRO MASRVI]` | oui |
| `don_beneficiaire` | DONS | TEXTE | oui | non | `[NOM DU BÉNÉFICIAIRE]` | oui |
| `tel_principal` | CONTACT | TELEPHONE | oui | non | `[TÉLÉPHONE PRINCIPAL]` | oui |
| `tel_secondaire` | CONTACT | TELEPHONE | non | non | — | oui |
| `email_public` | CONTACT | EMAIL | oui | **oui** | `[E-MAIL PUBLIC]` | oui |
| `siege_fr` | CONTACT | TEXTE | oui | non | `[SIÈGE]` | oui (lang=fr) |
| `siege_ar` | CONTACT | TEXTE | oui | non | `[SIÈGE]` | oui (lang=ar) |
| `nom_fr` | ASSOCIATION | TEXTE | oui | non | `[NOM DE L'ASSOCIATION]` | oui (lang=fr) |
| `nom_ar` | ASSOCIATION | TEXTE | oui | non | `[NOM DE L'ASSOCIATION]` | oui (lang=ar) |
| `recepisse` | ASSOCIATION | TEXTE | oui | non | `[N° DE RÉCÉPISSÉ]` | oui |
| `date_creation` | ASSOCIATION | DATE | oui | non | `[DATE DE CRÉATION]` | oui |
| `logo` | ASSOCIATION | IMAGE | oui | **oui** | `[LOGO]` | oui (URL) |
| `facebook` | RESEAUX | URL | oui | non | `[LIEN FACEBOOK]` | oui |
| `linkedin` | RESEAUX | URL | oui | non | `[LIEN LINKEDIN]` | oui |
| `youtube` | RESEAUX | URL | non | non | — | oui |
| `email_destinataire_messages` | RESEAUX | EMAIL | oui | **oui** | `[E-MAIL DES MESSAGES]` | **non** |

**Clés de la réponse publique** (`GET /api/public/parametres`) : les clés de la colonne « Public » gardent leur nom, sauf `siege_fr` / `siege_ar` → `siege` et `nom_fr` / `nom_ar` → `nom` (résolus dans la langue demandée) ; `email_destinataire_messages` est absente.

15 champs obligatoires. Les repères sont des libellés de maquette, pas des données : aucune valeur réelle
(numéro, e-mail, nom) n'apparaît dans la migration. Si les repères exacts de `docs/design/` diffèrent, la maquette
fait foi (tâche de relecture).

## Règles

- **À compléter** : `obligatoire` ET (`valeur` NULL ou vide ou de la forme `[…]`) — calculé, non stocké.
- **Écriture** : toute écriture passe par `ParametresService.enregistrer(lot, acteur)` ; validation complète avant la
  première écriture ; `modifie_par` / `modifie_le` ne changent que pour les clés dont la valeur normalisée change.
- **Valeur stockée** : téléphone = 8 chiffres sans séparateur ; e-mail en minuscules ; URL avec schéma ;
  date `AAAA-MM-JJ` ; logo = clé de stockage (`logo/<uuid>.png`).
- **Transitions** : vide ⇄ renseigné ; aucune notion de brouillon ni de version.

## Événement de journal (existant, SPEC 001)

`ActiviteEffectuee(acteur, action = "PARAMETRE_MODIFIE", typeContenu = "parametre", contenuId = cle, libelle, quand)`
— voir R-07 pour le libellé. Aucune nouvelle table.
