ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS favorite_emcee_1_id TEXT REFERENCES public.emcees(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS favorite_emcee_2_id TEXT REFERENCES public.emcees(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS favorite_emcee_3_id TEXT REFERENCES public.emcees(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS favorite_emcee_4_id TEXT REFERENCES public.emcees(id) ON DELETE SET NULL;
