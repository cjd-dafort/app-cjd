# Quickstart — SPEC 009

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d          # PostgreSQL + Mailpit (http://localhost:8025)
cd api && ./mvnw spring-boot:run                        # API (8080)
cd web && npm run start:site                            # site (4200) ; npm run start:admin  (4300)
```

Dans le backoffice, renseigner « Adresse de réception des messages du formulaire » (Paramètres) avec une adresse
quelconque : Mailpit capte tout. Créer un administrateur et un éditeur (voir `api/CLAUDE.md`).

## Parcours de validation

1. **Envoi FR** : `http://localhost:4200/fr#contact` → remplir, envoyer → « Merci » ; Mailpit montre la copie avec lien
   vers `/messages/{id}`. Le message est en tête de la liste, « Nouveau ».
2. **Envoi AR** : même parcours sur `/ar` (mise en page de droite à gauche, champ contact lisible de gauche à droite).
3. **Erreurs** : laisser un champ vide ; l'erreur est sous le champ, le focus va dessus, rien n'est envoyé.
4. **Échec réseau** : arrêter l'API, envoyer ; le texte reste, le message d'échec propose WhatsApp.
5. **Sans JavaScript** : désactiver JavaScript, envoyer ; redirection vers `/fr?contact=sent#contact-form`, « Merci ».
6. **Anti-spam** : quatre envois valides en une heure → le 4ᵉ ne crée rien, l'écran reste « Merci » ; un envoi avec le champ
   `website` rempli ne crée rien.
7. **Traitement** : ouvrir le message (→ Lu, compteur −1), « Répondre sur WhatsApp » (téléphone) / « par e-mail »,
   « Marquer comme traité » puis « annuler », écrire une note ; filtre « Non lus » / « Traités », recherche.
8. **Export** (administrateur) : « Export CSV » ; ouvrir dans Excel/LibreOffice (accents, arabe, cellule `=1+1` neutralisée).
9. **Suppression** (administrateur) : confirmer ; l'éditeur ne voit pas le bouton (403 sur la route).
10. **Relances** : couper Mailpit, envoyer ; trois relances (1, 5, 15 min), puis la pastille « copie non envoyée ».

## Commandes de test

```bash
cd api && ./mvnw verify                        # JUnit + Testcontainers + Modulith
cd web && npm run build && npm test            # Vitest
cd web && npx playwright test e2e/messages.spec.ts   # mobile et desktop, FR et AR
```

## Scénario → test

| Spec | Test |
|---|---|
| US1.1, SC-001 | `MessageIntegrationTest` (201 + présent en base) ; E2E `messages.spec.ts` envoi FR/AR, mobile et desktop |
| US1.2, edge cases de format | `MessageValidationTests` (nom, contact e-mail/téléphone, profil, texte, bidi) ; `contact-form.spec.ts` (erreur sous le champ, focus) |
| US1.3 | `contact-form.spec.ts` (échec réseau : texte conservé, lien WhatsApp) |
| US1.4, FR-008, FR-014 | `contact-form.spec.ts` + `i18n.spec.ts` (clés `contactForm.*` en FR et AR) |
| US1.5 | E2E AR : `dir="rtl"`, champ contact `dir="ltr"`, aucun défilement horizontal 360-1920 px |
| US2.1, US2.2 | `MessageStatusTests` (NEW → READ, compteur) ; `messages-page.spec.ts` ; E2E |
| US2.3, US2.4, R-11 | `reply-links.spec.ts` (WhatsApp, mailto, langue du message) ; `MessageStatusTests` (traiter/annuler) |
| US2.5, R-14 | `MessageNoteTests` (note, dernier auteur, dernière écriture gagne) |
| US3, SC-002, SC-003 | `MessageMailerTests` (contenu, lien admin, lien WhatsApp, Reply-To) ; `MessageCopyRetryTests` (3 relances, FAILED, SKIPPED) |
| US4.1, US4.2 | `MessageQueryTests` (filtre, recherche sans accents, pagination, effectifs) |
| US4.3, US4.4, SC-007 | `MessageCsvTests` (BOM, `;`, injection de formule, sans note, filtre) ; `MessageAuthorizationTests` |
| US5, SC-008 | `MessagePurgeTests` (12 mois, non traités épargnés, annulation) ; `MessageAuthorizationTests` (suppression ADMIN) |
| Spam, SC-006 | `SlidingWindowLimiterTests`, `PublicMessageSpamTests` (piège, 4ᵉ envoi, même réponse) |
| FR-012 | `MessageAuthorizationTests` : 401 sans session sur chaque route ; 403 éditeur sur DELETE et export ; 403 trésorier |
| FR-015 | `PublicMessageNoCookieTests` (aucun `Set-Cookie`) ; `MessageLogTests` (aucun contenu dans les journaux) |
| FR-016, R-01 | `PublicMessageFormPostTests` (303 + paramètre `contact`, `lang` borné) |
| Migration | `MigrationV009Tests` (rejouée sur base vide, contraintes) |
| Contrat | `MessageContractTests` (réponses conformes à `contracts/messages-api.yaml`) |
