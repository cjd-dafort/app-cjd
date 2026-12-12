---
name: demo-stop
description: Arrête le projet C.J.D. lancé en local (API Spring Boot 8080, site Angular 4200, backoffice 4300, puis PostgreSQL et Mailpit) sans perdre les données. À utiliser dès que l'utilisateur veut stopper, arrêter, couper, éteindre l'application, les serveurs ou la démo locale, ou libérer les ports 8080/4200/4300 du projet — même sans citer le script. Pendant de `demo-local`. Pas pour la production.
---

# Arrêter C.J.D. en local

```bash
bash .claude/skills/demo-stop/scripts/stop-demo.sh            # tout : serveurs + PostgreSQL et Mailpit
bash .claude/skills/demo-stop/scripts/stop-demo.sh --keep-docker  # serveurs seulement
```

Garde PostgreSQL et Mailpit (`--keep-docker`) si l'utilisateur veut seulement relancer l'API ou le front, ou lancer
`./mvnw verify` (Testcontainers n'en a pas besoin, mais c'est plus rapide de relancer ensuite).

Ce que fait le script, et pourquoi :
- il n'arrête que les processus **lancés depuis ce dépôt** (répertoire courant du processus ou d'un parent). Un autre
  projet sur 8080 (ex. `cozeloop-app`) est signalé « IGNORÉ » et laissé tel quel : l'arrêter casserait le travail de
  l'utilisateur ailleurs. S'il veut aussi l'arrêter, propose-lui la commande, ne la lance pas toi-même ;
- il fait `docker compose stop`, jamais `down -v` : les données de démo et la base restent, `demo-local` repart vite ;
- il termine aussi le wrapper Maven `spring-boot:run`, qui survit parfois à la JVM.

Si les serveurs ont été lancés par toi en tâche de fond dans cette session, tu peux aussi arrêter ces tâches
(TaskStop) ; le script reste utile pour ceux lancés ailleurs.

## Compte rendu

Reprends les lignes du script : ce qui est arrêté, déjà arrêté, ou ignoré (avec la raison). Rappelle que les données
sont conservées et que `demo-local` relance le tout.
