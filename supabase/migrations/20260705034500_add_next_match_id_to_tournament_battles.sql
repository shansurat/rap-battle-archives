ALTER TABLE tournament_battles ADD COLUMN next_match_id uuid REFERENCES tournament_battles(id) ON DELETE SET NULL;
