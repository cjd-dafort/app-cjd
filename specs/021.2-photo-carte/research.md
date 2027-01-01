# Recherche (021.2)

1. **Original** — Décision : garder le JPEG nettoyé par `PrivateDocuments` (redressé, sans métadonnées, dimensions
   conservées), les coordonnées du navigateur valent donc côté serveur. Écarté : recadrer le carré de 512 px (ne permet
   pas d'élargir).
2. **Photos existantes** — `photo_original_key` nul : l'original est la photo carrée ; cadrage automatique 4:5 centré.
   Pas de reprise de données.
3. **Rendu** — 512 × 640 px JPEG ; `CardRenderer` remplit déjà un cadre 4:5 (« cover »).
4. **Annuler** — Décision : côté serveur, table `member_photo_undo` (un niveau), purge planifiée des fichiers après la
   fenêtre. Écarté : différer la requête dans le navigateur (perdue si l'onglet se ferme).
5. **Concurrence** — `photo_revision` renvoyé à chaque changement ; l'annulation exige la révision courante et le même
   auteur.
6. **Téléphone** — feuille propre (`PhotoMembre`), géométrie `crop-geometry` de `ui`. Ordinateur : `ui-media-crop-page`
   étendu au 4:5.
7. **5 Mo** — contrôlé dans le service (le plafond global des envois reste 15 Mo).
