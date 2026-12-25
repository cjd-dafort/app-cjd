# Contrat — relances (ADMIN, TREASURER)

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/api/admin/dues/{memberId}/{fiscalYear}/reminder` | remplace la réponse de la SPEC 022 : `{ language, texts: { FR, AR }, whatsappNumber, lastRemindedAt, missingPaymentNumbers }` ; `no-store` |
| POST | `/api/admin/dues/{memberId}/{fiscalYear}/reminders` | corps `{ language }` ; `201 { remindedAt }` ; journal `due.reminder.recorded` |

- `language` : langue préférée du membre ; `whatsappNumber` : indicatif compris, sans « + », `null` sans téléphone.
- `missingPaymentNumbers` : `BANKILY`, `MASRVI` non renseignés dans les paramètres.
- Erreurs : `404` membre inconnu ; `409 NOTHING_DUE` (rien de dû, « Ancien ») ; `409 NO_PHONE` (POST) ; `400` langue absente.
- Fiche (`GET /api/admin/members/{id}`, et `/export`) : `reminders: [{ fiscalYear, language, remindedAt }]`, la plus récente d'abord.
- Anonyme : 401 ; éditeur : 403.
