-- 1. Performance Indexes for battle-participant-emcee lookups
CREATE INDEX IF NOT EXISTS idx_battle_participants_emcee_id 
  ON public.battle_participants(emcee_id) 
  WHERE emcee_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_battles_status 
  ON public.battles(status);

CREATE INDEX IF NOT EXISTS idx_emcees_status 
  ON public.emcees(status);

-- 2. Trigger Function: Promote draft emcees when battle becomes published
CREATE OR REPLACE FUNCTION public.handle_battle_publish_promote_emcees()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.status = 'published') OR
     (TG_OP = 'UPDATE' AND NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published') THEN
    UPDATE public.emcees
    SET status = 'published', updated_at = NOW()
    WHERE status = 'draft'
      AND id IN (
        SELECT bp.emcee_id
        FROM public.battle_participants bp
        WHERE bp.battle_id = NEW.id
          AND bp.emcee_id IS NOT NULL
      );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_battle_publish_promote_emcees ON public.battles;
CREATE TRIGGER trg_battle_publish_promote_emcees
AFTER INSERT OR UPDATE OF status ON public.battles
FOR EACH ROW
EXECUTE FUNCTION public.handle_battle_publish_promote_emcees();

-- 3. Trigger Function: Promote draft emcee when linked to an existing published battle
CREATE OR REPLACE FUNCTION public.handle_battle_participant_promote_emcee()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.emcee_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.battles
      WHERE id = NEW.battle_id AND status = 'published'
    ) THEN
      UPDATE public.emcees
      SET status = 'published', updated_at = NOW()
      WHERE id = NEW.emcee_id AND status = 'draft';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_battle_participant_promote_emcee ON public.battle_participants;
CREATE TRIGGER trg_battle_participant_promote_emcee
AFTER INSERT OR UPDATE OF emcee_id, battle_id ON public.battle_participants
FOR EACH ROW
EXECUTE FUNCTION public.handle_battle_participant_promote_emcee();

-- 4. Immediate Backfill: Promote all existing draft emcees who have published battles
UPDATE public.emcees
SET status = 'published', updated_at = NOW()
WHERE status = 'draft'
  AND id IN (
    SELECT DISTINCT bp.emcee_id
    FROM public.battle_participants bp
    JOIN public.battles b ON b.id = bp.battle_id
    WHERE bp.emcee_id IS NOT NULL
      AND b.status = 'published'
  );
