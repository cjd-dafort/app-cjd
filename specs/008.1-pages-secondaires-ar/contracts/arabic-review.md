# Contrat : liste de relecture (SPEC 008.1)

## Commandes (depuis `web/`)

| Commande | Effet | Code de sortie |
|---|---|---|
| `npm run review:ar` | crée ou met à jour la liste ; garde corrections et accord | 0 |
| `npm run review:ar -- --check` | n'écrit rien ; compare la liste aux dictionnaires | 1 si elle n'est plus à jour |

Une clé attendue absente ou vide dans un dictionnaire arrête le script avec le nom de la clé.

## Textes couverts

| Écran | Clés |
|---|---|
| Actualités, Actualité | `news.*` |
| Transparence | `transparency.*`, `hero.preview` |
| Vérification | `verifyCard.*` |
| Commun | `nav.*`, `footer.*`, `contact.whatsappMessage`, `image.descriptionMissing` |

### Clés « autre langue »

`verifyCard.status.*.other` et `nav.languageOther` contiennent volontairement le texte de l'autre langue : du français dans
`ar.json`, de l'arabe dans `fr.json`. Pour elles, le script croise les fichiers : la colonne « français » vient de `ar.json`
et la colonne « arabe » de `fr.json`. Chaque colonne ne contient ainsi que sa langue.

## Fichier produit

`docs/relecture/008.1-textes-arabes.md`, dans cet ordre :

1. consigne en français, sans terme technique, avec l'empreinte actuelle ;
2. points à trancher par le relecteur : noms des mois (« أغسطس » ou « أغشت »), formes du nombre de dons ;
3. un tableau par écran : clé, français, arabe, correction ;
4. accord : relecteur `[À DÉSIGNER]`, date, accord, empreinte relue.

## Reporter les corrections du relecteur

1. Le relecteur remplit la colonne « correction ».
2. Une personne du projet reporte chaque correction dans le dictionnaire, puis lance `npm run review:ar`. Le script vide la
   colonne « correction » d'une ligne quand le texte arabe lui est devenu identique.
3. Les tests sont relancés ; un libellé qui s'écarte de la planche est noté dans la spec.
4. Le relecteur vérifie la liste, puis remplit son nom, la date, l'accord et l'empreinte relue.

La consigne du fichier résume ces étapes en français simple.

`--check` porte sur les clés, le français, l'arabe et l'empreinte actuelle, jamais sur l'accord : une relecture manquante
ne bloque ni la CI ni la fusion. Elle se contrôle dans `docs/runbooks/mise-en-production.md`.
