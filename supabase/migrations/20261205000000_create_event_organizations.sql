-- Create event_organizations junction table supporting multiple organizers per event
-- (supports both optional primary host and equal collaborations where all is_primary = false)
CREATE TABLE IF NOT EXISTS public.event_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(event_id, organization_id)
);

-- Enforce at most ONE primary organizer per event, while permitting zero primaries (equal collab)
CREATE UNIQUE INDEX IF NOT EXISTS idx_event_organizations_single_primary
  ON public.event_organizations(event_id)
  WHERE is_primary = true;

-- Fast lookups in both directions (event -> organizers, organizer -> events)
CREATE INDEX IF NOT EXISTS idx_event_organizations_event
  ON public.event_organizations(event_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_event_organizations_org
  ON public.event_organizations(organization_id, event_id);

-- Enable Row Level Security
ALTER TABLE public.event_organizations ENABLE ROW LEVEL SECURITY;

-- Public read access
DROP POLICY IF EXISTS "Allow public read access to event_organizations" ON public.event_organizations;
CREATE POLICY "Allow public read access to event_organizations"
  ON public.event_organizations
  FOR SELECT
  USING (true);

-- Write access for admins & superadmins
DROP POLICY IF EXISTS "Admins can manage event_organizations" ON public.event_organizations;
CREATE POLICY "Admins can manage event_organizations"
  ON public.event_organizations
  FOR ALL
  USING (
    auth.role() = 'service_role' OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    auth.role() = 'service_role' OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'superadmin')
    )
  );

-- Backfill existing single-organizer events into event_organizations
INSERT INTO public.event_organizations (event_id, organization_id, is_primary, sort_order)
SELECT id, organization_id, true, 0
FROM public.events
WHERE organization_id IS NOT NULL
ON CONFLICT (event_id, organization_id) DO NOTHING;

-- Keep legacy events.organization_id synced to primary organizer (or first sorted collaborator)
CREATE OR REPLACE FUNCTION public.sync_event_fallback_organization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id TEXT;
  v_fallback_org_id TEXT;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;

  v_event_id := COALESCE(NEW.event_id, OLD.event_id);

  IF v_event_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Skip work if parent event is being cascade-deleted
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = v_event_id) THEN
    RETURN NULL;
  END IF;

  -- Select explicit primary first; otherwise fall back to first sorted collaborator (equal collab)
  SELECT organization_id
  INTO v_fallback_org_id
  FROM public.event_organizations
  WHERE event_id = v_event_id
  ORDER BY is_primary DESC, sort_order ASC, created_at ASC
  LIMIT 1;

  UPDATE public.events
  SET organization_id = v_fallback_org_id
  WHERE id = v_event_id
    AND organization_id IS DISTINCT FROM v_fallback_org_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_event_fallback_organization ON public.event_organizations;
CREATE TRIGGER trg_sync_event_fallback_organization
  AFTER INSERT OR UPDATE OR DELETE ON public.event_organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_event_fallback_organization();

-- Auto-seed event_organizations if legacy insert paths (e.g. poster importer) create an event directly
CREATE OR REPLACE FUNCTION public.seed_event_organization_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NOT NULL THEN
    INSERT INTO public.event_organizations (event_id, organization_id, is_primary, sort_order)
    VALUES (NEW.id, NEW.organization_id, true, 0)
    ON CONFLICT (event_id, organization_id) DO NOTHING;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_seed_event_organization_on_insert ON public.events;
CREATE TRIGGER trg_seed_event_organization_on_insert
  AFTER INSERT ON public.events
  FOR EACH ROW
  WHEN (NEW.organization_id IS NOT NULL)
  EXECUTE FUNCTION public.seed_event_organization_on_insert();
