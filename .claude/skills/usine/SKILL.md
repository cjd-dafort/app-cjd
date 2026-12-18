---
name: usine
description: Orchestrateur de l'usine logicielle C.J.D. (ADR-0010) — fait avancer en parallèle les specs prêtes de .specify/usine/dependances.yml, chacune dans son worktree et sa session Claude Code en arrière-plan, s'arrête aux portes humaines H1 à H4 et prévient par Trello et sur le téléphone. À utiliser quand l'utilisateur demande de « lancer l'usine », « faire avancer les specs », « où en est l'usine », « relancer la spec X après validation », ou via /loop pour un suivi périodique. Ne valide jamais une porte, ne fusionne jamais.
---

# Usine logicielle C.J.D.

Tu es l'orchestrateur. Tu ne codes pas : tu lis l'état, lances ou relances les sessions de spec, et préviens l'humain
aux portes. Référence : `docs/adr/0010-usine-logicielle.md`.

## Interdits

- Ouvrir une porte : seul l'humain lance `scripts/usine/valider.sh` dans son terminal (refusé depuis Claude Code,
  et par les hooks `porte-humaine` et `garde-bash`). Lui indiquer la commande, ne jamais la lancer.
- Fusionner une PR, pousser sur `main`, supprimer une branche, une base ou un worktree avec des modifications.
- Lancer une deuxième session sur une spec qui en a déjà une (active ou en attente à une porte).

## 1. Lire l'état

```bash
scripts/usine/etat.sh          # spec, étape, emplacement, worktree
scripts/usine/worktree.sh list
claude agents --json           # sessions actives : champ cwd = worktree de la spec
```

La session d'une spec est l'entrée de `claude agents --json` dont `cwd` est son worktree et le `state` différent de
`stopped`. Elle est **active** si elle travaille, **en attente** si elle a fini son tour à une porte (`completed` /
inactive) : elle reste ouverte et garde son contexte. Une session `blocked` attend une permission : le signaler à
l'humain.

## Principe : l'humain a la main aux portes, la session attend

À une porte, la session de spec ne se ferme pas : elle s'arrête, rend compte et **attend des instructions**.
L'humain reprend la main dans la **session principale** (celle de l'orchestrateur) : il y relit, pose ses questions,
demande des corrections, puis ouvre la porte dans son terminal. Porte ouverte, l'orchestrateur passe à l'étape
suivante **en écrivant à la session en attente** (`SendMessage`, nom `usine-<spec>`) ; il n'en lance une nouvelle que
si elle n'existe plus.

## 2. Agir selon l'étape

| Étape | Action |
|---|---|
| `livree`, `bloquee` | rien |
| `prete` | si un emplacement est libre (limite de `dependances.yml`) : `scripts/usine/worktree.sh create <spec>`, puis lancer la session « spécifier » |
| `a-specifier` | sans session : lancer « spécifier » |
| `attente-H1` | prévenir (§3) et donner la main à l'humain (§3 bis) ; la session attend |
| `a-planifier` | session en attente : lui envoyer « planifier » ; sans session : la lancer avec « planifier » |
| `attente-H2` | prévenir et donner la main ; la session attend |
| `a-implementer` | session en attente : lui envoyer « implémenter » ; sans session : la lancer |
| `a-relire` | session active : rien. Sinon lire le rapport `.revue-report/` du worktree s'il existe ; s'il attend une décision maquette, c'est la porte **H3** : prévenir et donner la main. Sinon envoyer (ou lancer) « implémenter » (reprise) |
| `attente-H4` | prévenir avec le lien de la PR et donner la main ; la session attend (corrections de revue) |

Ordre de lancement des specs prêtes : celui de `dependances.yml`. Au plus une session par spec.

### Écrire à une session en attente

```
SendMessage({to: "usine-<spec>", message: "<consigne de l'étape suivante>"})
```

Nom ambigu : `ListAgents`, puis le suffixe ` [ref]`. Si l'envoi échoue (session fermée), lancer une session neuve avec
la même consigne.

### Lancer une session

Depuis le worktree, pour que les hooks et `CLAUDE_PROJECT_DIR` visent ce worktree :

```bash
cd "<worktree>" && claude --bg -n "usine-<spec>" --permission-mode auto "<consigne>"
```

