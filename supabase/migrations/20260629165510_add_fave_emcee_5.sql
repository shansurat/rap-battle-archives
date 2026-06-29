ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS favorite_emcee_5_id TEXT REFERENCES public.emcees(id) ON DELETE SET NULL;
