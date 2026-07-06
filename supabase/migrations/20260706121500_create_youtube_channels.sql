-- Create youtube_channels table
CREATE TABLE IF NOT EXISTS public.youtube_channels (
    id text NOT NULL DEFAULT generate_prefixed_id('ytc'::text, 8),
    channel_id text UNIQUE NOT NULL,
    channel_title text NOT NULL,
    channel_handle text,
    description text,
    thumbnail_url text,
    view_count bigint DEFAULT 0,
    subscriber_count bigint DEFAULT 0,
    video_count bigint DEFAULT 0,
    published_at timestamp with time zone,
    status text NOT NULL DEFAULT 'active'::text,
    created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT youtube_channels_pkey PRIMARY KEY (id)
);

-- Add trigger for updated_at (drop first to prevent duplicate trigger error)
DROP TRIGGER IF EXISTS update_youtube_channels_updated_at ON public.youtube_channels;
CREATE TRIGGER update_youtube_channels_updated_at BEFORE UPDATE ON public.youtube_channels FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE public.youtube_channels ENABLE ROW LEVEL SECURITY;

-- Read policies for public (drop first to prevent duplicate policy error)
DROP POLICY IF EXISTS "Allow public read access to youtube_channels" ON public.youtube_channels;
CREATE POLICY "Allow public read access to youtube_channels" ON public.youtube_channels FOR SELECT USING (true);

-- Write policies for superadmin only (drop first to prevent duplicate policy error)
DROP POLICY IF EXISTS "Superadmins access to youtube_channels" ON public.youtube_channels;
CREATE POLICY "Superadmins access to youtube_channels" ON public.youtube_channels FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role = 'superadmin'
  )
);

-- Link youtube_videos to youtube_channels
ALTER TABLE public.youtube_videos ADD COLUMN IF NOT EXISTS youtube_channel_id text REFERENCES public.youtube_channels(id) ON DELETE SET NULL;

