### SPEC 001.1 — Mot de passe oublié

**Spec parente** SPEC 001 (US2, scénario 4) · **Branche** `001.1-mot-de-passe-oublie` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mot de passe oublié (3 étapes : demande, lien envoyé, nouveau mot de passe) | `BO-Mobile-MotDePasse` | `BO-PC-MotDePasse` |

### User Scenarios & Testing

**US1 — Retrouver l'accès sans aide (P1)**<br>*Test indépendant* : depuis « Mot de passe oublié ? », demander un lien, l'ouvrir, choisir un nouveau mot de passe, arriver sur le tableau de bord.

1. **Quand** je saisis mon e-mail et touche « Recevoir le lien », **alors** l'écran « Vérifiez votre boîte e-mail » s'affiche, que l'adresse ait un compte ou non.
2. **Quand** j'ouvre le lien (valable 15 minutes), **alors** je suis connecté et j'arrive sur « Nouveau mot de passe ».
3. **Quand** j'enregistre un mot de passe d'au moins 10 caractères, confirmé à l'identique, **alors** mes autres sessions sont fermées et j'arrive sur le tableau de bord.

### Edge Cases

- Plus de 3 demandes en 15 minutes pour la même adresse : même écran « lien envoyé », aucun e-mail de plus (SPEC-001/FR-004).
- Lien expiré ou déjà utilisé : message « Ce lien n'est plus valable » et bouton « Recevoir un nouveau lien ».
- Les deux champs diffèrent : message sous le second champ, rien n'est enregistré.

### Requirements

- **FR-001** : L'écran DOIT afficher le même message de confirmation, qu'un compte existe ou non (SPEC-001/FR-003).
- **FR-002** : Le nouveau mot de passe DOIT faire au moins 10 caractères ; un indicateur de solidité DOIT l'accompagner.
- **FR-003** : L'enregistrement DOIT fermer toutes les autres sessions et être inscrit au journal d'activité.
