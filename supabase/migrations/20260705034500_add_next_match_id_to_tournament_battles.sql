ALTER TABLE tournament_battles ADD COLUMN IF NOT EXISTS next_match_id uuid REFERENCES tournament_battles(id) ON DELETE SET NULL;
