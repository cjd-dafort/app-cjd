### SPEC 014.3 — Vue « Relancer les retards »

**Spec parente** SPEC 014 (US3) · **Branche** `036-vues-membres-cotisations` · **Priorité** P2 · **Dépend de** 014.5, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Relance` (un membre) | `BO-PC-Relance` (plusieurs membres) |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Fermer », « Passer au suivant », « Ouvrir WhatsApp ».
- À gauche : « Membres en retard · {n} », « Tout cocher » ou « Tout décocher », « {n} sélectionnés », « {n} sur {n} préparés » et sa barre ; par membre : case, nom, montant et mois, « Préparé ».
- À droite : nom, dû et « dernière relance : jamais » ou « aujourd'hui » ; langue « Français » ou « العربية » ; « Message, modifiable » ; « WhatsApp s'ouvre avec le message prêt ; c'est vous qui l'envoyez. La relance est notée au journal. »

**Téléphone** : « Relancer un membre » ; nom, dû, « Dernière relance : jamais » ; « Langue du message » ; « Langue préférée d'Aminata : français. » ; « Message (modifiable) » ; « « Ouvrir WhatsApp » prépare le message dans WhatsApp ; vous l'envoyez vous-même. La relance est notée dans le journal. » ; « Ouvrir WhatsApp ».

#### Texte du message

- Français : « Bonjour {prénom}, c'est Dialla, trésorière du Club des Jeunes de Dafort. Ta cotisation {mois} ({montant} MRU) n'est pas encore réglée. Tu peux payer par Bankily ou Masrvi au [numéro], ou en espèces lors de la prochaine réunion. Merci pour ton soutien ! »
- Arabe : texte de la maquette `BO-PC-Relance`, à relire (point ouvert n° 28).

#### Messages

« Message prêt dans WhatsApp pour {nom} ».

#### User Scenarios & Testing

*Test indépendant* : préparer trois relances à la suite ; chacune est notée.

1. **Quand** je clique « Ouvrir WhatsApp », **alors** le membre est noté « Préparé », l'avancement augmente et le suivant s'affiche.
2. **Quand** je clique « Passer au suivant », **alors** rien n'est noté pour ce membre ; le bouton est grisé s'il n'en reste pas d'autre.
3. **Quand** je change de langue, **alors** le message de cette langue s'affiche ; mes modifications sont gardées pour chaque membre et chaque langue.

#### Non dessiné

- Membre sans téléphone.

#### Requirements

- **FR-001** : Aucun message NE DOIT partir tout seul.
- **FR-002** : La langue de départ DOIT être celle préférée par le membre.
