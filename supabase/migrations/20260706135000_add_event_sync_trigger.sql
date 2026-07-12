-- Drop trigger if it exists
DROP TRIGGER IF EXISTS "Sync Events to Neo4j" ON public.events;

-- Create trigger to sync Events table changes to Neo4j
CREATE TRIGGER "Sync Events to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '5000'
  );
