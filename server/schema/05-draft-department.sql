-- A position of a draft campaign may have no department yet; publishing still requires one.
ALTER TABLE positions ALTER COLUMN department_id DROP NOT NULL;
