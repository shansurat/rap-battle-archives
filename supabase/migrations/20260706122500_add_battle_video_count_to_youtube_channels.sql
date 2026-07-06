-- Add battle_video_count to youtube_channels table
ALTER TABLE public.youtube_channels ADD COLUMN IF NOT EXISTS battle_video_count bigint DEFAULT 0;

