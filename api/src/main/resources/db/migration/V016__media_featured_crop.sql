-- SPEC 003.1 — Recadrer une photo. Numéro V016 (prochain libre) et non V003_1 : sur une base neuve, V003_1 passerait
-- avant V004_1 (noms anglais des colonnes) et échouerait.
-- Second cadrage (16:9, « mise en avant ») d'une photo d'action et ses versions publiques. Ajout seulement : l'API de la
-- version précédente ignore ces colonnes (compatibilité N-1, SPEC 012).
ALTER TABLE media ADD COLUMN featured_crop jsonb NULL;
ALTER TABLE media ADD COLUMN featured_variants jsonb NOT NULL DEFAULT '[]'::jsonb;

-- La bannière d'accueil passe du 3:2 au 16:9 : un cadrage 3:2 enregistré n'est plus valide. Retour au centrage
-- automatique ; les versions sont refaites en 16:9 au démarrage de l'API (MediaFormatUpgrade). L'original est intact.
UPDATE media SET crop = NULL WHERE slot = 'HERO';
