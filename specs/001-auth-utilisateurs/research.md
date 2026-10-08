# Research — SPEC 001 : authentification et gestion des utilisateurs

Aucun `NEEDS CLARIFICATION` ne subsiste dans le contexte technique. Les points ci-dessous consignent les décisions,
y compris les écarts avec `plan-input.md` et la spec technique. Les versions exactes de bibliothèques
sont à figer à l'implémentation (non vérifiées ici).

## R-01 — Sessions serveur
- **Décision** : Spring Session JDBC, cookie `SESSION` `HttpOnly; Secure; SameSite=Lax; Path=/`, inactivité maximale 30 jours, rotation de l'identifiant à la connexion.
- **Raison** : ADR-0002 (révocation immédiate, pas de JWT lisible en JavaScript).
- **Alternatives** : JWT (rejeté par l'ADR).
- **Mise en œuvre** : l'index « nom du principal » de Spring Session permet de retrouver et supprimer toutes les sessions d'un utilisateur (désactivation, changement de mot de passe, FR-009). En développement HTTP (`localhost`), `Secure` doit être désactivé par profil.

## R-02 — Jetons de connexion
- **Décision** : 32 octets aléatoires (`SecureRandom`), base64url dans le lien ; seul le SHA-256 est stocké (`jeton_hash`). Types `CONNEXION` (15 min), `INVITATION` (7 jours), `REINITIALISATION` (15 min).
- **Raison** : un vol de base ne donne pas de lien utilisable ; plan-input.
- **Unicité de validité** : demander un nouveau lien d'un type invalide les précédents non utilisés du même utilisateur et du même type (cas limite « seul le dernier est valable »).
- **Usage unique** : marquage `utilise_le` par mise à jour conditionnelle (`WHERE utilise_le IS NULL AND expire_le > now()`), pour résister aux doubles clics et aux requêtes concurrentes.

## R-03 — Consommation du lien : POST plutôt que GET (écart avec plan-input)
- **Problème** : `GET /api/auth/lien/{jeton}` consomme le jeton ; les prélecteurs de liens de certaines messageries ouvrent les URL avant l'utilisateur et brûleraient le lien à usage unique.
- **Décision proposée** : l'e-mail contient `/admin/connexion/lien/{jeton}` (page Angular, sans effet de bord) ; la page appelle `POST /api/auth/lien/{jeton}`, qui consomme le jeton et ouvre la session. Pas de redirection côté serveur : la réponse indique la destination (`tableau-de-bord` ou `mot-de-passe` pour la réinitialisation).
- **Accepté** le 2026-10-08 (écart assumé avec `plan-input.md`).

## R-04 — Mots de passe
- **Décision** : `DelegatingPasswordEncoder` avec Argon2id par défaut ; longueur minimale 10 caractères (US4), sans règle de composition.
- **Dépendance** : `Argon2PasswordEncoder` de Spring Security requiert BouncyCastle, absent de la spec technique → demande d'accord (plan.md). Repli : bcrypt (déjà admis par la constitution VII).
- **Alternatives** : scrypt, PBKDF2 (moins adaptés).

## R-05 — Limitation de débit
- **Décision** : Bucket4j en mémoire, clés `echec:email`, `echec:ip` (5 / 15 min), `lien:email` (3 / 15 min). Au 6ᵉ échec : refus 15 minutes (statut 429, en-tête `Retry-After`). L'IP vient de `X-Forwarded-For` via `forward-headers-strategy: framework` (Caddy).
- **Fenêtre** : le compteur se recharge 15 minutes après sa création (`refillIntervally`), pas 15 minutes après le 5ᵉ échec : le refus dure donc *jusqu'à* 15 minutes. Approximation assumée de « refusée pendant 15 minutes ».
- **Limite connue** : l'état est perdu au redémarrage et non partagé entre instances ; acceptable pour une instance (spec technique §2). À revoir en V2 Kubernetes.
- **Neutralité** : la limite par adresse ne doit pas révéler l'existence du compte : elle s'applique aussi aux adresses inconnues, avec la même réponse.

## R-06 — Réponse neutre (FR-003)
- `POST /api/auth/lien` répond toujours `202` avec le même corps, que le compte existe ou non. L'envoi d'e-mail se fait après la réponse (asynchrone) pour éviter la fuite par temps de réponse.
- **Comptes concernés** : seuls les comptes `ACTIF` reçoivent un lien de connexion. Un compte `INVITE` ou `DESACTIVE` reçoit la réponse neutre sans e-mail (hypothèse : l'invité utilise son invitation, renvoyée par l'administrateur si expirée, clarification 4).

## R-07 — Journal d'activité (FR-010)
- **Constat** : la spec technique place la table `journal` dans `V011__journal.sql`, mais FR-010 exige l'enregistrement dès cette spec.
- **Décision proposée** : `V001__auth.sql` crée la table `journal` minimale (modèle spec technique §8) ; chaque module publie `ActiviteEffectuee`, un écouteur transactionnel dans `commun` l'enregistre. La spec 011 ajoutera l'affichage, pas la table.
- **Accepté** le 2026-10-08. Alternative écartée : si le bureau préférait garder `V011`, FR-010 serait livré via un journal applicatif provisoire.
- **Actions journalisées** : `CONNEXION`, `INVITATION`, `RENVOI_INVITATION`, `CHANGEMENT_ROLE`, `DESACTIVATION`, `REACTIVATION`, `CHANGEMENT_MOT_DE_PASSE`. Jamais de jeton, de mot de passe ni d'adresse e-mail dans le libellé : identifiants d'utilisateur seulement.

## R-08 — 401 sans session, 403 pour un éditeur
- **Constat** : le socle actuel (`SecuriteConfig`) répond **403** à une requête `/api/admin/**` sans session (vérifié en local le 2026-10-08), alors que la règle du projet exige 401.
- **Décision** : `HttpStatusEntryPoint(401)` pour les requêtes non authentifiées ; `AccessDeniedHandler` → 403 avec `ProblemDetail`. `@PreAuthorize("hasRole('ADMIN')")` sur les routes d'administration des utilisateurs.
- **Test** : un test paramétré énumère toutes les routes `/api/admin/**` enregistrées (SC-002) et vérifie le 401 ; un second vérifie le 403 pour un éditeur sur les routes réservées (SC-003).

## R-09 — CSRF et routes publiques d'authentification
- Les routes `/api/auth/**` qui modifient l'état (`lien`, `connexion`, `deconnexion`, `mot-de-passe`) exigent le jeton CSRF ; Angular l'envoie automatiquement (`X-XSRF-TOKEN`). Le jeton est obtenu par un premier `GET /api/auth/moi` (401 mais cookie posé). `POST /api/auth/lien/{jeton}` est également protégé : la page Angular a le cookie.

## R-10 — Appareil et dernière activité
- **Entité « Session »** (spec) : Spring Session fournit création et dernière activité ; l'« appareil » (user-agent abrégé) est stocké comme attribut de session à la connexion. Aucune table `session` propre.
- **`derniere_activite` de l'utilisateur** (FR-008) : mise à jour au plus une fois toutes les 5 minutes par utilisateur pour éviter une écriture par requête.

## R-11 — Normalisation et unicité des e-mails
- Normalisation (trim + minuscules) à l'entrée de chaque cas d'usage ; colonne stockée normalisée avec contrainte `UNIQUE`. Pas de `citext` (extension en moins).

## R-12 — Dernier administrateur (FR-007)
- Vérification dans la transaction de désactivation ou de rétrogradation, avec verrou (`SELECT … FOR UPDATE` sur les administrateurs actifs) pour résister à deux demandes simultanées.

## R-13 — E-mails
- SMTP via `spring.mail.*` ; Mailpit en développement (`localhost:1025`), Stalwart en production (ADR-0004). Gabarits texte et HTML minimaux en français. Repli : la connexion par mot de passe reste possible si un lien n'arrive pas.

## R-14 — Premier administrateur
- Insertion SQL manuelle au déploiement (clarification 3), hors migrations. Procédure et requête-type (avec adresse fictive) dans `quickstart.md`. Le compte est `ACTIF`, rôle `ADMIN`, sans mot de passe.

## R-15 — Front
- Garde de route par rôle dans Angular, **à titre d'ergonomie seulement** : l'API est l'unique autorité (plan-input). Service de session à base de signals, intercepteur HTTP traitant le 401 (retour à `/admin/connexion`) et le 403 (message « Accès réservé aux administrateurs »).
- Pas de nouvelle dépendance front. Maquettes « BO mobile · Connexion » à relire avant l'implémentation.
- **Relecture des maquettes (T034, 2026-10-08)** :
  - *Connexion mobile* (`docs/design/ecrans/BO-Mobile-Connexion.jpg`, source `sources/BO-Mobile-Connexion.dc.html`) : en-tête `nuit` avec logo, titre « Backoffice du C.J.D » et « Accès réservé aux membres du bureau. », puis « Connexion », champ « Adresse e-mail », bouton « Recevoir un lien de connexion », séparateur « ou », bouton « Utiliser un mot de passe » (US2).
  - *État envoyé* : « Vérifiez votre boîte e-mail » / « Si l'adresse correspond à un compte, un lien de connexion vient d'être envoyé. Il est valable 15 minutes. » / bouton « Utiliser une autre adresse ». Repris tel quel.
  - *Écarts* : le texte du bouton est « Recevoir un lien de connexion » (la tâche T035 disait « Recevoir un lien » : on suit la maquette). Le logo est une image non fournie dans `docs/design/images` sous un nom identifiable : omis pour l'instant, `[À CONFIRMER]`.
  - *Sans maquette* : écran « lien expiré ou déjà utilisé » — texte repris de la spec (« Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien. »), `[À CONFIRMER]` ; la page de consommation du lien n'a pas d'écran propre.
  - *À relire pour US2/US3* : écrans « Paramètres » (liste des utilisateurs, `BO-Mobile-Parametres`), mot de passe.
- **Requêtes sans session (US4)** : `NullRequestCache` dans la chaîne de sécurité. Le cache de requêtes par défaut crée une session pour mémoriser la requête refusée (utile aux redirections de formulaire, inutile pour cette API) ; sans cette désactivation, chaque appel non connecté à une route protégée ajoutait une ligne à `spring_session`.
- **Revues de fin de spec (2026-10-08)** — décisions prises après les trois revues :
  - *IP du limiteur* : le test `leLimiteurVoitLAdresseDuVisiteurDerriereLeProxy…` a montré que `forward-headers-strategy: framework` lisait déjà `X-Forwarded-For` (une affirmation de la revue disant le contraire était inexacte). Passage à `native` quand même : la valve Tomcat ne croit l'en-tête que s'il vient d'un proxy interne (réseaux privés), donc un client direct ne peut pas usurper son adresse. Caddy écrase `X-Forwarded-For` (pas de `trusted_proxies`) et l'API n'est pas publiée.
  - *Limiteur* : table bornée avec éviction du plus ancien (plus de `clear()` global) ; limites par IP sur les demandes de lien (20) et les ouvertures de lien (30) ; tentatives **réservées avant** le hachage et remboursées en cas de succès (pas de course) ; hachages Argon2 simultanés plafonnés à 4 (429 au-delà) et hors transaction ; longueurs maximales (e-mail 254, mot de passe de connexion 128).
  - *Réinitialisation* : l'ouverture du lien de réinitialisation ferme les autres sessions du compte tout de suite.
  - *Désactivation* : supprime les liens non utilisés (une invitation en attente ne ressuscite pas à la réactivation).
  - *Erreur CSRF* : message distinct (« Rechargez la page ») au lieu de « Accès réservé aux administrateurs ».
  - *Journaux* : seul le type de l'exception d'envoi d'e-mail est consigné (son message contient souvent l'adresse).
  - **Points laissés à la décision du bureau** (changent la spec, donc non appliqués seuls) : (1) exiger l'ancien mot de passe, ou une connexion récente, pour changer son mot de passe ; (2) durée de vie absolue des sessions en plus des 30 jours d'inactivité ; (3) blocage ciblé d'un compte : un tiers qui connaît l'adresse d'un administrateur peut épuiser ses essais et ses liens (compromis inhérent à une limite par adresse ; atténué par les limites par IP).
