# Research — Mon compte (001.2)

Aucun NEEDS CLARIFICATION restant ; décisions prises à la lecture du code de la SPEC 001.

## R-01 Lister et fermer les sessions
- **Décision** : `FindByIndexNameSessionRepository.findByPrincipalName(userId)` (déjà utilisé par `RevocationSessions`) fournit la liste ; `deleteById` ferme. Lecture seule de `device`, `lastAccessedTime`, `creationTime`.
- **Rationale** : zéro table, zéro migration, effet immédiat (la session supprimée est refusée à la requête suivante, SC-002).
- **Alternatives** : table dédiée de sessions (doublon, désynchronisation) ; JWT (contraire à la spec technique).

## R-02 Identifiant de session exposé
- **Décision** : identifiant opaque = encodage HMAC-SHA256 tronqué du session id avec un secret applicatif (`cjd.auth.session-id-secret`, déjà cadré par la gestion des secrets), résolu côté serveur parmi les sessions du compte.
- **Rationale** : l'id Spring Session est celui du cookie ; ne jamais le renvoyer au navigateur d'un autre appareil. La résolution parmi les sessions du propriétaire rend l'isolation structurelle (FR-007).
- **Alternatives** : renvoyer l'id brut (risque de détournement si XSS) ; index numérique (instable).

## R-03 Marquer la session courante
- **Décision** : comparaison du session id de la requête avec chaque session ; champ booléen `current`.

## R-04 Appareil et navigateur
- **Décision** : analyse légère du `User-Agent` abrégé à 100 caractères déjà stocké ; repli « Appareil inconnu ». Classe utilitaire testée unitairement.
- **Alternatives** : bibliothèque uap (dépendance, poids) ; stocker l'IP (donnée personnelle inutile, contraire à la minimisation).

## R-05 Modification du nom
- **Décision** : `PATCH /api/auth/me` avec `name` ; `strip()` puis 1 à 100 caractères ; refus 400 ProblemDetail sinon. Entité `User` : méthode `rename`. Journal avec ancien et nouveau nom ; les entrées passées gardent leur libellé.
- **Rationale** : clarification de la spec ; `UserNames` (module `api`) lit le nom courant des autres modules.

## R-06 Changement de mot de passe
- **Décision** : `PUT /api/auth/me/password` existant inchangé (10 à 128 caractères, autres sessions fermées) ; ajout du journal `PASSWORD_CHANGED` (FR-008). Le formulaire front est extrait pour servir à `/password` et `/account`.

## R-07 Front
- **Décision** : composant `Account` lazy, trois sections (identité, mot de passe, sessions), mêmes jetons et composants `ui` que les écrans existants ; mobile : pile ; desktop : deux colonnes dès 1024 px. Après PATCH du nom, `SessionService.user` est mis à jour pour que l'avatar et les menus changent partout.
- **Textes sans maquette** (erreurs, confirmations) : `[À CONFIRMER]`, dictionnaires FR et AR.

## R-08 Tests d'isolation et de sécurité
- **Décision** : tests API : 401 sans session sur chaque route, 403 sans CSRF sur PATCH/PUT/DELETE, un utilisateur ne voit jamais les sessions d'un autre, fermeture d'une session d'autrui sans effet ni fuite.
