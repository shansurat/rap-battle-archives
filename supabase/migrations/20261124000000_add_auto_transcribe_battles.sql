-- Add per-channel auto_transcribe_battles toggle on youtube_channels
ALTER TABLE public.youtube_channels
  ADD COLUMN IF NOT EXISTS auto_transcribe_battles BOOLEAN NOT NULL DEFAULT false;

-- Enable auto-transcription for FlipTop by default
UPDATE public.youtube_channels
SET auto_transcribe_battles = true
WHERE channel_id = 'UCBdHwFIE4AJWSa3Wxdu7bAQ';
