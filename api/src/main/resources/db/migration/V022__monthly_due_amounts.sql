-- SPEC 022 : cotisation mensuelle par catégorie, mois figés, paiements imputés aux mois, reçus numérotés, langue et
-- exemption du membre. Compatible avec l'API N-1 : rien n'est supprimé ni renommé (due_scale.amount et
-- due.custom_amount restent en place).

CREATE TABLE due_scale_amount (
    fiscal_year integer NOT NULL REFERENCES due_scale (fiscal_year),
    category    text    NOT NULL CHECK (category IN ('STUDENT', 'ACTIVE_MEMBER', 'BOARD', 'SUPPORTER')),
    amount      bigint  NOT NULL CHECK (amount > 0),
    PRIMARY KEY (fiscal_year, category)
);

-- Mois figé : montant protégé d'un changement de barème, de catégorie, de mensualité ou d'exemption.
CREATE TABLE due_month (
    due_id   uuid     NOT NULL REFERENCES due (id),
    month    smallint NOT NULL CHECK (month BETWEEN 0 AND 11),
    amount   bigint   NOT NULL CHECK (amount >= 0),
    origin   text     NOT NULL CHECK (origin IN ('SCALE', 'CUSTOM', 'EXEMPT')),
    category text     NULL CHECK (category IN ('STUDENT', 'ACTIVE_MEMBER', 'BOARD', 'SUPPORTER')),
    PRIMARY KEY (due_id, month),
    CONSTRAINT due_month_zero_exempt CHECK (amount > 0 OR origin = 'EXEMPT')
);

CREATE TABLE due_payment_month (
    payment_id uuid     NOT NULL REFERENCES due_payment (id),
    month      smallint NOT NULL CHECK (month BETWEEN 0 AND 11),
    amount     bigint   NOT NULL CHECK (amount > 0),
    PRIMARY KEY (payment_id, month)
);

CREATE TABLE due_receipt (
    id          uuid        PRIMARY KEY,
    payment_id  uuid        NOT NULL UNIQUE REFERENCES due_payment (id),
    fiscal_year integer     NOT NULL CHECK (fiscal_year BETWEEN 2000 AND 2100),
    number      integer     NOT NULL CHECK (number >= 1),
    issued_at   timestamptz NOT NULL,
    CONSTRAINT due_receipt_number UNIQUE (fiscal_year, number)
);

-- Compteur de reçus de recette, par exercice de la date du paiement (module cashbook).
CREATE TABLE income_receipt_counter (
    fiscal_year integer PRIMARY KEY CHECK (fiscal_year BETWEEN 2000 AND 2100),
    last_number integer NOT NULL CHECK (last_number >= 1)
);

ALTER TABLE member ADD COLUMN preferred_language text NOT NULL DEFAULT 'FR' CHECK (preferred_language IN ('FR', 'AR'));
ALTER TABLE member ADD COLUMN exempt_since date NULL;
ALTER TABLE member ADD COLUMN exempt_reason text NULL CHECK (char_length(exempt_reason) <= 500);
ALTER TABLE member ADD CONSTRAINT member_exemption_together CHECK ((exempt_since IS NULL) = (exempt_reason IS NULL));
ALTER TABLE due_payment ADD COLUMN note text NULL CHECK (char_length(note) <= 500);

-- Reprise (R-10) -----------------------------------------------------------------------------------------------

-- 1. Le montant unique de chaque barème devient le montant des quatre catégories.
INSERT INTO due_scale_amount (fiscal_year, category, amount)
SELECT s.fiscal_year, c.category, s.amount
FROM due_scale s
CROSS JOIN (VALUES ('STUDENT'), ('ACTIVE_MEMBER'), ('BOARD'), ('SUPPORTER')) AS c (category);

-- 2. Mensualité particulière à 0 : douze mois exemptés ; pour l'exercice en cours, exemption du membre.
INSERT INTO due_month (due_id, month, amount, origin, category)
SELECT d.id, m.month, 0, 'EXEMPT', mb.category
FROM due d
JOIN member mb ON mb.id = d.member_id
CROSS JOIN generate_series(0, 11) AS m (month)
WHERE d.custom_amount = 0;

UPDATE member mb
SET exempt_since = make_date(d.fiscal_year, 9, 1),
    exempt_reason = d.custom_reason
FROM due d
WHERE d.member_id = mb.id
  AND d.custom_amount = 0
  AND d.fiscal_year = CASE WHEN extract(month FROM now()) >= 9 THEN extract(year FROM now())::int
                           ELSE extract(year FROM now())::int - 1 END;

-- 3. Paiements non annulés : répartis du premier mois dû au dernier, au prix d'origine, qui est figé. Un exercice sans
-- barème ni mensualité particulière n'a pas de prix : ses paiements restent non imputés. Le surplus au-delà d'août
-- aussi.
CREATE TEMPORARY TABLE due_split ON COMMIT DROP AS
WITH base AS (
    SELECT d.id AS due_id,
           mb.category,
           CASE WHEN d.custom_amount > 0 THEN d.custom_amount ELSE s.amount END AS price,
           CASE WHEN d.custom_amount > 0 THEN 'CUSTOM' ELSE 'SCALE' END AS origin,
           least(12, greatest(0, (extract(year FROM mb.joined_on)::int - d.fiscal_year) * 12
                                 + extract(month FROM mb.joined_on)::int - 9)) AS first_month
    FROM due d
    JOIN member mb ON mb.id = d.member_id
    LEFT JOIN due_scale s ON s.fiscal_year = d.fiscal_year
    WHERE d.custom_amount IS DISTINCT FROM 0
),
pay AS (
    SELECT p.id, p.due_id,
           sum(p.amount) OVER (PARTITION BY p.due_id ORDER BY p.paid_on, p.recorded_at, p.id) - p.amount AS lo,
           sum(p.amount) OVER (PARTITION BY p.due_id ORDER BY p.paid_on, p.recorded_at, p.id) AS hi
    FROM due_payment p
    JOIN cash_transaction t ON t.id = p.cash_transaction_id
    WHERE t.status <> 'CANCELLED'
)
SELECT pay.id AS payment_id, i.month, b.due_id, b.category, b.price, b.origin,
       least(pay.hi, (i.month - b.first_month + 1) * b.price)
           - greatest(pay.lo, (i.month - b.first_month) * b.price) AS part
FROM pay
JOIN base b ON b.due_id = pay.due_id AND b.price IS NOT NULL
CROSS JOIN generate_series(0, 11) AS i (month)
WHERE i.month >= b.first_month;

INSERT INTO due_payment_month (payment_id, month, amount)
SELECT payment_id, month, part FROM due_split WHERE part > 0;

INSERT INTO due_month (due_id, month, amount, origin, category)
SELECT DISTINCT due_id, month, price, origin, category FROM due_split WHERE part > 0;
