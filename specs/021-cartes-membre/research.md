# Recherche — Cartes de membre vérifiables

Aucun `[NEEDS CLARIFICATION]` n'est resté dans `spec.md` : les trois points métier ont été tranchés par le bureau. Les choix techniques ci-dessous ont été vérifiés par rapport à la spec technique, à la constitution et aux SPEC déjà livrées.

## 1. Génération du QR code

- **Décision** : ZXing `core`, rendu SVG côté serveur, intégré au PDF.
- **Rationale** : pas de JavaScript requis (constitution III) ; bibliothèque standard, Apache-2.0 ; SVG vectoriel net à l'impression.
- **Alternatives** : bibliothèque JavaScript côté front (ajoute du JS sur le backoffice et ne fonctionne pas pour le PDF) ; service tiers de QR (fuite de l'URL vers un tiers, interdit par la constitution VII).

## 2. Génération du PDF recto-verso

- **Décision** : Thymeleaf + OpenHTMLtoPDF, en français pour la V1.
- **Rationale** : déjà retenu pour SPEC 015 (spec technique) ; pas de nouvelle technologie.
- **Alternatives** : génération côté navigateur (dépend du poste du trésorier, rendu inégal) ; Apache PDFBox directement (plus bas niveau, plus de code à maintenir).

## 3. Jeton de vérification

- **Décision** : 32 octets `SecureRandom`, base64url, unique en base.
- **Rationale** : non devinable (FR-011) ; pas d'identifiant interne exposé ; suffisamment court pour un QR code lisible.
- **Alternatives** : UUID v4 (122 bits effectifs, acceptable mais moins net) ; identifiant séquentiel (énumérable, rejeté).

## 4. Stockage de la photo

- **Décision** : fichier privé sous `prive/cartes/`, servi uniquement par `GET /api/public/cartes/{jeton}/photo`, `Cache-Control: no-store`.
- **Rationale** : la photo n'est jamais sous une URL publique devinable ; réutilise `StockageMedias` (SPEC 003) et le principe des justificatifs de SPEC 013.
- **Alternatives** : photo dans la bibliothèque publique de médias (URL publique, cache un an : exposition permanente, rejeté) ; photo intégrée en base (gonfle la base, rejeté).

## 5. Limitation de débit de la route publique

- **Décision** : Bucket4j en mémoire, par IP, même configuration que la connexion (SPEC 001) et le formulaire de contact (SPEC 009).
- **Rationale** : un seul VPS (spec technique §4) ; pas besoin de Redis.
- **Alternatives** : aucune limite (risque d'énumération de jetons) ; limite via le reverse proxy Caddy (moins testable en CI).

## 6. Expiration

- **Décision** : calculée à la lecture à partir de `school_year`, sans colonne stockée.
- **Rationale** : pas de tâche planifiée à exploiter (constitution VIII) ; la date exacte de fin d'exercice vient de SPEC 013 et reste [À CONFIRMER].
- **Alternatives** : colonne `expires_on` remplie à l'émission (ajoute une source de vérité pour la date de fin d'exercice).

## 7. Réponse de la page publique pour une carte inconnue ou mal formée

- **Décision** : même réponse HTTP 200 et même statut « inconnue » pour un jeton inexistant ou mal formé.
- **Rationale** : pas d'énumération par différence de réponse (FR-007).
- **Alternatives** : 404 (permet de distinguer les formats, rejeté).
