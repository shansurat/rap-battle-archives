-- Add new boolean columns
ALTER TABLE battles ADD COLUMN is_promo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE battles ADD COLUMN is_tryout BOOLEAN NOT NULL DEFAULT false;

-- Backfill data based on existing match_type
UPDATE battles SET is_promo = true WHERE match_type = 'promo';
UPDATE battles SET is_tryout = true WHERE match_type = 'tryout';

-- Drop the old match_type column
ALTER TABLE battles DROP COLUMN match_type;
