# Feature Specification: Relance WhatsApp

**Feature Branch**: `014.3-relance-whatsapp`

**Created**: 2026-12-25

**Status**: Implémentée, PR ouverte ; écarts de maquette à trancher (T011)

**Input**: `docs/specs-input/014.3-relance-whatsapp/spec-input.md` (enfant de la SPEC 014, FR-006).

## Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Relance d'un membre (message FR / AR) | `BO-Mobile-Relance` | `BO-PC-Relance` (liste des retards + message) |

Les noms, montants et numéros des planches sont des exemples, jamais recopiés comme contenu.

## Existant réutilisé

La SPEC 022 (US5) ouvre déjà WhatsApp avec un message rédigé dans la langue du membre, sans le montrer avant ni garder
de trace. Cette spec remplace cette ouverture directe par un écran : message relu et modifiable, relance notée,
plusieurs membres à la suite. Le calcul des mois dus et des montants ne change pas.

## Clarifications

### Session 2026-12-25 (réponses recommandées, hypothèses à confirmer)

- Q: Quand la relance est-elle notée ? → A: Au clic sur « Ouvrir WhatsApp ». L'application ne peut pas savoir si le message a ensuite été envoyé ; l'écran le dit.
- Q: Que garde-t-on d'une relance ? → A: Le membre, l'exercice, la langue et la date. Le texte n'est pas conservé (minimisation) ; l'auteur est au journal d'activité.
- Q: Quels moyens de paiement citer ? → A: Les numéros Bankily et Masrvi des paramètres (section Dons), seuls numéros connus du club, et les espèces à la prochaine réunion. Un numéro non renseigné n'est pas cité et l'écran le signale `[À CONFIRMER]` : un repère n'est jamais envoyé à un membre.
- Q: Comment signer ? → A: Du nom d'affichage de la personne connectée et du nom du club. « Trésorière » (planche) n'est pas repris : le genre et la fonction ne sont pas connus.
- Q: Tutoiement ou vouvoiement ? → A: Tutoiement, comme la planche.
- Q: Quels membres figurent dans la liste ? → A: Ceux « En retard » ou « Partiel » de l'exercice, comme le filtre « En retard » de la SPEC 022.
- Q: Que deviennent les relances d'un membre anonymisé ou supprimé ? → A: Elles sont effacées ; l'export des données d'un membre les contient.
- Q: La relance de plusieurs membres existe-t-elle au téléphone ? → A: La planche mobile ne montre qu'un membre ; on relance le suivant depuis la liste des cotisations.

## User Scenarios & Testing

### User Story 1 - Relancer sans recopier (Priority: P2)

Le trésorier relit un message déjà rédigé, l'ajuste, l'ouvre dans WhatsApp et l'envoie lui-même. Il voit quand le
membre a été relancé pour la dernière fois.

**Independent Test**: relancer un membre arabophone qui doit deux mois ; modifier le texte ; WhatsApp s'ouvre avec le
texte modifié ; la date de relance figure sur sa fiche et l'opération au journal.

**Acceptance Scenarios**:

1. **Quand** je touche « Relancer » sur un membre en retard, **alors** un message prérempli (nom, mois dus, montant, moyens de paiement) s'affiche dans sa langue préférée ; je peux changer de langue et modifier le texte.
2. **Quand** je touche « Ouvrir WhatsApp », **alors** WhatsApp s'ouvre avec ce message ; je l'envoie moi-même. La relance est notée (date) sur la fiche et dans le journal.
3. **Sur ordinateur**, **quand** je sélectionne plusieurs membres en retard, **alors** les messages se préparent l'un après l'autre (« Passer au suivant »), avec ma position (« 1 sur 3 »).

### Edge Cases

- Le membre a payé entre-temps, est passé « Ancien » ou n'a plus de téléphone : rien ne s'ouvre, rien n'est noté, l'écran l'explique.
- Membre sans téléphone : visible dans la liste, non sélectionnable, avec l'explication.
- Texte vidé : « Ouvrir WhatsApp » est refusé avec un message sous le champ.
- Changement de langue après une modification : chaque langue garde son texte modifié tant que l'écran est ouvert.
- La lecture ou l'enregistrement échoue : la fenêtre WhatsApp ne s'ouvre pas et le texte saisi est conservé.
- Mois partiel : le message annonce le reste à payer et tient compte du versement.
- Aucun membre en retard : la liste l'indique.

## Requirements

### Functional Requirements

- **FR-001**: Aucun message NE DOIT partir sans action de l'utilisateur dans WhatsApp.
- **FR-002**: Le message DOIT contenir le nom du membre, les mois dus, le montant restant et les moyens de paiement connus, en français ou en arabe ; la langue préférée du membre est choisie par défaut.
- **FR-003**: Le message DOIT être modifiable avant l'ouverture de WhatsApp ; c'est le texte modifié qui est transmis.
- **FR-004**: Chaque ouverture de WhatsApp DOIT être notée (membre, exercice, langue, date) et inscrite au journal d'activité, sans nom, téléphone ni texte du message.
- **FR-005**: La date de la dernière relance DOIT s'afficher sur l'écran de relance (« jamais » sinon). La fiche du membre ne
  l'affiche plus : la planche ne la porte pas (SPEC 014.4, clarification du 2026-12-30).
- **FR-006**: Sur ordinateur, l'écran DOIT lister les membres en retard, permettre d'en sélectionner plusieurs et de passer de l'un à l'autre.
- **FR-007**: L'écran et ses données DOIVENT être réservés aux trésoriers et aux administrateurs (401 sans session, 403 pour un éditeur).
- **FR-008**: Une relance NE DOIT PAS être enregistrée pour un membre qui ne doit rien, « Ancien » ou sans téléphone.
- **FR-009**: Les relances DOIVENT être effacées avec l'anonymisation ou la suppression du membre et figurer dans l'export de ses données.

### Key Entities

- **Relance** : membre, exercice, langue, date et heure.

## Success Criteria

- **SC-001**: Relancer un membre depuis la liste des cotisations demande deux gestes (« Relancer », « Ouvrir WhatsApp ») quand le texte convient.
- **SC-002**: 100 % des ouvertures de WhatsApp depuis cet écran sont notées ; 0 relance notée quand rien n'est dû (contrôle automatisé).
- **SC-003**: Les parcours passent au téléphone et à l'ordinateur, sans défilement horizontal de 360 à 1920 px.

## Assumptions

- Le backoffice est en français ; seul le message suit la langue du membre. Textes arabes `[À CONFIRMER]` par le bureau.
- Les numéros de don servent aussi aux cotisations `[À CONFIRMER]` par le bureau.
- Écarts assumés avec les planches : bouton WhatsApp au vert des jetons (le vert de la planche ne donne que 4,1:1 avec le blanc) ; champ de message bordé, pour être reconnu comme modifiable.
