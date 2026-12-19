# Contrat — delta par rapport à `specs/001-auth-utilisateurs/contracts/auth-api.yaml`

**Aucune route nouvelle, aucun schéma modifié.** Le parcours s'appuie sur :

| Étape | Appel | Résultat attendu |
|---|---|---|
| 1. Demande | `POST /api/auth/link` `{email, reason:"PASSWORD_RESET"}` | `202` `NeutralResponse`, identique pour toute adresse ; aucun e-mail si compte inexistant, `DISABLED` ou `INVITED`, ou limite par adresse atteinte (la limite par IP renvoie `429`, exception acceptée) |
| 2. Ouverture | `POST /api/auth/link/{token}` (page `/admin/login/link/:token`) | `200` `LoginSucceeded{destination:"PASSWORD"}` + session ; autres sessions fermées ; lien inconnu/expiré/utilisé/remplacé : `410` → écran « Ce lien n'est plus valable » |
| 3. Enregistrement | `PUT /api/auth/me/password` `{password}` (10 à 128) | `204`, autres sessions fermées, journal ; `400` si trop court ; `401` sans session |

Routes front : `/admin/forgot-password` (étapes 1-2, publique), `/admin/new-password` (étape 3, session requise).
Points à couvrir par test sans changer le contrat : réponse 202 neutre y compris au-delà de 3 demandes/15 min.
