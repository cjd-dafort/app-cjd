# Recherche

- **Moment de l'enregistrement** : la fenêtre s'ouvre vide dans le geste (sinon le navigateur la bloque), la relance est
  enregistrée, puis l'adresse `wa.me` est posée. En cas de refus, la fenêtre se referme : rien d'ouvert sans trace.
- **Les deux langues en une lecture** : changer de langue n'appelle pas l'API et garde les modifications de chacune.
- **Adresse WhatsApp composée à l'écran** : le texte modifié n'est jamais envoyé à l'API (ni journaux, ni base).
- **Auteur** : dans le journal d'activité seulement ; la table n'a pas de lien vers `users`.
- **Numéros de paiement** : `SettingsApi.donationNumber`, déjà utilisé par la caisse.
