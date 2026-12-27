-- Core FK & partial indexes eliminating sequential scans in get-battles and get-emcees
CREATE INDEX IF NOT EXISTS idx_battle_participants_battle_id
  ON public.battle_participants (battle_id);

CREATE INDEX IF NOT EXISTS idx_tournament_battles_battle_id
  ON public.tournament_battles (battle_id);

CREATE INDEX IF NOT EXISTS idx_battle_judgments_battle_id
  ON public.battle_judgments (battle_id);

CREATE INDEX IF NOT EXISTS idx_battles_published_id
  ON public.battles (id)
  WHERE status = 'published';

-- High-impact supporting FK indexes identified in pg_stat_statements
CREATE INDEX IF NOT EXISTS idx_battles_event_id
  ON public.battles (event_id);

CREATE INDEX IF NOT EXISTS idx_events_organization_id
  ON public.events (organization_id);

CREATE INDEX IF NOT EXISTS idx_tournaments_organization_id
  ON public.tournaments (organization_id);
