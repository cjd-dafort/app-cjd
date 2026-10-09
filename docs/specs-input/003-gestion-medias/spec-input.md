### SPEC 003 — Gestion des médias (photos et logos)

**Branche** `003-gestion-medias` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Ajouter une photo depuis le téléphone (P1)**
*Test indépendant* : depuis l'écran d'une action, choisir une photo de 6 Mo prise au téléphone ; elle s'affiche recadrée et légère sur le site.

1. **Quand** je choisis une photo JPEG, PNG, WebP ou HEIC de moins de 15 Mo, **alors** elle est téléversée avec une barre de progression, puis affichée en aperçu.
2. **Quand** le fichier dépasse 15 Mo ou n'est pas une image, **alors** il est refusé avec un message clair.
3. **Quand** la connexion coupe pendant l'envoi, **alors** un bouton « Réessayer » apparaît et le contenu en cours de modification n'est pas perdu.

**US2 — Recadrer (P2)**
1. **Quand** je clique « Recadrer », **alors** je choisis la zone visible au format imposé par l'emplacement (3:2 pour l'accroche et les actions, 1:1 pour les portraits et les logos).

**US3 — Décrire l'image (P1)**
1. Chaque photo de contenu a une description FR et AR (texte alternatif). Une photo sans description FR empêche la publication du contenu.

#### Edge Cases
- Photo prise en portrait avec orientation EXIF : redressée automatiquement.
- Métadonnées EXIF (dont la position GPS) : supprimées à l'enregistrement.
- Média encore utilisé par un contenu : non supprimable.
- Logo SVG : accepté uniquement pour les partenaires et le logo du club, nettoyé (aucun script).

#### Requirements
- **FR-001** : Le système DOIT accepter JPEG, PNG, WebP, HEIC (photos) et SVG (logos), 15 Mo maximum.
- **FR-002** : Le système DOIT produire des variantes de largeur 480, 960 et 1600 px en WebP et JPEG, et servir la plus adaptée (`srcset`).
- **FR-003** : Le système DOIT supprimer les métadonnées EXIF et corriger l'orientation.
- **FR-004** : Le système DOIT conserver le recadrage choisi (coordonnées) sans altérer l'original.
- **FR-005** : Les médias DOIVENT être servis avec un cache navigateur d'un an (noms de fichiers versionnés).
- **FR-006** : Les justificatifs financiers (SPEC 013) DOIVENT être stockés dans un espace privé, jamais servi publiquement.

**Key Entities**
- **Média** : identifiant, nom d'origine, type MIME, largeur, hauteur, poids, recadrage (x, y, l, h), variantes, téléversé par, le.

#### Success Criteria
- **SC-001** : Une photo de téléphone de 5 Mo est servie sur mobile en moins de 150 Ko.
- **SC-002** : Aucune image publiée ne contient de coordonnées GPS (test automatisé).
