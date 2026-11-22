### SPEC 021 — Cartes de membre vérifiables

**Branche** `021-cartes-membre` · **Priorité** P2 (Finances) · **Dépend de** 001, 003, 014, 008

Le bureau génère une carte de membre pour chaque membre du registre (SPEC 014). Les membres **ne se connectent pas** : la carte est un document remis par le bureau, vérifiable par QR code sur une page publique. Numéro « 016 » dans la v1.3 en ligne, renuméroté 021 (016 à 020 pris dans le dépôt).

**Maquettes (source de vérité)** : planches *BO · Mobile · Carte* et *BO · PC · Cartes* de l'artifact de maquette, à lire avec l'outil Artifact avant de coder. Les planches ne sont pas dans `docs/design/sources/` : signaler si elles restent illisibles.

#### User Scenarios & Testing

**US1 — Émettre une carte (P2, trésorier)**
*Test indépendant* : pour un membre à jour de sa cotisation, générer sa carte ; elle affiche son nom, son numéro de carte et un QR code.

1. **Étant donné** un membre actif, **quand** je demande sa carte, **alors** une carte recto-verso est générée (aperçu avant envoi).
2. **Étant donné** un membre, **quand** je l'envoie par WhatsApp ou par e-mail, **alors** le message et la carte partent avec le lien de vérification.
3. **Étant donné** une carte déjà émise, **quand** je la révoque, **alors** la page de vérification l'indique comme révoquée.

**US2 — Vérifier une carte (P2, public)**
*Test indépendant* : scanner le QR code d'une carte valide depuis un téléphone ; la page affiche nom, numéro de carte et statut, en FR et en AR.

1. **Étant donné** une carte valide, **quand** je scanne le QR code, **alors** la page de vérification affiche « Carte valide » et les seules données autorisées.
2. **Étant donné** une carte révoquée ou inconnue, **alors** la page affiche un statut explicite, sans rien révéler du membre.

**US3 — Ne voir que ce que mon rôle permet (P2)**
1. **Étant donné** un Éditeur, **quand** il ouvre l'API ou l'écran Cartes, **alors** il reçoit 403.
2. **Étant donné** un Trésorier ou un Administrateur, **alors** il accède aux cartes.

#### Edge Cases
- Membre sans cotisation à jour : [NEEDS CLARIFICATION : la carte est-elle refusée, ou émise avec un avertissement ?]
- Renouvellement annuel : [NEEDS CLARIFICATION : une carte a-t-elle une date de validité ?]
- Carte perdue ou photocopiée : [NEEDS CLARIFICATION : faut-il un mécanisme de réémission, et l'ancienne carte est-elle révoquée automatiquement ?]

#### Requirements
- **FR-001** : Le système DOIT générer une carte de membre pour un membre du registre, avec un numéro de carte unique et un QR code.
- **FR-002** : L'émission, la révocation et la consultation des cartes DOIVENT être réservées aux rôles Administrateur et Trésorier ; un Éditeur reçoit 403.
- **FR-003** : La page publique de vérification DOIT être accessible sans compte, en FR et en AR, et ne DOIT afficher que le nom, le numéro de carte et le statut.
- **FR-004** : La page de vérification DOIT afficher « révoquée » ou « inconnue » sans révéler aucune donnée du membre.
- **FR-005** : La carte DOIT être imprimable en recto-verso ; le bureau peut l'envoyer par WhatsApp ou par e-mail.
- **FR-006** : Les textes visibles DOIVENT exister en FR et en AR (aucun texte codé en dur) ; la mise en page RTL DOIT utiliser des propriétés CSS logiques.
- **FR-007** : Les écrans DOIVENT exister en mobile (390 px) ET en desktop (1440 px), livrés et testés ensemble.
- **FR-008** : Aucune donnée de membre ne DOIT figurer dans l'API publique hors de la page de vérification, ni dans les journaux.

#### Success Criteria
- **SC-001** : Une carte est générée en moins de 3 secondes pour un membre du registre.
- **SC-002** : Une carte scannée sur une carte valide affiche le statut en moins de 2 secondes sur 4G.
- **SC-003** : Les tests de rôle (403 pour l'Éditeur) et de non-fuite de données passent.
- **SC-004** : Lighthouse « mobile 4G lente » et « desktop » de la page de vérification : LCP < 2,5 s, accessibilité ≥ 95.

#### Points ouverts
- [NEEDS CLARIFICATION : contenu exact du recto et du verso (logo, photo du membre ?)]
- [NEEDS CLARIFICATION : données affichées publiquement, au-delà du nom, du numéro et du statut]
- [NEEDS CLARIFICATION : mode d'envoi principal (WhatsApp, e-mail, impression)]
- [À CONFIRMER : durée de validité et procédure de renouvellement]
