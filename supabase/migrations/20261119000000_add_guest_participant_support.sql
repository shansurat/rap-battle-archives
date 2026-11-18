-- Allow unregistered guest / stand-in / crowd participants on battle_participants
-- without creating dummy records in public.emcees.

ALTER TABLE public.battle_participants
  ALTER COLUMN emcee_id DROP NOT NULL;

ALTER TABLE public.battle_participants
  ADD COLUMN IF NOT EXISTS guest_name text;

ALTER TABLE public.battle_participants
  DROP CONSTRAINT IF EXISTS battle_participants_emcee_or_guest_check;

ALTER TABLE public.battle_participants
  ADD CONSTRAINT battle_participants_emcee_or_guest_check
  CHECK (
    emcee_id IS NOT NULL
    OR (guest_name IS NOT NULL AND length(trim(guest_name)) > 0)
  );
