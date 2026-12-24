# Data Model: Pages secondaires du site en arabe (SPEC 008.1)

Aucune table, colonne ni réponse d'API ne change. Deux objets sont concernés : les dictionnaires du site et la liste de
relecture.

## Clés des dictionnaires

Fichiers `web/projects/site/src/i18n/fr.json` et `ar.json`, toujours avec les mêmes clés. Écrire `fr.json` d'abord : le
hook refuse un `ar.json` dont les clés divergent.

| Clé | Français | Arabe | Changement |
|---|---|---|---|
| `news.read` | inchangé | اقرأ الخبر | valeur AR |
| `news.whatsapp` | WhatsApp | واتساب | nouvelle |
| `news.facebook` | Facebook | فيسبوك | nouvelle |
| `transparency.expenses` | inchangé | المصاريف | valeur AR |
| `transparency.funders` | inchangé | موّلونا هذه السنة | valeur AR |
| `transparency.donate` | inchangé | تبرّع الآن | valeur AR |
| `transparency.empty` | inchangé | لا توجد مصاريف في هذه السنة المالية. | valeur AR, même terme que `expenses` |
| `transparency.labelSeparator` | « : » entre espaces | « : » collé au mot, suivi d'une espace | nouvelle |
| `transparency.partSeparator` | virgule et espace | « ، » et espace | nouvelle |
| `transparency.donations.*` | voir ci-dessous | voir ci-dessous | remplace `donations` et `donationsOne` |
| `verifyCard.codeVerified` | Code | الرمز المُتحقَّق منه: | nouvelle, à partir de 1024 px |
| `verifyCard.dateTime` | {{date}} à {{time}} | {{date}} على الساعة {{time}} | nouvelle, heure sur 24 h |

### Nombre de dons

| Clé | Nombre | Français (inchangé) | Arabe proposé au relecteur |
|---|---|---|---|
| `one` | 1 | Et 1 don de particulier. Merci. | وتبرع واحد من فرد. شكرًا. |
| `two` | 2 | Et {{count}} dons de particuliers. Merci. | وتبرعان من أفراد. شكرًا. |
| `few` | 3 à 10, 103 à 110… | idem | و{{count}} تبرعات من أفراد. شكرًا. |
| `many` | 11 à 99, 111 à 199… | idem | و{{count}} تبرعًا من أفراد. شكرًا. |
| `other` | 100 à 102, 200 à 202… | idem | و{{count}} تبرع من أفراد. شكرًا. |

Aucun don : la phrase est absente, comme aujourd'hui.

## Liste de relecture

Fichier `docs/relecture/008.1-textes-arabes.md`, format dans [contracts/arabic-review.md](contracts/arabic-review.md).

| Champ | Origine | Règle |
|---|---|---|
| Écran | script | Actualités, Actualité, Transparence, Vérification, ou Commun (en-tête, pied de page) |
| Clé, français, arabe | dictionnaires | recopiés tels quels ; colonnes croisées pour les clés « autre langue » (contrat) |
| Correction | relecteur | facultative, conservée à la régénération |
| Empreinte actuelle | script | change dès qu'un texte de la liste change |
| Relecteur, date, accord, empreinte relue | relecteur | `[À DÉSIGNER]` et vides au départ, conservés à la régénération |

**États** : à relire → corrections à reporter → accord consigné. Si l'empreinte actuelle diffère de l'empreinte relue, la
liste est de nouveau à relire.