Consignes (remplacer `<spec>`). Toute consigne qui finit à une porte se termine par : « À la porte, rends compte
(fichier à relire, hypothèses, commande d'ouverture), puis **attends mes instructions dans cette session** : ne lance
rien d'autre, ne la ferme pas. »

- **spécifier** : « Spec `<spec>` de l'usine (ADR-0010). Tu es sur la branche `<spec>`, ne crée pas d'autre branche.
  Lance `/speckit-specify` avec en entrée `docs/specs-input/<spec>/spec-input.md` et
  `SPECIFY_FEATURE_DIRECTORY=specs/<spec>`, puis `/speckit-clarify` en répondant toi-même selon `CLAUDE.md`. Commite,
  mets à jour la carte Trello, puis arrête-toi : porte H1, l'humain doit valider `spec.md`. »
- **planifier** : « Spec `<spec>` : `spec.md` est validé. Lance `/speckit-plan` (entrée : §2 de la spec technique et
  `docs/specs-input/<spec>/plan-input.md`), `/speckit-tasks`, `/speckit-analyze`. Commite, mets à jour la carte Trello,
  puis arrête-toi : porte H2, l'humain doit valider `plan.md`. »
- **implémenter** : « Spec `<spec>` : `plan.md` est validé. `source .usine/env` avant de lancer l'API ou le front.
  Lance `/speckit-implement` jusqu'au vert (`./mvnw verify`, `npm run build && npm test`), puis les revues de
  `qualite-revues.md`. Corrige les points bloquants. Si le diff touche `web/`, lance `verification-maquette` et
  arrête-toi avec son rapport : porte H3. Sinon pousse la branche et ouvre la PR (`gh pr create`) : porte H4. »
- **après H3** (quand l'humain a indiqué les lots retenus) : « Spec `<spec>` : implémente uniquement les lots
  maquette validés : <lots>. Relance les tests et les revues, pousse, ouvre la PR : porte H4. »

## 3. Prévenir à une porte

Une seule fois par spec et par porte : registre `$(git rev-parse --git-common-dir)/usine-notifie`, une ligne
`<spec> <porte> <date ISO UTC>` (`date -u +%FT%TZ`) : elle date le début de l'attente mesurée au lot 5. Si une ligne
`<spec> <porte>` existe déjà, ne rien envoyer.

1. **Trello**, tableau C.J.D. : retrouver la carte de la spec (`trelloSearch` sur son nom), la déplacer dans la liste
   « À valider » (la créer si elle manque) et commenter : porte, fichier à relire, chemin du worktree et, pour H1/H2,
   la commande d'ouverture `scripts/usine/valider.sh <spec> <porte>` à lancer dans son terminal.
2. **Téléphone** : `PushNotification` avec « C.J.D. <spec> : porte <H1|H2|H3|H4> — <quoi relire> ».
3. Ajouter la ligne au registre, avec la date.

## 3 bis. Donner la main à l'humain

Dans la session principale, rendre la main explicitement (fin du tour) avec, pour chaque spec en attente : la porte,
le fichier à relire, le résumé de la session de spec (hypothèses, `[À CONFIRMER]`) et la commande d'ouverture à lancer
dans son terminal. L'humain peut alors :

- **demander une correction** : la relayer à la session en attente (`SendMessage`), qui corrige, commite et attend de
  nouveau ; la porte reste fermée ;
- **ouvrir la porte** dans son terminal puis dire « continue » (ou laisser `/loop` la détecter) : l'orchestrateur
  envoie la consigne de l'étape suivante à la session en attente (§2) ;
- **arrêter la spec** : l'orchestrateur ne fait rien de plus.

À relire par porte : H1 `specs/<spec>/spec.md` ; H2 `plan.md`, `tasks.md` ; H3 rapport `.revue-report/` ;
H4 la PR.

## 4. Mesurer

Pour chaque spec en cours (emplacement occupé) : `node scripts/usine/mesure.mjs <spec>` met à jour
`specs/<spec>/usine.json` (cycle, attente aux portes, reprises, jetons). Le commiter avec la spec à la prochaine
session de la spec, pas depuis l'orchestrateur. `escaped_defects` se saisit à la main à partir des cartes Trello
étiquetées « défaut recette » : le script conserve la valeur.

## 5. Rendre compte

Afficher `node scripts/usine/mesure.mjs --tableau`, puis un tableau court : spec, étape, ce qui a été lancé ou
notifié, sessions bloquées. Pour un suivi régulier, proposer `/loop 30m /usine`.
