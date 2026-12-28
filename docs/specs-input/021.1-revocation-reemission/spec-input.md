### SPEC 021.1 — Vue « Carte d'un membre »

**Spec parente** SPEC 021 (US1, US2, US4) · **Branche** `021.1-revocation-reemission` · **Priorité** P1 · **Dépend de** 021.3, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Carte | fiche de `BO-PC-Cartes` |

#### Contenu de la vue

**Ordinateur**

- « Recto » et « Verso » ; état ; carte en grand (`Carte-Membre`) ; sans carte générée, « QR à venir ». Le verso porte le texte complet : « Cette carte atteste que son titulaire est membre du Club des Jeunes de Dafort pour l’exercice 2026-2027. Elle est strictement personnelle. », « Vérifier cette carte », « Scannez le QR code au recto, ou ouvrez [DOMAINE]/verifier et saisissez : » et le code, récépissé et téléphone du club, avec les mêmes informations en arabe.
- « Cliquez sur la photo pour la recadrer. » et « Retirer », ou « Sans photo, la carte affiche les initiales. »
- Selon l'état :

| État | Informations | Boutons |
|---|---|---|
| « Active » | « Code », « Émise le », « Vérifications », « Cotisation » | « PDF », « Image », « Envoyer sur WhatsApp », « Voir la page de vérification » ; en bas « Réémettre », « Révoquer » |
| « À générer » | « Cotisation », « Valable jusqu'au » | « Générer la carte » |
| « Bloquée » | « En retard · doit sept. et oct. » ou « Partiel · reste 200 MRU sur oct. », puis « Carte bloquée : la cotisation n'est pas à jour. Encaissez-la pour pouvoir générer la carte. » | « Encaisser la cotisation » |
| « Révoquée » | « Code », « Motif », « Révoquée par » | « Réémettre la carte » |

**Téléphone** : « Carte de {nom} » ; carte à toucher (« Touchez la carte pour voir le verso, la photo pour la modifier ») ; « Carte active » et « Émise le 2 octobre 2026 · valable jusqu'au 31 août 2027 (exercice 2026-2027). » ; « N° de membre », « Code », « Cotisation », « Vérifications » ; « Envoyer sur WhatsApp », « PDF », « Image », « Voir la page de vérification » ; « Gérer la carte » avec « Réémettre (carte perdue) » et « Révoquer la carte ».

#### Messages

« Carte générée pour {nom} » (annulable 8 secondes), « Carte révoquée, action inscrite au journal », « Nouvelle carte émise pour {nom} », « Carte prête dans WhatsApp : à vous de l'envoyer », « Carte PDF prête », « Image PNG prête ».

#### User Scenarios & Testing

*Test indépendant* : générer une carte, la révoquer ; le scan affiche « Carte révoquée ».

1. **Quand** je clique « Révoquer » sur ordinateur, **alors** « Révoquer la carte de {nom} ? » prévient : « Le prochain scan affichera « Carte révoquée ». L'action est réservée aux administrateurs et inscrite au journal. » ; je choisis un motif (« Carte perdue ou volée », « Membre exclu ou démissionnaire », « Erreur sur la carte ») et une « Précision (facultatif) », puis « Retour » ou « Révoquer la carte ».
2. **Quand** je clique « Réémettre », **alors** « Une nouvelle carte est créée avec un nouveau code. L'ancienne affichera « Carte remplacée » au prochain scan. Le numéro de membre ne change pas. » s'affiche avant confirmation.
3. **Quand** je révoque au téléphone, **alors** « Révoquer la carte ? » demande un motif et l'état devient « Carte révoquée ».

#### Différences

- Motifs au téléphone : « Carte perdue », « Départ du club », « Erreur de saisie ». Retenu : ceux de l'ordinateur, avec la précision.
- Sur la maquette du téléphone, « PDF » ouvre par erreur la fenêtre de réémission et « Réémettre (carte perdue) » n'ouvre rien : à corriger.
- Les états « À générer » et « Bloquée » ne sont pas dessinés au téléphone : à ajouter.

#### Non dessiné

- Carte active d'un membre en retard (point ouvert n° 23).

#### Requirements

- **FR-001** : Révoquer DOIT être réservé aux administrateurs.
- **FR-002** : Une révocation et une réémission NE DOIVENT PAS être annulables.
- **FR-003** : L'image envoyée DOIT contenir le recto et le verso.
