-- SPEC 011 : lecture du journal d'activité (table créée en V001, renommée en V004.1).
-- Filtre par auteur de l'écran « Journal d'activité » et purge par type (conservation, FR-003).
CREATE INDEX audit_log_user_created ON audit_log (user_id, created_at DESC);
CREATE INDEX audit_log_type_created ON audit_log (content_type, created_at);
