# Contrat d'API — Cartes de membre

Préfixe admin : `/api/admin/cartes` (session, rôles `ADMIN` ou `TRESORIER`). Préfixe public : `/api/public/cartes` (sans authentification). Les noms de chemins suivent ADR-0008 (anglais) ; les libellés restent en français.

## Admin (rôles ADMIN et TRESORIER ; Éditeur → 403 ; anonyme → 401)

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| `GET` | `/api/admin/cartes?schoolYear=2026` | ADMIN, TRESORIER | liste des cartes de l'exercice, avec statut présenté |
| `POST` | `/api/admin/cartes` | ADMIN, TRESORIER | émission (multipart : `memberId`, `schoolYear`, `photo` facultative) |
| `GET` | `/api/admin/cartes/{id}` | ADMIN, TRESORIER | détail d'une carte |
| `GET` | `/api/admin/cartes/{id}/apercu.pdf` | ADMIN, TRESORIER | aperçu recto-verso (`Content-Type: application/pdf`, `Cache-Control: private, no-store`) |
| `POST` | `/api/admin/cartes/{id}/revocation` | ADMIN, TRESORIER | révocation ; `409` si déjà révoquée |
| `POST` | `/api/admin/cartes/{id}/reemission` | ADMIN, TRESORIER | révoque la carte donnée et émet la suivante dans la même transaction |

### Exemple : émission

Requête (multipart) : `memberId=<uuid>`, `schoolYear=2026`, `photo=<fichier image, ≤ 2 Mo, JPEG/PNG/WebP>`

Réponse `201 Created` :

```json
{
  "id": "5b0e2f1a-…",
  "cardNumber": "CJD-2026-0007",
  "schoolYear": 2026,
  "status": "VALID",
  "verificationUrl": "https://<domaine>/fr/verifier/<jeton>",
  "issuedAt": "2026-10-30T10:00:00Z"
}
```

Le jeton n'est renvoyé que dans `verificationUrl`, jamais seul.

### Erreurs

| Code | Cas |
|---|---|
| `400` | membre inconnu, exercice hors plage, photo trop lourde ou format non autorisé |
| `401` | non connecté |
| `403` | rôle Éditeur |
| `409` | une carte valide existe déjà pour ce membre et cet exercice (utiliser la réémission) ; ou révocation d'une carte déjà révoquée |

## Public (sans authentification, limité en débit par IP)

| Méthode | Chemin | Description |
|---|---|---|
| `GET` | `/api/public/cartes/{jeton}` | statut, nom, numéro de carte, exercice |
| `GET` | `/api/public/cartes/{jeton}/photo` | photo ; `Cache-Control: no-store` ; `404` si pas de photo ou carte inconnue |

### Réponse statut

```json
{
  "status": "VALID",
  "holderName": "Aminetou …",
  "cardNumber": "CJD-2026-0007",
  "schoolYear": 2026,
  "photoUrl": "/api/public/cartes/<jeton>/photo"
}
```

`status` ∈ `VALID`, `REVOKED`, `EXPIRED`, `UNKNOWN`. Pour `UNKNOWN`, seul `{ "status": "UNKNOWN" }` est renvoyé, avec `200` (même réponse pour un jeton mal formé).

### Limitation de débit

Bucket4j par IP sur `/api/public/cartes/**` ; dépassement → `429 Too Many Requests`.

## Interfaces internes (Spring Modulith)

- `cards.api.CardIssuance` : `issue(memberId, schoolYear, photo)`, `revoke(cardId)`, `reissue(cardId, photo)`. Utilisé par l'écran admin uniquement.
- `cards.api.CardVerification` : `verify(token)` → statut et données publiques. Utilisé par le contrôleur public uniquement.
- Le module `cards` n'accède à `member` que via l'interface publique de `members` (SPEC 014).
