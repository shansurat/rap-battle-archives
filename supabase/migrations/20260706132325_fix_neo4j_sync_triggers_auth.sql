-- Drop the three existing triggers that call neo4j-sync
DROP TRIGGER IF EXISTS "Sync Emcees to Neo4j" ON public.emcees;
DROP TRIGGER IF EXISTS "Sync Battles to Neo4j" ON public.battles;
DROP TRIGGER IF EXISTS "Sync Battle Participants to Neo4j" ON public.battle_participants;

-- Recreate them with the Authorization header containing the anon key
CREATE TRIGGER "Sync Emcees to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE ON public.emcees
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '5000'
  );

CREATE TRIGGER "Sync Battles to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE ON public.battles
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '5000'
  );

CREATE TRIGGER "Sync Battle Participants to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE ON public.battle_participants
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '5000'
  );
