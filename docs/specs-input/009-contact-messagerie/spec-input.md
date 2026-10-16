### SPEC 009 — Formulaire de contact et messagerie

**Branche** `009-contact-messagerie` · **Priorité** P1 · **Dépend de** 001, 002, 008

#### User Scenarios & Testing

**US1 — Envoyer un message depuis le site (P1, visiteur)**
*Test indépendant* : remplir le formulaire sur `/ar`, envoyer ; le message apparaît dans le backoffice et une copie arrive par e-mail.

1. **Quand** je remplis nom complet, e-mail ou téléphone, profil (« Vous êtes »), message, et envoie, **alors** le bouton passe à « Envoi… » puis l'écran « Merci, votre message est envoyé » s'affiche avec le délai de réponse.
2. **Quand** un champ est vide ou invalide, **alors** l'erreur s'affiche sous le champ concerné, le focus y va, et rien n'est envoyé.
3. **Quand** l'envoi échoue (réseau), **alors** mon texte est conservé et le message « L'envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp » s'affiche.

**US2 — Traiter les messages (P1, éditeur)**
1. **Quand** un message arrive, **alors** il apparaît en tête de liste, marqué « Nouveau », et le compteur de l'onglet Messages augmente.
2. **Quand** j'ouvre un message, **alors** je vois : nom, profil, date et heure, langue du site, contact, texte, et les boutons de réponse.
3. **Quand** je touche « Répondre », **alors** WhatsApp s'ouvre si le contact est un téléphone, sinon mon application e-mail, avec une formule d'accueil dans la langue du message.
4. **Quand** je touche « Marquer comme traité », **alors** le message passe en « Traité » ; je peux annuler.
5. **Quand** j'écris une note interne, **alors** elle est enregistrée et visible seulement par l'équipe.

**US3 — Copie par e-mail (P1)**
1. **Quand** un message arrive, **alors** une copie est envoyée à l'adresse définie dans les paramètres, avec un lien vers le message dans le backoffice.

**US4 — Filtrer et exporter (P2)**
1. **Quand** je filtre « Non lus » ou « Traités », **alors** la liste se restreint.
2. **Quand** un administrateur clique « Export CSV », **alors** il télécharge les messages filtrés (UTF-8 avec BOM, compatible Excel).

#### Edge Cases
- Spam : champ piège invisible + 3 envois maximum par IP et par heure ; au-delà, refus silencieux côté utilisateur, journal côté serveur.
- Contact au format ni e-mail ni téléphone : refusé.
- Message de plus de 2 000 caractères : refusé avec compteur.
- Échec d'envoi de la copie e-mail : le message est quand même enregistré ; nouvel essai automatique 3 fois.
- Suppression : administrateur seulement, après confirmation.

#### Requirements
- **FR-001** : Le formulaire DOIT comporter : nom complet (2 à 80 car.), e-mail ou téléphone, profil parmi *Parent ou élève, Futur bénévole, Donateur, ONG ou bailleur de fonds, Entreprise, Institution publique*, message (10 à 2 000 car.). Tous obligatoires.
- **FR-002** : Le système DOIT enregistrer la langue du site et la date de réception.
- **FR-003** : Le système DOIT envoyer une copie e-mail du message à l'adresse des paramètres (SPEC 002).
- **FR-004** : Les messages DOIVENT avoir les statuts `NOUVEAU`, `LU`, `TRAITE`, et une note interne.
- **FR-005** : Le système DOIT protéger le formulaire contre le spam sans CAPTCHA visible.
- **FR-006** : Le système DOIT proposer un export CSV aux administrateurs.
- **FR-007** : Le système DOIT supprimer automatiquement les messages traités au bout de `[NEEDS CLARIFICATION: durée de conservation — 12 mois ?]`.
- **FR-008** : Le formulaire DOIT afficher une mention d'information sur l'usage des données.

**Key Entities**
- **Message** : nom, contact, type de contact (`EMAIL`, `TELEPHONE`), profil, texte, langue, statut, note interne, reçu le, traité par/le, copie e-mail envoyée (oui/non, essais).

#### Success Criteria
- **SC-001** : 100 % des messages valides envoyés sont présents dans le backoffice (test E2E).
- **SC-002** : La copie e-mail arrive en moins de 2 minutes dans 95 % des cas.
- **SC-003** : Un éditeur répond à un message sur WhatsApp en 2 gestes depuis la notification e-mail.
