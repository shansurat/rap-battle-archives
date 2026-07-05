-- Step 1: Drop foreign key from tournaments pointing to tournament_series
ALTER TABLE public.tournaments
DROP CONSTRAINT IF EXISTS tournaments_series_id_fkey;

-- Step 2: Add foreign key pointing back to tournaments (self-referencing)
ALTER TABLE public.tournaments
ADD CONSTRAINT tournaments_series_id_fkey
FOREIGN KEY (series_id) REFERENCES public.tournaments(id) ON DELETE SET NULL;

-- Step 3: Insert tournament_series into tournaments (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'tournament_series') THEN
    INSERT INTO public.tournaments (
      id, 
      name, 
      slug, 
      organization_id, 
      logo_id, 
      status, 
      created_at, 
      updated_at
    )
    SELECT 
      id, 
      name, 
      slug, 
      organization_id, 
      logo_id, 
      status, 
      created_at, 
      updated_at
    FROM public.tournament_series
    ON CONFLICT (id) DO NOTHING;

    -- Step 4: Drop the tournament_series table
    DROP TABLE public.tournament_series;
  END IF;
END $$;
