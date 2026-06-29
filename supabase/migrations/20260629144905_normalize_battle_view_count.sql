-- Step 1: Drop the triggers we just created (they're now redundant)
DROP TRIGGER IF EXISTS trigger_sync_battle_views_on_yt_video ON youtube_videos;
DROP TRIGGER IF EXISTS trigger_sync_battle_views_on_parts ON battle_youtube_parts;
DROP FUNCTION IF EXISTS calculate_battle_views();
DROP FUNCTION IF EXISTS calculate_battle_views_from_parts();

-- Step 2: Drop the physical view_count column from battles
ALTER TABLE battles DROP COLUMN IF EXISTS view_count;

-- Step 3: Create a computed column function for PostgREST
-- PostgREST will automatically expose this as a virtual column named "view_count"
-- when querying the battles table via .select("view_count")
CREATE OR REPLACE FUNCTION view_count(b battles)
RETURNS bigint AS $$
  SELECT COALESCE(SUM(v.view_count), 0)::bigint
  FROM battle_youtube_parts p
  JOIN youtube_videos v ON p.youtube_video_id = v.id
  WHERE p.battle_id = b.id;
$$ LANGUAGE sql STABLE;
