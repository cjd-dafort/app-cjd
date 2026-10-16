## Contexte technique propre à la spec
- Spring Security avec sessions serveur (Spring Session JDBC), cookie `SESSION` `HttpOnly; Secure; SameSite=Lax`, jeton CSRF en cookie lisible par Angular (`XSRF-TOKEN`).
- Jetons magiques : 32 octets aléatoires, encodés base64url, seul le hash SHA-256 est stocké.
- Mots de passe : `DelegatingPasswordEncoder` avec Argon2id.
- Limitation de débit : Bucket4j en mémoire (une seule instance d'API).
- Endpoints : `POST /api/auth/lien`, `GET /api/auth/lien/{jeton}`, `POST /api/auth/connexion`, `POST /api/auth/deconnexion`, `GET /api/auth/moi`, `PUT /api/auth/moi/mot-de-passe` ; `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}`.
- Tables : `utilisateur`, `jeton_connexion`, tables Spring Session.
- Écrans Angular : `/admin/connexion` (bascule lien ↔ mot de passe, état « Vérifiez votre boîte e-mail »), `/admin/parametres#utilisateurs`.
- Garde de route Angular par rôle ; l'API reste la seule autorité.
