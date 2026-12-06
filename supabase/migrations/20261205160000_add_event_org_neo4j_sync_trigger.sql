-- Sync co-organizer changes on event_organizations to Neo4j Event nodes
DROP TRIGGER IF EXISTS "Sync Event Organizations to Neo4j" ON public.event_organizations;

CREATE TRIGGER "Sync Event Organizations to Neo4j"
  AFTER INSERT OR DELETE OR UPDATE ON public.event_organizations
  FOR EACH ROW
  EXECUTE FUNCTION supabase_functions.http_request(
    'https://aylxknwqjoxkmqmysocb.supabase.co/functions/v1/neo4j-sync',
    'POST',
    '{"Content-type":"application/json","Authorization":"Bearer sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"}',
    '{}',
    '5000'
  );
