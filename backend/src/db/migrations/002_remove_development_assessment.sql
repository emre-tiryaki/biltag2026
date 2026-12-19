ALTER TABLE children ADD COLUMN assessment_completed BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE children SET assessment_completed = TRUE
WHERE development_assessment IS NOT NULL;

ALTER TABLE children DROP COLUMN development_assessment;
