-- Test SPEC 025 (FR-010) : lot invalide, appliqué après les photos (V001_2) : une action publiée sans photo.
INSERT INTO action (id, title_fr, title_ar, action_date, school_year, draft_school_year, status, created_at)
VALUES ('01a27292-0000-7000-8000-0000000b0001', 'Action cassée', 'نشاط', current_date, 2025, 2025, 'PUBLISHED', now());
