-- Enable realtime updates for youtube_channels table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'youtube_channels'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.youtube_channels;
  END IF;
END;
$$;

