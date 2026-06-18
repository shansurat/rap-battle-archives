-- 1. Add winner column to battles table
ALTER TABLE battles ADD COLUMN IF NOT EXISTS winner text;

-- 2. Migrate existing winner data from battle_participants to battles
-- The winning team_side is copied into the winner column
UPDATE battles
SET winner = bp.team_side
FROM battle_participants bp
WHERE bp.battle_id = battles.id AND bp.is_winner = true;

-- 3. Drop is_winner from battle_participants
ALTER TABLE battle_participants DROP COLUMN is_winner;
