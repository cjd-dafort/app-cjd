# ADR-0010 — Usine logicielle humain + IA

- Statut : accepté (lots 1 à 5 livrés le 2026-12-15)
- Date : 2026-12-15
- Document de travail : Claude Doc « Usine logicielle C.J.D. — architecture humain + IA »
  (https://claude.ai/artifact/56dAxhFtMfWLoVRs1L5uKk)

## Contexte

Le dépôt contient déjà toutes les briques d'exécution et de contrôle : Spec Kit (12 skills `speckit-*`), 8 fichiers
de règles, le hook `garde-fichiers.mjs` (7 règles) et `formater.mjs`, 4 agents de revue, le jeu d'évaluation
`.claude/code-review/eval/`, la CI, Trello et les permissions avec l'auto mode. Mais chaque étape est lancée à la
main et une seule spec avance à la fois. Il n'y a ni portes humaines formalisées, ni parallélisme, ni mesure.

## Décision

Industrialiser le dépôt C.J.D. en local, avec Claude Code. Chaque spec avance dans son propre worktree git, sur sa
branche `NNN-nom`. Le déroulé s'arrête à quatre portes humaines :

| Porte | Arrêt après | Marqueur de passage (écrit par l'humain) | Vérifié par |
|---|---|---|---|
| H1 Spec | `speckit-clarify` | `Validé: <date>` en tête de `spec.md` | hook avant `speckit-plan` |
| H2 Plan | `speckit-analyze` | `Validé: <date>` en tête de `plan.md` | hook avant `speckit-implement` |
| H3 Maquette | `verification-maquette` | lots retenus cochés dans le rapport | orchestrateur |
| H4 Fusion | PR verte, revues vertes | fusion faite par l'humain | `ask` sur `gh pr merge`, `main` protégée |

Les revues bloquantes `revue-spec`, `revue-securite` et `revue-a11y-rtl` renvoient à l'implémentation sans passer
par l'humain. À chaque porte, la carte Trello passe dans « À valider », une alerte part sur le téléphone et l'orchestrateur avance une autre spec.

Rôles :
- l'humain décide, valide aux portes et fusionne ;
- le skill `usine` (à créer) orchestre selon les dépendances de `CLAUDE.md` ;
- une session Claude Code par worktree exécute ;
- les agents `revue-*` relisent ;
- les hooks et les règles `deny` gardent.

Parallélisme : 3 specs au départ. Ports décalés par emplacement (8080/4200/4300 + 10·n) ; Testcontainers pour la
base de test.

Mesure, dans `specs/NNN-*/usine.json` : délai de cycle, attente aux portes, reprises après revue, défauts échappés,
coût IA.

## Feuille de route

1. Durcir les garde-fous : test CI d'une liste minimale `deny`/`ask` dans `settings.json`. La copie locale du
   2026-12-15 retire `deny Bash(curl *)` et `ask docker compose -f infra/compose.yml` : il faut les restaurer.
2. Hook de porte dans `.claude/hooks/regles/`, avec ses tests.
3. Script `scripts/usine/worktree.sh` et fichier `.specify/usine/dependances.yml`.
4. Skill `usine`.
5. Mesures et tableau de bord.

Ces cinq lots, qui ne touchent que l'outillage de l'assistant, n'ont pas suivi Spec Kit (décision du 2026-12-15) ;
les évolutions suivantes de l'usine y passeront. Hors feuille de route mais au service des lots 3 et 4 :
`scripts/usine/etat.sh` et l'entrée `.usine/` de `.gitignore`. Champs de `usine.json` en anglais (ADR-0008).

## Conséquences

- Les portes, et non la machine, deviennent le goulot : l'attente aux portes est mesurée pour ajuster la limite.
- Les fichiers partagés (`fr.json`, `ar.json`, migrations Flyway) provoquent des conflits entre specs parallèles ;
  un conflit arrête la spec à une porte.
- Notification aux portes : Trello et alerte sur le téléphone (décidé le 2026-12-15).

## Limites connues (revue sécurité du 2026-12-15), à traiter avant un usage réel

Le hook `porte-humaine` ne voit que les outils d'écriture (`Edit`, `Write`, `MultiEdit`). Une session en auto mode
peut donc :

1. **Contourner H1/H2 par Bash** (`sed -i`, `echo >>`) : écrire du code ou ajouter elle-même `Validé:`. Piste :
   l'orchestrateur n'accepte qu'un marqueur venu d'un commit humain (sans `Co-Authored-By: Claude`), ou un registre
   de validations hors du worktree ; plus un hook `PreToolUse` sur `Bash`.
2. **Réécrire un fichier déjà validé** : le marqueur reste. Piste : empreinte du fichier enregistrée à la validation.
3. **Changer de branche** (`git switch -c tmp`) pour sortir du contrôle H2. Piste : lire la spec dans `.usine/env`.

Autres réserves :
- les bases `cjd_slot<n>` sont réutilisées d'une spec à l'autre (données de dev) ;
- aucun plafond de budget n'est posé sur les sessions `--bg`.
