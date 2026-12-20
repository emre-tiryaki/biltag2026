-- Families with a printer can get a generated worksheet (dot-to-dot or maze) for printable activities.

INSERT INTO materials (name, icon) VALUES ('Yazıcı', '🖨️') ON CONFLICT (name) DO NOTHING;

-- Printable activities work without a printer too; the worksheet is only offered when the family has one.
ALTER TABLE activities ADD COLUMN printable BOOLEAN NOT NULL DEFAULT false;
UPDATE activities SET printable = true WHERE title = 'Çizgiyi takip et';
