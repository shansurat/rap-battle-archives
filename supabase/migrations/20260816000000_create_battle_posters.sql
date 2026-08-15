-- Create battle_posters table
CREATE TABLE IF NOT EXISTS public.battle_posters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  battle_id TEXT NOT NULL REFERENCES public.battles(id) ON DELETE CASCADE,
  image_id UUID NOT NULL REFERENCES public.images(id) ON DELETE CASCADE,
  is_main BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(battle_id, image_id)
);

-- Index for fast lookup and ordered retrieval
CREATE INDEX IF NOT EXISTS idx_battle_posters_battle ON public.battle_posters(battle_id, sort_order);

-- Enable Row Level Security
ALTER TABLE public.battle_posters ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access to battle_posters"
  ON public.battle_posters
  FOR SELECT
  USING (true);

-- Allow authenticated users to insert/update/delete
CREATE POLICY "Allow authenticated users to insert battle_posters"
  ON public.battle_posters
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

CREATE POLICY "Allow authenticated users to update battle_posters"
  ON public.battle_posters
  FOR UPDATE
  USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

CREATE POLICY "Allow authenticated users to delete battle_posters"
  ON public.battle_posters
  FOR DELETE
  USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Backfill battle_posters from existing battles.poster_id
INSERT INTO public.battle_posters (battle_id, image_id, is_main, sort_order)
SELECT id, poster_id, true, 0
FROM public.battles
WHERE poster_id IS NOT NULL
ON CONFLICT (battle_id, image_id) DO NOTHING;
