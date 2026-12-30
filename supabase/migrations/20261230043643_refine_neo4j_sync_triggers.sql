-- Refine Neo4j sync triggers:
-- 1. Filter INSERT/UPDATE/DELETE on emcees, battles, and events to published records only
--    and scope UPDATE triggers strictly to graph-relevant columns (eliminating draft & non-graph churn).
-- 2. Scope battle_participants and event_organizations UPDATE triggers to graph-relevant columns.
-- 3. Increase pg_net http_request timeout from 5000ms to 20000ms to accommodate AuraDB cold wakes
--    through the thin neo4j-sync proxy -> Pulso /api/sync pipeline.

-- Drop legacy broad triggers
DROP TRIGGER IF EXISTS "Sync Emcees to Neo4j" ON public.emcees;
DROP TRIGGER IF EXISTS "Sync Battles to Neo4j" ON public.battles;
DROP TRIGGER IF EXISTS "Sync Battle Participants to Neo4j" ON public.battle_participants;
DROP TRIGGER IF EXISTS "Sync Events to Neo4j" ON public.events;
DROP TRIGGER IF EXISTS "Sync Event Organizations to Neo4j" ON public.event_organizations;

-- Drop scoped triggers if re-running
DROP TRIGGER IF EXISTS "Sync Emcees to Neo4j (Insert)" ON public.emcees;
DROP TRIGGER IF EXISTS "Sync Emcees to Neo4j (Update)" ON public.emcees;
DROP TRIGGER IF EXISTS "Sync Emcees to Neo4j (Delete)" ON public.emcees;
DROP TRIGGER IF EXISTS "Sync Battles to Neo4j (Insert)" ON public.battles;
DROP TRIGGER IF EXISTS "Sync Battles to Neo4j (Update)" ON public.battles;
DROP TRIGGER IF EXISTS "Sync Battles to Neo4j (Delete)" ON public.battles;
DROP TRIGGER IF EXISTS "Sync Events to Neo4j (Insert)" ON public.events;
DROP TRIGGER IF EXISTS "Sync Events to Neo4j (Update)" ON public.events;
DROP TRIGGER IF EXISTS "Sync Events to Neo4j (Delete)" ON public.events;

-- ============================================================================
-- Emcees (published records & graph-relevant columns only)
-- ============================================================================
CREATE TRIGGER "Sync Emcees to Neo4j (Insert)"
  AFTER INSERT ON public.emcees
  FOR EACH ROW
  WHEN (NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Emcees to Neo4j (Update)"
  AFTER UPDATE OF stage_name, gender_identity, slug, status, hometown, bio_markdown, avatar_id ON public.emcees
  FOR EACH ROW
  WHEN (OLD.status = 'published' OR NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Emcees to Neo4j (Delete)"
  AFTER DELETE ON public.emcees
  FOR EACH ROW
  WHEN (OLD.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

-- ============================================================================
-- Battles (published records & graph-relevant columns only)
-- ============================================================================
CREATE TRIGGER "Sync Battles to Neo4j (Insert)"
  AFTER INSERT ON public.battles
  FOR EACH ROW
  WHEN (NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Battles to Neo4j (Update)"
  AFTER UPDATE OF slug, name, status, match_format, primary_language, vocal_format, host_id, event_id, is_promo, is_tryout, winner ON public.battles
  FOR EACH ROW
  WHEN (OLD.status = 'published' OR NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Battles to Neo4j (Delete)"
  AFTER DELETE ON public.battles
  FOR EACH ROW
  WHEN (OLD.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

-- ============================================================================
-- Events (published records & graph-relevant columns only)
-- ============================================================================
CREATE TRIGGER "Sync Events to Neo4j (Insert)"
  AFTER INSERT ON public.events
  FOR EACH ROW
  WHEN (NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Events to Neo4j (Update)"
  AFTER UPDATE OF event_name, year, slug, status, organization_id ON public.events
  FOR EACH ROW
  WHEN (OLD.status = 'published' OR NEW.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Events to Neo4j (Delete)"
  AFTER DELETE ON public.events
  FOR EACH ROW
  WHEN (OLD.status = 'published')
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

-- ============================================================================
-- Join tables (Pulso skips cleanly if parent battle/event is unpublished)
-- ============================================================================
CREATE TRIGGER "Sync Battle Participants to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE OF battle_id, emcee_id, team_side, is_unofficial ON public.battle_participants
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );

CREATE TRIGGER "Sync Event Organizations to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE OF event_id, organization_id, is_primary, sort_order ON public.event_organizations
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '20000'
  );
