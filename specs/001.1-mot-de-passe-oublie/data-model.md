# Data Model — SPEC 001.1

**Aucun changement de schéma.** Entités du modèle de la SPEC 001 réutilisées :

| Entité (table) | Usage 001.1 |
|---|---|
| Lien de réinitialisation (`jeton_connexion`, type `REINITIALISATION`) | jeton haché, `expire_le` = émission + 15 min, `utilise_le` renseigné à l'ouverture ; un nouveau lien invalide les précédents |
| Compte (`utilisateur`) | `mot_de_passe_hash` défini ou remplacé (peut être NULL avant) ; seuls les comptes `ACTIF` reçoivent un lien (`DESACTIVE`/`INVITE` : aucun jeton) |
| Session (`SPRING_SESSION`) | autres sessions du compte supprimées à l'ouverture du lien et à l'enregistrement |
| Journal (`journal`) | action `PASSWORD_CHANGED`, type `USER`, auteur = le compte |

Règles : mot de passe 10 à 128 caractères ; e-mail normalisé (`lower(btrim)`).
Transitions du jeton : émis → utilisé | expiré | remplacé. Aucun état nouveau.
Pas de migration Flyway (donc rien à rejouer, compatibilité N-1 inchangée).
