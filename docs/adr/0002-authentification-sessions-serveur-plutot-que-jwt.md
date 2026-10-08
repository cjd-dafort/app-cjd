# ADR-0002 — Authentification : sessions serveur plutôt que JWT

**Statut** : Proposé

**Contexte.** Backoffice et API sont servis sur le **même domaine** derrière Caddy. Moins de 10 utilisateurs. Exigences : désactiver un compte ferme ses sessions immédiatement (SPEC-001/FR-009), lien magique, pas de jeton lisible par JavaScript.

**Options.**

| Critère | Session serveur (Spring Session JDBC) + cookie | JWT d'accès + jeton de rafraîchissement |
|---|---|---|
| Révocation immédiate | Oui, on supprime la ligne | Non sans liste noire (qui recrée un état serveur) |
| Exposition aux failles XSS | Cookie `HttpOnly`, illisible en JS | Si stocké en `localStorage`, volable |
| CSRF | À gérer (jeton `XSRF-TOKEN`, géré nativement par Angular) | Pas de CSRF si en-tête `Authorization`, mais risque XSS |
| Mise à l'échelle sur Kubernetes | Sessions en base, partagées entre instances | Sans état |
| Complexité | Faible, standard Spring | Rotation, expiration, stockage côté client |
| Besoin d'appels depuis d'autres domaines ou applis mobiles | Non requis | Utile seulement dans ce cas |

**Décision.** Sessions serveur stockées dans PostgreSQL, cookie `SESSION` `HttpOnly; Secure; SameSite=Lax; Path=/`, protection CSRF par cookie `XSRF-TOKEN` + en-tête `X-XSRF-TOKEN`. Expiration après 30 jours d'inactivité.

**Conséquences.**
- Pas de CORS à configurer (même origine).
- L'API reste sans état en mémoire : prête pour plusieurs instances sur Kubernetes.
- Si une application mobile native arrive un jour, on ajoutera des jetons d'accès pour elle seule, sans changer le backoffice.

_Source : docs/reference/specification-technique-cjd.md §5._
