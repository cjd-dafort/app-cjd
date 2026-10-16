# Recherche — SPEC 002 Paramètres du site

Toutes les inconnues du contexte technique sont résolues ; il ne reste aucun `NEEDS CLARIFICATION`.

## R-01 — Table clé/valeur plutôt que ligne unique

- **Décision** : table `parametre` (une ligne par clé : `cle`, `valeur`, `groupe`, `type`, `obligatoire`, `repere`,
  `sensible`, `modifie_par`, `modifie_le`), lignes créées par la migration, valeurs `NULL`.
- **Raison** : conforme à la spec technique §8 (`PARAMETRE`) ; le compteur « à compléter », le journal par champ et le
  repère provisoire sont des opérations naturelles sur des lignes ; ajouter un paramètre = une migration de données.
- **Alternatives** : ligne unique à 17 colonnes (compteur et journal à coder colonne par colonne, migration de schéma
  à chaque ajout) ; JSONB (perd les contraintes et l'indexation, inutile à cette échelle).

## R-02 — Catalogue figé dans le code et dans la migration

- **Décision** : l'énumération `CleParametre` porte, pour chaque clé, type, groupe, obligatoire, repère et sensibilité ;
  `V002__parametres.sql` insère les mêmes 17 lignes avec `valeur = NULL`. Un test compare l'énumération à la table.
- **Raison** : l'API n'accepte que des clés connues (pas de clé arbitraire), et la base reste cohérente avec le code.
- **Alternative** : catalogue seulement en base (le code ne peut plus valider par type sans lecture préalable).

## R-03 — Enregistrement par lot, atomique, dernier enregistrement gagnant

- **Décision** : `PUT /api/admin/parametres` reçoit `{ "valeurs": { cle: valeur|null } }` pour les seules clés
  modifiées ; tout est validé avant écriture, une transaction unique ; en cas d'erreur, `422` avec `erreurs[]` par clé
  (format de 001) et rien n'est écrit (FR-009). Pas de `@Version` : la spec retient « le dernier gagne ».
- **Raison** : un seul bouton « Enregistrer » (plan-input) ; deux administrateurs au plus.
- **Alternative** : un `PATCH` par champ (écran lent au téléphone, pas d'atomicité).

## R-04 — Fraîcheur du site en 60 s

- **Décision** : `GET /api/public/parametres?lang=fr|ar` est servi depuis un cache Caffeine `parametres-public`
  (une entrée par langue) vidé par `ParametresService` **après validation de la transaction** ; réponse
  `Cache-Control: public, max-age=30`.
- **Raison** : le cache API est exact (éviction à l'enregistrement) ; le délai restant vient des caches HTTP aval. Avec
  30 s côté API et au plus 30 s côté SSR/Caddy, le total reste ≤ 60 s. Le réglage du cache du site relève de la SPEC 008.
- **Risque** : si la SPEC 008 impose 60 s de cache SSR, le pire cas monte à 90 s ; à traiter à ce moment-là
  (réduire le cache SSR ou purger).
- **Alternative** : pas de cache API (charge inutile à chaque rendu SSR) ; éviction avant commit (une lecture
  concurrente pourrait remettre l'ancienne valeur en cache).

## R-05 — Logo : téléversement direct, PNG / JPEG, réencodé

- **Décision** : `POST /api/admin/parametres/logo` (multipart, ≤ 2 Mo). Type réel vérifié par octets magiques (PNG,
  JPEG), image relue et **réencodée en PNG** avec `ImageIO` du JDK (métadonnées supprimées), côté le plus long réduit
  à 1024 px. Stockée sous `logo/<uuid>.png` via `StockageMedias` ; la clé est la valeur du paramètre `logo` ; l'ancien
  fichier est supprimé après validation de la transaction. L'URL publique est celle de `urlPublique(cle)`.
- **Raison** : clarification 2 (téléversement direct) ; spec technique §12 exige réencodage et vérification du type
  réel ; `ImageIO` suffit pour PNG/JPEG sans dépendance.
- **Alternatives** : SVG (assainisseur à ajouter, risque XSS ; reporté à la SPEC 003) ; WebP (lecteur absent du JDK) ;
  stockage en base `bytea` (contourne l'ADR-0003).
- **Conséquence** : la spec est ajustée (cas limite « Logo » : PNG ou JPEG).

## R-06 — Champs sensibles : les deux adresses e-mail

- **Décision** : `email_public` et `email_destinataire_messages` sont `sensible = true` ; le logo aussi (la clé de
  fichier n'a aucun intérêt dans le journal). Le journal écrit « Adresse e-mail publique modifiée » sans valeurs.
- **Raison** : le contrat de `ActiviteEffectuee` (001) interdit toute adresse e-mail dans le libellé ; c'est
  exactement le rôle du mécanisme « champ sensible » prévu par FR-006. La spec est ajustée (hypothèse mise à jour).
- **Alternative** : journaliser les adresses (viole le contrat de 001 et la minimisation des données personnelles).

## R-07 — Journal : un événement par champ réellement modifié

- **Décision** : pour chaque clé dont la valeur normalisée diffère de l'ancienne, publier
  `ActiviteEffectuee(acteur, "PARAMETRE_MODIFIE", "parametre", cle, libelle, maintenant)` avec
  `libelle = "<Libellé du champ> : <ancienne> → <nouvelle>"` (valeurs vides notées « (vide) ») ou, pour un champ
  sensible, `"<Libellé du champ> modifié"`. Aucune entrée si rien ne change (US5-3).
- **Raison** : l'écouteur existant écrit dans la même transaction ; aucun nouveau mécanisme.

## R-08 — Normalisation et validation par type

| Type | Règle | Message d'erreur |
|---|---|---|
| `TELEPHONE` | retirer tout sauf les chiffres ; retirer un préfixe `222` si 11 chiffres ; exiger 8 chiffres ; premier chiffre 2, 3 ou 4 ; stocker les 8 chiffres | « Le numéro doit contenir 8 chiffres » ; « Le numéro doit commencer par 2, 3 ou 4 » |
| `EMAIL` | `jakarta.validation` `@Email`, 254 caractères max, minuscules | « Adresse e-mail invalide » |
| `URL` | préfixer `https://` si aucun schéma ; refuser tout schéma autre que `http`/`https` ; 300 caractères max ; avertissement (non bloquant) si le domaine n'est pas celui attendu pour le champ | « Adresse web invalide » ; avertissement « Ce lien ne semble pas être une page Facebook » |
| `TEXTE` | `strip()` ; vide ou espaces seuls = vide ; 200 caractères max (siège 300) | « Texte trop long (200 caractères maximum) » |
| `DATE` | ISO `AAAA-MM-JJ`, pas dans le futur | « Date invalide » |
| `IMAGE` | uniquement via la route du logo ; refusée dans le `PUT` | — |

Un champ obligatoire peut être vidé (la spec le prévoit : repère + compteur) ; seule la validation de format
s'applique quand une valeur est fournie.

## R-09 — Repère et compteur « à compléter »

- **Décision** : un paramètre est « à compléter » s'il est obligatoire et que sa valeur est `NULL`, vide, ou de la
  forme `[…]` (commence par `[` et finit par `]`). Le compteur est calculé à la lecture, jamais stocké.
- **Repères** : colonne `repere`, en français, valeur du catalogue (`[NUMÉRO BANKILY]`, `[NUMÉRO MASRVI]`, …). Pas de
  repère arabe : la spec n'en fournit pas et la constitution interdit d'en inventer ; le repère FR s'affiche dans les deux langues.
- **Alternative** : calcul côté front (divergerait entre écran, en-tête et tableau de bord).

## R-10 — Lecture publique

- **Décision** : `GET /api/public/parametres?lang=` renvoie, pour chaque paramètre **public**, `{ valeur, affichage }`
  (valeur brute normalisée et forme groupée pour les téléphones) ou `{ repere }` s'il est vide et obligatoire ;
  un paramètre facultatif vide est **omis** (masquage, FR-003). Les paramètres bilingues sont résolus dans la langue
  demandée (`nom`, `siege`). `email_destinataire_messages` n'y figure jamais (FR-013). Le logo est une URL publique.
- **Lien WhatsApp** : calculé côté site (`https://wa.me/222<8 chiffres>`) par une fonction pure testée ; l'API publie
  seulement le téléphone.

## R-11 — Accès par les autres modules

- **Décision** : `parametres.api.ParametresApi` expose `Optional<String> destinataireMessages()`,
  `int champsACompleter()` et `ParametresPublics publics(Langue)`. `messages` (009) et `tableaudebord` (011) n'accèdent
  jamais aux tables. `ModulesTests` doit rester vert.

## R-12 — Dépendances

- Ajout : `spring-boot-starter-cache` + Caffeine (prévus par la spec technique §7.3). Rien côté front. `ImageIO` est
  dans le JDK. Voir « Dépendances à valider » dans `plan.md`.

## R-13 — Écran d'administration

- **Décision** : une page `/admin/parametres` avec 4 sections repliables (Dons par mobile, Contact, Association,
  Réseaux et notifications) ; la section « Utilisateurs » de la SPEC 001 reste sur sa route `/parametres/utilisateurs` (SPEC 001), à côté de la nouvelle route `/parametres`.
  Un seul bouton « Enregistrer » collant en bas ; envoi des seules valeurs modifiées ; badge « N champs à compléter »
  en en-tête ; erreurs sous les champs avec focus sur la première ; avertissements de domaine affichés après
  enregistrement. Page réservée à l'administrateur (garde de route existante).
