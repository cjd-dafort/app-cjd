# Research — SPEC 001.1

Aucun `NEEDS CLARIFICATION` restant.

## R1. Écart entre l'existant et la spec
- **Decision** : réutiliser `POST /api/auth/link` (reason `PASSWORD_RESET`), `POST /api/auth/link/{token}` (`destination=PASSWORD`), `PUT /api/auth/me/password`. Déjà en place : lien à usage unique 15 min, réponse neutre, limites, sessions révoquées à l'ouverture du lien ET à l'enregistrement, journal `PASSWORD_CHANGED`.
- **Gaps à combler** : écran dédié « demande » + « lien envoyé » (aujourd'hui un bouton sur la connexion), champ de confirmation et indicateur de solidité sur l'écran mot de passe (FR-002, FR-007), état « Ce lien n'est plus valable » avec « Recevoir un nouveau lien » (FR-004), mise en page de la maquette (la page actuelle est `[À CONFIRMER]`), tests d'acceptation 001.1 (dont compte désactivé/invité = aucun lien, adresse normalisée).
- **Alternatives** : nouvel endpoint de réinitialisation avec jeton dans le corps : rejeté (duplication, spec parente).

## R2. Indicateur de solidité
- **Decision** : composant `ui/password-strength`, calcul local (longueur + diversité), 4 niveaux, `role="status"`/texte, jamais bloquant.
- **Alternatives** : zxcvbn (> 20 ko, demande de confirmation) ; contrôle serveur : rejeté (hors périmètre, Assumptions).

## R3. Confirmation des deux champs (FR-007)
- **Decision** : vérification côté client uniquement ; l'API reçoit un seul mot de passe. Message sous le second champ, `aria-describedby`.

## R4. Lien expiré (FR-004)
- **Decision** : le `410` de `POST /api/auth/link/{token}` (voir contrat parent) affiche l'état « Ce lien n'est plus valable » sur `/login/link/:token` avec bouton vers `/forgot-password`.

## R5. Anti-énumération (FR-001, SC-002)
- **Decision** : l'écran « lien envoyé » est atteint sur toute réponse 202 ; le dépassement de limite reste un 202 neutre côté `reason=PASSWORD_RESET` pour l'adresse (à vérifier par test) ; la limite par IP renvoie 429 comme en SPEC 001, exception acceptée par l'utilisateur (spec FR-005).

## R6. E-mail
- **Decision** : gabarit `PASSWORD_RESET` existant dans `AuthEmailSender` ; texte vérifié contre la maquette, sinon `[À CONFIRMER]`.

## R7. Textes de la maquette (T002)
Sources : `docs/design/sources/BO-Mobile-MotDePasse.dc.html` et `BO-PC-MotDePasse.dc.html` (copie de l'artifact).
- **Étape 1** : titre « Mot de passe oublié » ; texte « Saisissez votre e-mail. Vous recevrez un lien qui vous connecte et vous amène au choix d’un nouveau mot de passe. » ; champ « E-mail » ; bouton « Recevoir le lien » ; lien « Retour à la connexion ».
- **Étape 2** : titre « Vérifiez votre boîte e-mail » ; « Si un compte existe pour cette adresse, un lien valable 15 minutes vient d’être envoyé. Pensez aux courriers indésirables. » ; indication « Au plus 3 demandes par 15 minutes. » ; le bouton « J’ai ouvert le lien » est un artifice de démonstration (le vrai lien arrive par e-mail), non repris.
- **Étape 3** : titre « Nouveau mot de passe » ; « Vous êtes connecté. Choisissez un mot de passe d’au moins 10 caractères. » ; champs « Nouveau mot de passe » et « Confirmer » ; indicateur « 12 caractères · solide » ; note « Vos autres sessions seront fermées. » ; bouton « Enregistrer et continuer ».
- **Solidité** : la maquette ne montre qu'un exemple (« solide ») ; les 4 niveaux (faible, moyen, bon, solide) sont l'hypothèse du plan (R2). `[À CONFIRMER]` : libellés des trois autres niveaux.
- **Arabe** : le backoffice n'a pas de dictionnaire (écrans en français uniquement, comme toutes les pages de `admin`) et la maquette n'a pas de version arabe de ces planches : `[À CONFIRMER]` ; les clés Transloco de T004 sont sans objet.
- **État « lien plus valable »** : absent de la maquette ; texte « Ce lien n'est plus valable » + « Recevoir un nouveau lien » repris de la spec, mise en page bâtie sur les jetons de la connexion `[À CONFIRMER]`.
- **E-mail `PASSWORD_RESET`** : absent de la maquette ; gabarit existant conservé (objet « Réinitialisation de votre mot de passe C.J.D. ») `[À CONFIRMER]`.
