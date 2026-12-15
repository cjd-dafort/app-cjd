### SPEC 007.1 — Ajouter ou modifier un membre du bureau

**Spec parente** SPEC 007 (US1) · **Branche** `007.1-membre-bureau` · **Priorité** P1 · **Dépend de** 007, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire membre du bureau (avec aperçu sur PC) | `BO-Mobile-Bureau-Membre` | `BO-PC-Bureau-Membre` |
| Anciens membres | `BO-Mobile-Anciens` | `BO-PC-Anciens` |

### User Scenarios & Testing

**US1 — Tenir l'équipe à jour (P1)**<br>*Test indépendant* : ajouter un membre avec portrait et fonction FR/AR, le passer en « Ancien », le réactiver.

1. **Quand** j'enregistre nom, fonction FR, fonction AR et portrait, **alors** le membre apparaît dans « Notre équipe » immédiatement.
2. **Quand** je choisis le statut « Ancien », **alors** il quitte le site et apparaît dans « Anciens membres ».
3. **Quand** je touche « Réactiver » dans « Anciens membres », **alors** il redevient actif et revient sur le site.
4. **Quand** un administrateur supprime un membre, **alors** une confirmation propose plutôt « Ancien » ; la suppression est inscrite au journal.

### Edge Cases

- Fonction AR vide : le site arabe masque la fonction (point ouvert n° 6).
- Membre du bureau lié à une fiche du registre (SPEC 014) : lien facultatif, affiché sous le formulaire.

### Requirements

- **FR-001** : Le formulaire DOIT permettre de lier le membre du bureau à sa fiche du registre (facultatif).
- **FR-002** : L'aperçu PC DOIT montrer la carte telle qu'elle apparaîtra sur le site (portrait, nom, fonctions FR et AR).
