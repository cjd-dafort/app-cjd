# Recherche — SPEC 009 (formulaire de contact et messagerie)

## R-01 — Contrat public : JSON + repli formulaire classique
**Décision** : `POST /api/public/messages` accepte `application/json` (cas normal : le site répond 201) **et**
`application/x-www-form-urlencoded` (repli sans JavaScript). Pour un envoi classique (`Accept: text/html`), l'API répond
`303` vers `{cjd.site-url}/{lang}?contact=sent#contact-form` (succès, y compris refus anti-spam) ou
`?contact=error#contact-form` (champ invalide ou échec) ; le site affiche alors « Merci » ou le message d'échec avec le
lien WhatsApp. **Raison** : FR-016 exige que le formulaire fonctionne sans JavaScript ; le rendu serveur du site n'a pas de
route de soumission. **Écart accepté** : sans JavaScript, une erreur de saisie ne détaille pas le champ (message
générique + texte perdu) ; les attributs HTML (`required`, `minlength`, `maxlength`, `type`) limitent ces cas. Le `lang`
du formulaire est un champ caché ; la redirection ne reprend que `fr` ou `ar` (jamais une URL fournie par le client).
**Alternatives** : route Express qui relaie (code serveur en plus, état d'erreur à rejouer) ; formulaire réservé à
JavaScript (viole FR-016).

## R-02 — Modèle et vocabulaire (glossaire)
**Décision** : entité `Message` (déjà au glossaire) ; statuts `NEW`, `READ`, `HANDLED` (`READ` ajouté au glossaire) ;
type de contact `EMAIL` / `PHONE` ; profils `PARENT_OR_STUDENT`, `FUTURE_VOLUNTEER`, `DONOR`, `NGO_OR_FUNDER`, `COMPANY`,
`PUBLIC_INSTITUTION` ; langue `FR` / `AR` (`Language` existant) ; copie e-mail : `copy_status` `PENDING`, `SENT`,
`FAILED`, `SKIPPED` (adresse de réception absente). Chemins REST : `/api/admin/messages`, `/api/admin/counters`
(`plan-input.md` écrivait `compteurs`, `statut`, `export.csv` : traduits par ADR-0008).

## R-03 — Normalisation et validation du contact
**Décision** : texte nettoyé par `InputNormalizer` (NFC, espaces réduits, caractères de contrôle et bidi refusés).
Un contact qui contient `@` doit être une adresse valide (une seule `@`, partie locale et domaine non vides, domaine avec
un point, ≤ 254 caractères), enregistrée en minuscules ; sinon un téléphone : espaces, points, tirets et parenthèses
retirés, préfixe `00` → `+`, 8 chiffres seuls → `+222` (numéro mauritanien), `+` suivi de 8 à 15 chiffres ; enregistré
sous la forme `+222XXXXXXXX`. Tout autre contact est refusé (erreur sous le champ). **Alternatives** : libphonenumber
(≈ 600 Ko, inutile pour ce besoin).

## R-04 — Limitation de débit : fenêtre glissante en mémoire
**Décision** : `SlidingWindowLimiter` : par IP, une file d'horodatages ≤ 3 sur 1 heure, table bornée (10 000 IP,
éviction de la moins récemment utilisée, comme `AttemptLimiter`). Tout envoi qui arrive compte (clarification) ; un envoi
refusé n'ajoute pas d'horodatage. L'IP vient de `request.getRemoteAddr()` (la valve Tomcat `native` ne croit
`X-Forwarded-For` que d'un proxy interne ; déjà configurée). Refus : même réponse que le succès (201 ou 303 « sent »),
journal `WARN` « message refusé (limite) » avec l'IP tronquée au /24 (IPv4) ou /48 (IPv6) et **sans contenu**.
Instance unique : compteurs perdus au redémarrage (accepté). **Alternatives** : Bucket4j (refill glouton, pas une fenêtre
glissante exacte) ; table en base (écriture par requête publique).

## R-04 bis — Doublons
**Décision** : avant l'enregistrement, `MessageService.receive` cherche un message de même `contact` et de même `text`
(après normalisation) reçu depuis moins de 10 minutes (`cjd.messages.duplicate-window`). S'il existe : réponse de succès,
rien d'enregistré ni d'envoyé, journal `INFO` sans contenu. L'envoi compte dans la limite par IP (R-04).

