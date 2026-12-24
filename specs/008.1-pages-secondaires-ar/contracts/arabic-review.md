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

## Fichier produit

`docs/relecture/008.1-textes-arabes.md`, dans cet ordre :

1. consigne en français, sans terme technique, avec l'empreinte actuelle ;
2. points à trancher par le relecteur : noms des mois (« أغسطس » ou « أغشت »), formes du nombre de dons ;
3. un tableau par écran : clé, français, arabe, correction ;
4. accord : relecteur `[À DÉSIGNER]`, date, accord, empreinte relue.

`--check` porte sur les clés, le français, l'arabe et l'empreinte actuelle, jamais sur l'accord : une relecture manquante
ne bloque ni la CI ni la fusion. Elle se contrôle dans `docs/runbooks/mise-en-production.md`.
