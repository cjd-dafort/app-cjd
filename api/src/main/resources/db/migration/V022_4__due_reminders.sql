-- SPEC 014.3 : relances WhatsApp des cotisations en retard. Seule la date de l'ouverture de WhatsApp est gardée, jamais
-- le texte ; l'auteur est au journal d'activité. Compatible N-1 : table ajoutée, et ON DELETE CASCADE laisse
-- l'API précédente supprimer un membre relancé.

CREATE TABLE due_reminder (
    id          uuid        PRIMARY KEY,
    member_id   uuid        NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    fiscal_year integer     NOT NULL CHECK (fiscal_year BETWEEN 2000 AND 2100),
    language    text        NOT NULL CHECK (language IN ('FR', 'AR')),
    reminded_at timestamptz NOT NULL
);
CREATE INDEX due_reminder_member ON due_reminder (member_id, reminded_at DESC);
