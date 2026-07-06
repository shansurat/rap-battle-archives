-- Add organization_id to youtube_channels table
ALTER TABLE public.youtube_channels ADD COLUMN IF NOT EXISTS organization_id text REFERENCES public.organizations(id) ON DELETE SET NULL;

