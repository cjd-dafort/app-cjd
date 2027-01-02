---
name: demo-local
description: Lance le projet C.J.D. en local (PostgreSQL, Mailpit, API Spring Boot, site Angular 4200, backoffice 4300) avec les données de démonstration (chargées par l'API au démarrage, CJD_DEMO_MODE=true, SPEC 025). À utiliser dès que l'utilisateur veut lancer, démarrer, tester à la main ou montrer le site / le backoffice en local, « avec les données de démo », « avec le seed », pour une recette ou une démo, même s'il ne cite pas le script. Pas pour la production ni la recette distante.
---

# Lancer C.J.D. en local avec les données de démonstration

Un site neuf n'affiche que des repères `[À CONFIRMER]`. Avec `CJD_DEMO_MODE=true`, l'API charge elle-même le contenu de
la maquette au démarrage (SPEC 025) : lots `api/src/main/resources/db/demo`, appliqués une seule fois, sans doublon, sans
écraser ce qui a été modifié à la main.

## Lancer

```bash
bash .claude/skills/demo-local/scripts/start-demo.sh <scratchpad>/cjd-demo
```

Lance-le en arrière-plan (`run_in_background`) : il dure 1 à 3 minutes et rend la main quand tout répond. Passe en
argument un dossier de ton scratchpad pour les journaux (`api.log`, `site.log`, `admin.log`).

Le script :
1. démarre `infra/compose.dev.yml` (PostgreSQL 5432, Mailpit 8025) ;
2. démarre l'API (`CJD_DEMO_MODE=true CJD_MEDIA_SERVE=true CJD_COOKIE_SECURE=false ./mvnw spring-boot:run`) et attend
   `/api/public/ping` ; le journal dit « Démonstration : N lot(s) appliqué(s) » ou « à jour ». Sans `CJD_MEDIA_SERVE`, l'API ne sert pas `/media` (Caddy le fait en production) et aucune
   image ne s'affiche ; sans `CJD_COOKIE_SECURE=false`, la session du backoffice ne tient pas en http ;
3. crée le compte `admin@cjd.local` par `create-admin` (sans effet s'il existe ; la démonstration ne crée aucun
   administrateur) ;
4. démarre site et backoffice (`npm run start:site` / `start:admin`) ;
5. affiche les adresses.

Un service déjà en écoute n'est pas relancé. Si les images
manquent sur une API lancée autrement (sans ces variables), arrête-la (`demo-stop --keep-docker`) et relance ce script.

## Si ça échoue

- **Code 2, port 8080 pris** : un autre programme (souvent un conteneur d'un autre projet) occupe le port. Le script
  affiche lequel. N'arrête pas un conteneur ou un processus d'un autre projet sans l'accord de l'utilisateur :
  propose-lui `! docker stop <nom>`. Alternative sans rien arrêter : lancer l'API sur un autre port
  (`CJD_DEMO_MODE=true ./mvnw spring-boot:run -Dspring-boot.run.arguments=--server.port=8090`).
- **API qui ne démarre pas** : lis la fin de `api.log` (migration Flyway, base injoignable…) et corrige ou rapporte.
- **« Démonstration : la base contient déjà du contenu… Remettez-la à zéro »** : la base de dev a été remplie par
  l'ancien `seed-demo.mjs` (ou contient de vraies saisies). La remise à zéro **supprime les données** : demande l'accord
  de l'utilisateur, puis `docker compose -f infra/compose.dev.yml down -v` et vider `api/data/media`, et relance.
- **« Mode démonstration refusé sous le profil prod »** : voulu (FR-005), ne le contourne pas.
- **« un lot déjà appliqué a été modifié »** : un fichier de `db/demo` a changé après son application ; écrire un
  nouveau lot, ou remettre la base à zéro (avec accord).

## Compte rendu à l'utilisateur

Donne les adresses (site FR/AR, backoffice, Mailpit), la connexion (`admin@cjd.local`, lien dans Mailpit), la ligne
« Démonstration : … » du journal de l'API, et ce qui reste `[À CONFIRMER]` : numéros Bankily et Masrvi, bénéficiaire,
e-mail de réception des messages, textes arabes de la synthèse de transparence. Les serveurs continuent de
tourner après la réponse ; pour les arrêter : skill `demo-stop`.

## Données réelles du club (SPEC 038)

Jamais par ce script : il charge la caisse et le registre de démonstration, et l'import refuse une base qui les contient.
Base locale vide, `CJD_DEMO_LOCATIONS=classpath:db/demo/site`, puis la commande `import-club-data` avec
`--spring.profiles.active=dev` : voir `specs/038-donnees-reelles-recette/quickstart.md`. `data/` reste hors de git.
