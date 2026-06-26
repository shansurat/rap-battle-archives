ALTER TABLE public.battles ADD COLUMN cover_image_id uuid REFERENCES public.images(id) ON DELETE SET NULL;
