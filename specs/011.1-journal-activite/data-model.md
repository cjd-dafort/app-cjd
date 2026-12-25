# Data model — SPEC 011.1

Migration `V011_1__audit_log_details.sql` : ajout seul, compatible avec la version précédente de l'API
(`out-of-order: true` déjà actif).

## `audit_log` (existante, colonnes ajoutées)

| Colonne | Type | Règle |
|---|---|---|
| `detail` | text null | objet concerné, sans l'action ; `null` pour les anciennes lignes : `label` sert alors de détail |
| `changes` | jsonb null | liste d'`ActivityChange` ; `null` sans modification |
| `search_text` | text, `GENERATED ALWAYS … STORED` | `audit_search_text(label, detail, changes)` ; jamais écrite par l'API |

Colonnes inchangées : `id`, `user_id`, `action`, `content_type`, `content_id`, `label`, `created_at`. Aucune ligne existante n'est
réécrite par l'application ; aucune route ne modifie ni ne supprime une ligne (FR-008).

Fonctions SQL `IMMUTABLE` : `audit_fold(text)` (repli) et `audit_search_text(text, text, jsonb)`. Elles ne changent plus une fois
livrées : une évolution demande une nouvelle fonction et une nouvelle colonne.

## `ActivityChange` (élément de `changes`)

| Champ | Type | Règle |
|---|---|---|
| `field` | texte ou `null` | libellé français du champ, langue comprise si utile (« nom arabe ») ; `null` quand `detail` le dit déjà (« Nom de la personne : Éditeur → Trésorier », paramètre) |
| `from`, `to` | texte ou `null` | valeurs affichables figées ; `null` = « (vide) » |
| `masked` | booléen | vrai pour une donnée sensible, un texte long ou une image : `from` et `to` sont `null` |

Règles : un champ inchangé n'est jamais cité ; un enregistrement donne une activité, sauf les activités distinctes déjà
livrées (FR-002 et Clarifications de la spec). Montants : « 8 500 MRU ». Dates : « 24 déc. 2026 ». Rôles et statuts : noms français.

## Modules complétés

| Activité | Changements avec valeurs | Sans valeur |
|---|---|---|
| Rôle, statut d'un compte (nom dans `detail`) | rôle, statut | — |
| Paramètres | valeur du paramètre | e-mails, logo |
| Compte de caisse | nom, solde d'ouverture, statut | — |
| Catégorie de caisse | nom, nom arabe, statut | — |
| Opération (SPEC 013.1) | montant, date, compte, catégorie, libellé | bénéficiaire, justificatif |
| Subvention | statut, bailleur, titre, montant accordé, dates, référence de la convention | fichier de la convention, action et partenaire liés |
| Barème | montant par catégorie, délai | — |
| Catégorie d'un membre | catégorie | — |
| Fiche d'un membre | — | chaque champ changé |
| Action | titre, lieu, date, année scolaire, mise en avant | photo, description et mention courte FR / AR, résultats |
| Actualité, accroche, constat, qui sommes-nous, publics | titre, mot mis en valeur, boutons, dates | textes longs FR / AR, image |
| Bureau, partenaire | nom, fonction, lien, visibilité | portrait, logo |

## `ActivityDomain` (énumération, non stockée)

| Valeur | Libellé | Pastille | Codes d'action |
|---|---|---|---|
| `CONTENT` | Contenu | verte | `action.*`, `news.*`, `hero.*`, `findings.*`, `about.*`, `board-member.*`, `partner.*`, `audience.*`, `media.*` |
| `MESSAGES` | Messages | bleue | `message.*`, `messages.*` |
| `CASH` | Caisse | orange | `cash.*` |
| `MEMBERS` | Membres | neutre | `member.*`, `due.*` |
| `CARDS` | Cartes | rouge clair | `card.*` |
| `REPORTS` | Rapports | neutre | `report.exported`, `grant.*`, `transparency.*`, `audit-log.exported` |
| `USERS` | Utilisateurs | bleue | `INVITATION`, `INVITATION_RESENT`, `ROLE_CHANGED`, `ACCOUNT_*`, `SESSIONS_REVOKED` |
| `SETTINGS` | Paramètres | neutre | `SETTING_UPDATED` |
| `LOGIN` | Connexion | neutre | `LOGIN`, `PASSWORD_CHANGED` |
| `OTHER` | Autre | neutre | tout code absent du catalogue |

