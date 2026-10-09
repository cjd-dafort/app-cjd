## Contexte technique propre à la spec
- Endpoint agrégé `GET /api/admin/tableau-de-bord` (à faire, compteurs, activité, actions récentes, messages récents).
- Écran mobile : barre d'onglets Accueil / Actions / Actualités / Messages / Plus (maquettes `BoTabbar`).
- Écran PC : menu latéral (maquette `BoSidebar`).
- Le tableau de bord filtre chaque rubrique « À faire » par rôle côté API (l'API reste la seule autorité) ; les compteurs financiers viennent des modules `caisse` et `membres` via leur interface publique Modulith.