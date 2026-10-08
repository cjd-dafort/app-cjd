## Contexte technique propre à la spec
- Endpoints : `POST /api/public/messages` ; `GET /api/admin/messages?statut=&page=`, `GET|PATCH|DELETE /api/admin/messages/{id}`, `GET /api/admin/messages/export.csv`.
- Envoi e-mail asynchrone (`@Async` + table d'envoi ou Spring Retry), modèles Thymeleaf FR.
- Lien WhatsApp : `https://wa.me/222XXXXXXXX?text=…` encodé.
- Compteur de non-lus : `GET /api/admin/compteurs` partagé avec le tableau de bord (SPEC 011).