## R-05 — Minimisation et journalisation
**Décision** : l'IP n'est jamais stockée avec le message ; les journaux applicatifs ne contiennent ni nom, ni contact,
ni texte (seulement l'identifiant et le résultat). Journal d'activité (`ActivityPerformed`) : création n'en émet pas
(action publique, pas d'acteur) ; changement de statut, note modifiée, suppression, export : acteur, identifiant du
message, libellé sans contenu. La purge enregistre un événement système (acteur nul) avec le nombre de lignes. Le champ
piège s'appelle `website` (nom attractif pour les robots), accepté et ignoré.

## R-06 — Copie e-mail : après validation + table de relances
**Décision** : `MessageService.receive` enregistre le message (`copy_status = PENDING`, `copy_attempts = 0`) et publie
`MessageReceived` ; un `@TransactionalEventListener(AFTER_COMMIT)` envoie la copie sur un exécuteur dédié (même schéma
qu'`AuthEmailSender`). Un échec incrémente `copy_attempts`, fixe `copy_next_attempt_at` (+1 min, +5 min, +15 min) ;
`MessageJobs` (`@Scheduled` toutes les 60 s, `fixedDelay`) reprend les `PENDING` échus ; après 1 envoi + 3 relances sans
succès : `FAILED`. Un redémarrage reprend les `PENDING`. Sans adresse de réception : `SKIPPED` ; le message reste signalé dans le
backoffice (FR-017) et n'est pas renvoyé rétroactivement en V1. E-mail texte + HTML construit en Java (échappement `HtmlUtils`), sans Thymeleaf (déjà écarté : pas de
dépendance pour deux modèles) ; contenu : profil, nom, contact, langue, date, texte, lien `{cjd.admin-url}/messages/{id}`
et, si téléphone, lien `https://wa.me/{numéro sans +}?text={salutation encodée}`. En-tête `Reply-To` : l'adresse du
visiteur si le contact est un e-mail (jamais `From`). Objet : « Nouveau message de {nom} ({profil}) » (nom limité à 80
caractères, retours à la ligne exclus : l'injection d'en-tête est impossible, `InputNormalizer` retire les sauts de ligne).

## R-07 — Purge automatique
**Décision** : `@Scheduled(cron = "0 30 3 * * *", zone = "Africa/Nouakchott")` : supprime les messages `HANDLED` dont
`handled_at < now - 12 mois` (durée en mois : `cjd.messages.retention-months`, 12 par défaut). Annuler le
traitement remet `handled_at` à null : le compteur de rétention repart de zéro. Instance unique, donc pas de ShedLock
(non présent dans le `pom.xml` ; à ajouter avec le passage à plusieurs instances, spec technique §10).

## R-08 — Export CSV
**Décision** : `GET /api/admin/messages/export.csv?status=` (ADMIN) écrit en flux : BOM UTF-8, séparateur `;` (Excel en
locale française), fin de ligne CRLF, colonnes : reçu le (ISO local), nom, profil, contact, type, langue, statut, traité
le, copie e-mail, texte du message (le besoin est de l'archiver) ; la note interne est exclue. Neutralisation : toute cellule qui commence par `=`, `+`, `-`, `@`, tabulation ou retour chariot est
précédée d'une apostrophe `'` ; citation RFC 4180. Le nom de fichier `messages-AAAA-MM-JJ.csv`. Export journalisé (acteur,
filtre, nombre de lignes).

## R-09 — Liste, recherche, compteur
**Décision** : `GET /api/admin/messages?status=&q=&page=&size=` : tri `received_at DESC`, `size` 20 (≤ 50) ; `q` cherche
dans nom et texte, insensible à la casse et aux accents, sans extension PostgreSQL (`unaccent` écartée) : la colonne
`search_text` stocke « nom + texte » en minuscules et sans accents (calculée à l'écriture avec `Normalizer` NFD, marques
retirées) ; le terme saisi subit le même traitement. Volume < 1 000 lignes/an : un `LIKE %terme%` suffit, sans index.
Effectifs des filtres : `GET /api/admin/messages` renvoie `counts {all, unread, handled}`. Le « non lu » = `NEW` ;
« Non lus » filtre `NEW`, « Traités » filtre `HANDLED`. Compteur de l'onglet = `count(NEW)` via `GET /api/admin/counters`
(le site du backoffice le relit à chaque navigation et toutes les 60 s ; pas de push en V1).

## R-10 — Écarts avec les planches
Mobile : la maquette montre le pied d'écran « Marquer comme traité » fixe et « Appeler » ; desktop : volet de détail avec
« Répondre sur WhatsApp / par e-mail » (un seul bouton choisi selon le contact, avec libellé adapté) ; recherche présente
dans les deux. Écarts : (1) la note interne a un bouton « Enregistrer » explicite (la maquette n'en montre pas, la spec
demande qu'elle soit « enregistrée ») ; (2) les effectifs « Tous (5) » viennent de l'API ; (3) le bandeau « Chaque message
est aussi envoyé à clubjd2025@gmail.com » affiche l'adresse des paramètres, ou l'avertissement FR-017 si absente ;
(4) la planche mobile du détail ne montre pas « Répondre par e-mail » : il remplace WhatsApp/Appeler quand le contact est
une adresse ; (5) pas de date relative figée (« Hier ») : format `Intl` selon la langue du backoffice (français).

## R-11 — Réponse en deux gestes et formule d'accueil
**Décision** : liens construits côté backoffice : WhatsApp `https://wa.me/{+222…sans +}?text=` + salutation encodée ;
e-mail `mailto:{adresse}?subject=…&body=…`. Formules (français ou arabe selon la langue du message, libellés du
backoffice, nom de l'association lu dans les paramètres publics) : « Bonjour {nom}, merci pour votre message envoyé au
{association}. » / équivalent arabe. La traduction arabe de la formule est validée par le bureau (marquée à relire dans le
compte rendu). Aucun texte envoyé sans action de l'éditeur (le lien ouvre l'application ; l'éditeur envoie).

## R-12 — Front du site : formulaire hydraté à l'interaction
**Décision** : `<cjd-contact-form>` dans `#contact-form`, rendu serveur complet (HTML `<form method="post"
action="{api}/api/public/messages">` avec champs nommés), puis hydratation à l'interaction : `@defer (hydrate on
interaction)` ; avec JavaScript, la soumission est interceptée (`fetch` JSON, `Accept: application/json`) ; états :
`idle`, `sending` (« Envoi… », bouton désactivé, `aria-busy`), `sent` (« Merci », focus sur le titre de l'écran),
`failed` (message + lien WhatsApp, texte conservé). Erreurs de champ affichées au `blur` et à l'envoi ; le focus va sur
le premier champ en erreur ; un résumé d'erreurs `role="alert"` précède le formulaire. Compteur de caractères avec le
composant `counted-field` de `ui` (limite 2 000). Le résultat « sent » issu du repli (`?contact=sent`) est lu par le
composant à l'initialisation et affiche l'écran « Merci ». Le champ `website` est hors flux (`position: absolute;
inset-inline-start: -10000px`, `aria-hidden`, `tabindex=-1`, `autocomplete=off`).
**Dépendance** : aucune.

## R-13 — Front du backoffice
**Décision** : routes `messages` (liste ; en desktop, volet de droite vide ou premier message) et `messages/:id` ; en
mobile, deux écrans (liste, détail) ; un seul composant de page, la bascule se fait par `matchMedia(1024 px)` comme les
écrans existants. Les actions (statut, note, suppression) passent par `PATCH /api/admin/messages/{id}` (`status`, `note`,
version) et `DELETE`. Suppression : boîte de confirmation (composant de dialogue existant du backoffice, sinon `<dialog>`
natif). Badge : le service de navigation lit `GET /api/admin/counters` et renseigne `badge` de l'élément `messages`.

## R-14 — Concurrence
**Décision** : `PATCH` par champ (statut, note) sans verrou de version : la dernière écriture gagne (clarification) ;
`note_updated_by` / `note_updated_at` indiquent la dernière écriture ; le statut est idempotent (`handled_by` n'est
écrasé que si le statut passe réellement à `HANDLED`).
