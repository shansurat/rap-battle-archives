-- Add per-channel automation toggles on youtube_channels
ALTER TABLE public.youtube_channels
  ADD COLUMN IF NOT EXISTS auto_discover BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_create_battles BOOLEAN NOT NULL DEFAULT false;

-- Backfill FlipTop channel with auto-discovery & auto-battle creation enabled
UPDATE public.youtube_channels
SET auto_discover = true,
    auto_create_battles = true
WHERE channel_id = 'UCBdHwFIE4AJWSa3Wxdu7bAQ';

-- Add auto-battle ingest tracking columns on youtube_videos
ALTER TABLE public.youtube_videos
  ADD COLUMN IF NOT EXISTS auto_battle_status TEXT,
  ADD COLUMN IF NOT EXISTS auto_battle_id TEXT REFERENCES public.battles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS auto_battle_meta JSONB;

-- Add check constraint safely (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'youtube_videos_auto_battle_status_check'
  ) THEN
    ALTER TABLE public.youtube_videos
      ADD CONSTRAINT youtube_videos_auto_battle_status_check
      CHECK (
        auto_battle_status IS NULL OR
        auto_battle_status IN ('pending', 'linked', 'created_draft', 'needs_review', 'skipped', 'failed')
      );
  END IF;
END $$;

-- Indexes for fast admin filtering & battle lookup
CREATE INDEX IF NOT EXISTS idx_youtube_videos_auto_battle_status
  ON public.youtube_videos(auto_battle_status)
  WHERE auto_battle_status IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_youtube_videos_auto_battle_id
  ON public.youtube_videos(auto_battle_id)
  WHERE auto_battle_id IS NOT NULL;
