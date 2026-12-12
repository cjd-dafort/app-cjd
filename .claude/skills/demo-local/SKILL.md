---
name: demo-local
description: Lance le projet C.J.D. en local (PostgreSQL, Mailpit, API Spring Boot, site Angular 4200, backoffice 4300) et charge les données de démonstration (scripts/seed-demo.mjs). À utiliser dès que l'utilisateur veut lancer, démarrer, tester à la main ou montrer le site / le backoffice en local, « avec les données de démo », « avec le seed », pour une recette ou une démo, même s'il ne cite pas le script. Pas pour la production ni la recette distante.
---

# Lancer C.J.D. en local avec les données de démonstration

Un site neuf n'affiche que des repères `[À CONFIRMER]` : la démo n'a de sens qu'une fois `seed-demo.mjs` passé, et le
script a besoin d'une API déjà prête (il se connecte via le lien magique lu dans Mailpit). D'où l'ordre imposé.

## Lancer

```bash
bash .claude/skills/demo-local/scripts/start-demo.sh <scratchpad>/cjd-demo
```

Lance-le en arrière-plan (`run_in_background`) : il dure 1 à 3 minutes et rend la main quand tout répond. Passe en
argument un dossier de ton scratchpad pour les journaux (`api.log`, `site.log`, `admin.log`).

Le script :
1. démarre `infra/compose.dev.yml` (PostgreSQL 5432, Mailpit 8025) ;
2. démarre l'API (`CJD_MEDIA_SERVE=true CJD_COOKIE_SECURE=false ./mvnw spring-boot:run`) et attend
   `/api/public/ping`. Sans `CJD_MEDIA_SERVE`, l'API ne sert pas `/media` (Caddy le fait en production) et aucune
   image ne s'affiche ; sans `CJD_COOKIE_SECURE=false`, la session du backoffice ne tient pas en http ;
3. démarre site et backoffice (`npm run start:site` / `start:admin`) ;
4. charge les données de démo (rejouable, sans doublon) ;
5. affiche les adresses.

Un service déjà en écoute n'est pas relancé : on peut le rejouer pour simplement recharger les données. Si les images
manquent sur une API lancée autrement (sans ces variables), arrête-la (`demo-stop --keep-docker`) et relance ce script.

## Si ça échoue

- **Code 2, port 8080 pris** : un autre programme (souvent un conteneur d'un autre projet) occupe le port. Le script
  affiche lequel. N'arrête pas un conteneur ou un processus d'un autre projet sans l'accord de l'utilisateur :
  propose-lui `! docker stop <nom>`. Alternative sans rien arrêter : `docs/demarrage.md` § 4 (API sur 8090 +
  `CJD_API_URL=http://localhost:8090 node scripts/seed-demo.mjs`).
- **API qui ne démarre pas** : lis la fin de `api.log` (migration Flyway, base injoignable…) et corrige ou rapporte.
- **Seed refusé** : jamais contre la production (`CJD_ENV=production`) ; c'est voulu, ne le contourne pas.

## Compte rendu à l'utilisateur

Donne les adresses (site FR/AR, backoffice, Mailpit), la connexion (`admin@cjd.local`, lien dans Mailpit), ce que le
seed a chargé, et ce qui reste `[À CONFIRMER]` (le script le liste en dernière ligne). Les serveurs continuent de
tourner après la réponse ; pour les arrêter : tuer les processus `spring-boot:run` / `ng serve` et
`docker compose -f infra/compose.dev.yml stop`.
