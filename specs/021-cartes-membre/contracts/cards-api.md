# Contrat d'API — SPEC 021 Cartes de membre

Erreurs : `ProblemResponse` existant (`title`, `detail`, `errors[]`). Routes admin : session + CSRF ; sans session 401 ; Éditeur 403.

## Backoffice — `/api/admin/**` (ADMIN, TREASURER sauf mention)

### `GET /api/admin/cards?fiscalYear={int}&status={ACTIVE|REVOKED|REPLACED|EXPIRED}`
Exercice par défaut : en cours. 200 :
```json
{ "fiscalYear": 2026, "fiscalYearLabel": "2026-2027",
  "cards": [ { "id": "uuid", "memberId": "uuid", "memberNumber": "CJD-0042", "printedName": "…",
               "category": "STUDENT", "categoryLabel": "Étudiant", "status": "ACTIVE", "expired": false,
               "issuedAt": "…", "validUntil": "2027-08-31T23:59:59Z", "dueAlert": true,
               "verificationCount": 3, "lastVerifiedAt": "…" } ] }
```

### `GET /api/admin/members/{memberId}/card`
Panneau « Carte d'un membre ». 200 :
```json
{ "member": { "id": "uuid", "name": "…", "category": "STUDENT", "categoryLabel": "Étudiant",
              "memberNumber": "CJD-0042", "hasPhoto": true, "active": true },
  "eligibility": { "fiscalYear": 2026, "eligible": false, "dueStatus": "LATE",
                   "reason": "Cotisation d'octobre due : 500 MRU" },
  "activeCard": { "...": "même forme qu'une ligne de la liste, + verificationCode (affiché XXXX-XXXX-XXXX), verificationUrl" },
  "history": [ { "id": "uuid", "fiscalYear": 2025, "status": "REPLACED", "revocationReason": null, "issuedAt": "…" } ] }
```
404 si membre inconnu.

### `POST /api/admin/members/{memberId}/cards`
Génère la carte de l'exercice en cours. 201 + carte. 409 si carte active ; 422 si non éligible (`detail` = raison).

### `GET /api/admin/cards/{id}/card.pdf` · `GET /api/admin/cards/{id}/card.png`
`application/pdf` (2 pages, 89,6 × 58 mm) · `image/png` (recto au-dessus du verso). `Cache-Control: no-store`, `Content-Disposition: attachment; filename="carte-CJD-0042.pdf|png"`. Carte révoquée ou remplacée : 409.

### `POST /api/admin/cards/sheet.pdf`
Corps `{ "cardIds": ["uuid", …] }` (1 à 100, cartes `ACTIVE` non expirées, sinon 422). `application/pdf` A4, 10 cartes par page, recto puis verso miroir, traits de coupe. Journal `card.sheet.printed`.

### `POST /api/admin/cards/{id}/revoke` — **ADMIN seulement**
Corps `{ "reason": "LOST" | "LEFT_CLUB" | "ERROR" }` (obligatoire, sinon 422). 200 + carte. 409 si la carte n'est pas `ACTIVE`. Trésorier : 403.

### `POST /api/admin/cards/{id}/reissue`
201 + nouvelle carte ; l'ancienne passe `REPLACED`. 409 si la carte n'est pas `ACTIVE` ou pas de l'exercice en cours ; 422 si le membre n'est plus éligible.

### `GET /api/admin/cards/{id}/share-message?language={fr|ar}`
200 `{ "text": "…", "verificationUrl": "https://…/v/K7QF3M9PX2TA", "phone": "22236000000" | null }`.

### Photo du membre (module `members`)
- `PUT /api/admin/members/{id}/photo` — multipart `file` + `x`,`y`,`size` (carré, pixels de l'image d'origine). 200 `{ "hasPhoto": true }`. 413 / 415 / 422 selon `PrivateDocuments`.
- `GET /api/admin/members/{id}/photo` — `image/jpeg`, `no-store` ; 404 sans photo.
- `DELETE /api/admin/members/{id}/photo` — 204.

## Public — `/api/public/cards/**` (sans session, 20 requêtes/min/IP)

### `GET /api/public/cards/{code}`
`code` normalisé (R-03). Toujours 200 (sauf 429) :
```json
{ "status": "VALID", "card": { "printedName": "…", "memberNumber": "CJD-0042", "category": "STUDENT",
  "categoryLabel": { "fr": "Étudiant", "ar": "طالب" }, "validUntil": "2027-08-31", "hasPhoto": true } }
```
`status` ∈ `VALID | EXPIRED | REVOKED | REPLACED | NOT_FOUND` ; `card` est `null` hors `VALID`. Jamais de téléphone, d'e-mail, de montant, d'identifiant interne. En-têtes `Cache-Control: no-store`, `X-Robots-Tag: noindex`.
429 : `{ "title": "Trop de vérifications", "detail": "Réessayez dans une minute." }` + `Retry-After: 60`.

### `GET /api/public/cards/{code}/photo`
`image/jpeg` 256 px, `no-store`, seulement si la carte est `VALID` et a une photo ; sinon 404. Ne compte pas comme vérification.

## Site (SSR)

- `GET /v/{code}` → 302 vers `/ar/verifier/{code}` si la première langue d'`Accept-Language` est `ar`, sinon `/fr/verifier/{code}`.
- `/{lang}/verifier` : saisie du code ; `/{lang}/verifier/{code}` : résultat. En-têtes `noindex`, `no-store`, `no-referrer`.
