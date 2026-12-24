### SPEC 027 — Correction de défauts d'usage et d'accessibilité

**Branche** `027-correction-defauts` · **Priorité** P1 · **Dépend de** 004, 006.2, 007, 008, 009, 010, 014, 026

Demande de l'utilisateur du 2026-12-24 : corriger les défauts relevés pendant la SPEC 008.1. Chacun a été vérifié par lecture
du code de `main` (4696700) ; aucun nouvel écran, aucune planche modifiée.

### Constats

1. **Site sans JavaScript** : le navigateur affiche en haut de chaque page le texte d'une règle de style prévue pour montrer
   le menu, et le menu reste caché au téléphone. SPEC 008 FR-014 (« la page reste lisible sans JavaScript ») n'est pas tenue.
2. **Touche Entrée par réflexe** : à l'ouverture de sept boîtes de confirmation du backoffice, le bouton actif est celui qui
   fait perdre des données ou retire un contenu du site : « Quitter sans enregistrer ? » (action), supprimer un membre du
   bureau, un membre, un message, un brouillon d'actualité, anonymiser un membre, dépublier une actualité. Seules la
   suppression d'une action et celle d'un partenaire ouvrent sur « Annuler ».
3. **Ordre de tabulation** : dans la feuille de suppression d'une action ou d'un partenaire, la touche Tab parcourt les boutons
   à l'envers de leur ordre à l'écran.
4. **Historique d'une action** : après « Voir les versions précédentes », quand il n'y a plus rien à charger, le bouton
   disparaît et la position au clavier est perdue.
5. **Historique d'une action** : un lecteur d'écran annonce « Restaurer la version du Aujourd'hui à 09:40 » ; le résumé
   d'une version restaurée peut aussi afficher « Version du Hier à 18:02 restaurée ».
6. **Menu latéral réduit** : le contrôle automatique d'accessibilité signale que le nom du lien « mon compte » ne contient pas
   son texte visible (WCAG 2.5.3).
7. **Deux parcours automatiques en échec sur ordinateur**, sur base neuve : « À faire » du tableau de bord (la page est
   quittée avant que la lecture du message soit enregistrée) et menu latéral réduit (le test trouve deux fois « Finances »
   quand le groupe n'a aucun élément à traiter).

### Hors périmètre

Écarts de mise en page avec les planches (SPEC 008.1, R-14) ; barre d'actions de la fiche partenaire au téléphone (marge de
défilement déjà en place dans `styles.css`) ; textes arabes.
