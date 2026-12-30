# Feature Specification: Vues PC — rapports, subventions et transparence (SPEC 037)

**Feature Branch**: `037-vues-rapports`
**Created**: 2026-12-30
**Status**: Draft
**Input**: `docs/specs-input/037-vues-rapports/spec-input.md`

Le contenu, les scénarios et les exigences de chaque vue sont ceux de son `spec-input.md`, cités sous la forme
`SPEC-NNN.x/FR-xxx` ; ils ne sont pas recopiés ici.

## Maquettes de référence

| Vue | Priorité | Entrées | Desktop | Mobile (non-régression) |
|---|---|---|---|---|
| 015.5 Nouvelle subvention | P1 | `015.5-nouvelle-subvention` | BO-PC-Subvention-Form | BO-Mobile-Subvention-Form |
| 015.1 Fiche d'une subvention | P1 | `015.1-subvention` | BO-PC-Subvention | BO-Mobile-Subvention |
| 015.4 Rapports : synthèse | P2 | `015.4-rapports-synthese` | BO-PC-Rapports | BO-Mobile-Rapports |
| 015.2 Publier la transparence | P2 | `015.2-publier-transparence` | BO-PC-Transparence | BO-Mobile-Transparence |

## User Scenarios & Testing

### US1 — Chaque vue du lot est conforme à sa planche (P1)

**Independent Test** : ouvrir chaque vue à 1440 px et la comparer à sa planche.

1. **When** j'ouvre une vue du lot sur ordinateur, **Then** ses textes, ses actions et ses états sont ceux de sa planche
   et de son `spec-input.md`.
2. **Given** les scénarios d'acceptation de chaque `spec-input.md`, **Then** chacun est couvert par un test.
3. **When** j'ouvre la même vue à 390 px, **Then** rien n'a régressé.

## Requirements

- **FR-001** : chaque vue respecte les `FR-xxx` de son `spec-input.md`.
- **FR-002** : listes (SPEC 011.2), saisie et confirmations (SPEC 011.3), recadrage (SPEC 003.1) réutilisées, jamais
  redéfinies.
- **FR-003** : sur une règle métier, la spec parente (015) fait foi ; sur l'écran, la maquette fait foi.

## Clarifications (2026-12-30)

- Ajouts au téléphone listés dans le `spec-input.md` (« Nom du bailleur », phrase de résultat modifiable) : hors du lot,
  comme l'indique la carte Trello du lot.
- Les tableaux « Catégories », « Subventions » et « Soldes par compte » de `BO-PC-Rapports` relèvent de la SPEC 015.3
  (ticket distinct) : le lot livre les onglets et la synthèse, sans changer leur contenu actuel.
- Éléments « non dessinés » : le comportement existant est conservé ; rien n'est inventé.
