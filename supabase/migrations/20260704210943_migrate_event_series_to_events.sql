-- Drop existing foreign key pointing to event_series
ALTER TABLE public.events
DROP CONSTRAINT IF EXISTS events_series_id_fkey;

-- Add new foreign key pointing to events
ALTER TABLE public.events
ADD CONSTRAINT events_series_id_fkey
FOREIGN KEY (series_id) REFERENCES public.events(id) ON DELETE SET NULL;

-- Auto-link existing events based on name
-- e.g. "Ahon 11" gets series_id pointing to "Ahon"
UPDATE public.events child
SET series_id = parent.id
FROM public.events parent
WHERE parent.id != child.id
  AND child.event_name ILIKE parent.event_name || ' %'
  AND parent.series_id IS NULL -- Parent should not be a child itself
  AND child.series_id IS NULL; -- Don't overwrite existing ones

-- Drop the event_series table
DROP TABLE IF EXISTS public.event_series;
