-- Drop stale triggers from the original view_count migration (20260511222624)
-- These triggers reference battles.view_count which was dropped in 20260629144905
DROP TRIGGER IF EXISTS tr_youtube_video_view_count_sync ON youtube_videos;
DROP TRIGGER IF EXISTS tr_battle_youtube_parts_sync ON battle_youtube_parts;
DROP FUNCTION IF EXISTS on_youtube_video_view_count_change();
DROP FUNCTION IF EXISTS on_battle_youtube_parts_change();
