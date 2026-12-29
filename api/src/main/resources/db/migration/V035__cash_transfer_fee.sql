-- SPEC 035 (013.5) : les frais d'un transfert sont une dépense liée à lui. Colonne facultative (compatible N-1).
ALTER TABLE cash_transaction ADD COLUMN fee_of_id uuid NULL UNIQUE REFERENCES cash_transaction (id);
