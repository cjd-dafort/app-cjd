# Research — 004.1

- **R-01 Session ou jeton ?** Décision : conserver le jeton signé de 10 min de la SPEC 004 (R-04 parent), délivré uniquement par `GET /api/admin/hero/preview` (session + rôle). Raison : site (SSR) et backoffice sont deux origines ; le rendu serveur ne lit pas la session admin. Le plan-input évoquait une route protégée par la session : écart documenté, FR-001 respecté (aucune version de travail sans lien délivré à un connecté ; `noindex`, `no-store`, `no-referrer`). Alternative écartée : route `/:lang/preview` avec cookie de session partagé (dépend du domaine de déploiement, couplage infra).
- **R-02 Route** : on garde `?preview=` sur la page d'accueil (`/:lang`) ; une route dédiée serait redondante avec le jeton.
- **R-03 « Aucune modification »** : décision : afficher la mention si l'API indique version de travail = publiée ; si l'API ne l'expose pas, mention omise et tâche d'ajout du champ minimal dans `HeroDisplay` [À CONFIRMER lors de l'implémentation].
- **R-04 Retour** : `history.back()` quand l'aperçu s'ouvre dans le même onglet ; repli sur le lien du backoffice des paramètres du site si pas d'historique.
- **R-05 Publier (desktop)** : appelle l'endpoint de publication existant du hero ; réponse 401/403 -> message « Reconnectez-vous au backoffice ». Cible `>= 1024 px` uniquement (CSS + non rendu en mobile).