Le catalogue énumère chaque code en entier, avec sa phrase (annexe) ; les `*` ci-dessus ne sont qu'un résumé.

Nouveau code : `audit-log.exported`, type de contenu `AUDIT_LOG` ; visible des seuls administrateurs dans le fil (`ActivityScope`).

## Conservation et effacement

Purge inchangée : 24 mois, 10 ans pour la finance (`[À CONFIRMER]`). `detail` et `changes` partent avec la ligne.

Un libellé d'opération saisi à la main peut contenir un nom. Sur demande d'effacement, la procédure de la SPEC 013.1 est étendue :
un administrateur de la base, après sauvegarde, met aussi à jour `label`, `detail` et `changes` des lignes identifiées de
`audit_log` dans la même transaction. `search_text` se recalcule seul.

## Annexe — catalogue des activités

Relevé dans le code le 2026-12-24. Phrase affichée après le nom de la personne ; accord au masculin, forme de la planche
(« s'est connecté »), le genre n'étant pas connu.

**`CONTENT`**

| Code | Phrase |
|---|---|
| `action.created` | a créé une action |
| `action.saved` | a modifié une action |
| `action.published` | a publié une action |
| `action.unpublished` | a dépublié une action |
| `action.restored` | a restauré une version d’une action |
| `action.reordered` | a réordonné les actions |
| `action.deleted` | a supprimé une action |
| `news.created` | a créé une actualité |
| `news.saved` | a modifié une actualité |
| `news.published` | a publié une actualité |
| `news.unpublished` | a dépublié une actualité |
| `news.scheduled` | a programmé une actualité |
| `news.unscheduled` | a annulé la programmation d’une actualité |
| `news.draft-discarded` | a abandonné les modifications d’une actualité |
| `news.deleted` | a supprimé une actualité |
| `hero.saved` | a modifié l’accroche |
| `hero.published` | a publié l’accroche |
| `findings.saved` | a modifié le constat |
| `findings.published` | a publié le constat |
| `about.edited` | a modifié « Qui sommes-nous » |
| `board-member.created` | a ajouté un membre du bureau |
| `board-member.edited` | a modifié un membre du bureau |
| `board-member.status` | a changé le statut d’un membre du bureau |
| `board-member.reordered` | a réordonné le bureau |
| `board-member.deleted` | a retiré un membre du bureau |
| `partner.created` | a ajouté un partenaire |
| `partner.edited` | a modifié un partenaire |
| `partner.reordered` | a réordonné les partenaires |
| `partner.deleted` | a supprimé un partenaire |
| `audience.edited` | a modifié un public « Devenir partenaire » |
| `media.uploaded` | a ajouté un média |
| `media.cropped` | a recadré un média |
| `media.described` | a décrit un média |
| `media.deleted` | a supprimé un média |
| `media.cleaned` | a nettoyé les médias inutilisés |

**`MESSAGES`**

| Code | Phrase |
|---|---|
| `message.handled` | a traité un message |
| `message.unhandled` | a rouvert un message |
| `message.note` | a modifié la note d’un message |
| `message.deleted` | a supprimé un message |
| `messages.exported` | a exporté les messages |
| `messages.purged` | a purgé les anciens messages |

**`CASH`**

| Code | Phrase |
|---|---|
| `cash.transaction.created` | a saisi une opération |
| `cash.transaction.updated` | a modifié une opération |
| `cash.transaction.validated` | a validé une opération |
| `cash.transaction.rejected` | a refusé une opération |
| `cash.transaction.cancelled` | a annulé une opération |
| `cash.transaction.allocated` | a rattaché une opération à une subvention |
| `cash.account.created` | a créé un compte de caisse |
| `cash.account.updated` | a modifié un compte de caisse |
| `cash.account.activated` | a réactivé un compte de caisse |
| `cash.account.deactivated` | a désactivé un compte de caisse |
| `cash.account.deleted` | a supprimé un compte de caisse |
| `cash.category.created` | a créé une catégorie |
| `cash.category.updated` | a modifié une catégorie |
| `cash.category.deleted` | a supprimé une catégorie |
| `cash.count.recorded` | a enregistré un contrôle de caisse |
| `cash.month.closed` | a clôturé un mois de caisse |
| `cash.export` | a exporté la caisse |

**`MEMBERS`**

| Code | Phrase |
|---|---|
| `member.created` | a ajouté un membre |
| `member.updated` | a modifié une fiche de membre |
| `member.category.updated` | a changé la catégorie d’un membre |
| `member.language.updated` | a changé la langue d’un membre |
| `member.former` | a passé un membre en « Ancien » |
| `member.reactivated` | a réactivé un membre |
| `member.photo.updated` | a changé la photo d’un membre |
| `member.photo.removed` | a retiré la photo d’un membre |
| `member.exemption.set` | a exempté un membre |
| `member.exemption.updated` | a modifié le motif d’une exemption |
| `member.exemption.cancelled` | a annulé une exemption posée par erreur |
| `member.exemption.removed` | a retiré une exemption |
| `member.exported` | a exporté les données d’un membre |
| `member.registry.exported` | a exporté le registre des membres |
| `member.anonymized` | a anonymisé un membre |
| `member.deleted` | a supprimé un membre |
| `due.payment.recorded` | a enregistré un paiement de cotisation |
| `due.payment.cancelled` | a annulé un paiement de cotisation |
| `due.exception.set` | a fixé une cotisation particulière |
| `due.exception.cleared` | a rétabli le barème d’un membre |
| `due.scale.updated` | a modifié le barème |
| `due.scale.corrected` | a corrigé le barème |
| `due.export` | a exporté les cotisations |

**`CARDS`**

| Code | Phrase |
|---|---|
| `card.issued` | a émis une carte |
| `card.reissued` | a réémis une carte |
| `card.revoked` | a révoqué une carte |
| `card.sheet.printed` | a imprimé des cartes |

**`REPORTS`**

| Code | Phrase |
|---|---|
| `report.exported` | a exporté un rapport |
| `grant.created` | a créé une subvention |
| `grant.updated` | a modifié une subvention |
| `grant.closed` | a clôturé une subvention |
| `grant.reopened` | a rouvert une subvention |
| `grant.agreement.attached` | a joint une convention |
| `grant.deleted` | a supprimé une subvention |
| `transparency.saved` | a modifié la synthèse de transparence |
| `transparency.published` | a publié la synthèse de transparence |
| `transparency.unpublished` | a dépublié la synthèse de transparence |
| `audit-log.exported` | a exporté le journal d’activité |

**`USERS`**

| Code | Phrase |
|---|---|
| `INVITATION` | a invité |
| `INVITATION_RESENT` | a renvoyé une invitation |
| `ROLE_CHANGED` | a changé un rôle |
| `ACCOUNT_DISABLED` | a désactivé un compte |
| `ACCOUNT_REACTIVATED` | a réactivé un compte |
| `ACCOUNT_RENAMED` | a modifié son nom |
| `SESSIONS_REVOKED` | a fermé des sessions |

**`SETTINGS`**

| Code | Phrase |
|---|---|
| `SETTING_UPDATED` | a modifié un paramètre |

**`LOGIN`**

| Code | Phrase |
|---|---|
| `LOGIN` | s’est connecté |
| `PASSWORD_CHANGED` | a changé un mot de passe |
