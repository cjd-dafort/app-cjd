-- SPEC 022, revue de sécurité : le motif d'une mensualité particulière est une donnée personnelle. Il restait lisible
-- après l'anonymisation, et la V022 a pu le recopier dans la fiche. Sans effet sur l'API N-1.
UPDATE due d
SET custom_reason = 'Motif effacé'
FROM member m
WHERE m.id = d.member_id AND m.anonymized_at IS NOT NULL AND d.custom_reason IS NOT NULL;

UPDATE member
SET exempt_reason = 'Motif effacé'
WHERE anonymized_at IS NOT NULL AND exempt_reason IS NOT NULL;

-- L'API N-1 supprime une cotisation sans connaître ses mois figés : ils partent avec elle.
ALTER TABLE due_month DROP CONSTRAINT due_month_due_id_fkey;
ALTER TABLE due_month
    ADD CONSTRAINT due_month_due_id_fkey FOREIGN KEY (due_id) REFERENCES due (id) ON DELETE CASCADE;
