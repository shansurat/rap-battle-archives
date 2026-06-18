import neo4j from 'neo4j-driver';
import { createClient } from 'npm:@supabase/supabase-js@2';

const NEO4J_URI = Deno.env.get('NEO4J_URI') || '';
const NEO4J_USERNAME = Deno.env.get('NEO4J_USERNAME') || '';
const NEO4J_PASSWORD = Deno.env.get('NEO4J_PASSWORD') || '';

// Initialize driver outside the request handler so it can be reused across invocations
const driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USERNAME, NEO4J_PASSWORD));

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const { type, table, record, old_record } = payload;
    
    console.log(`Received webhook for table ${table} with type ${type}`);

    const session = driver.session();

    try {
      if (table === 'emcees') {
        if (type === 'INSERT' || type === 'UPDATE') {
          const params = {
            id: record.id,
            props: {
              id: record.id,
              stage_name: record.stage_name,
              created_at: record.created_at,
              gender_identity: record.gender_identity,
              slug: record.slug,
              status: record.status,
              updated_at: record.updated_at,
              hometown: record.hometown,
              bio_markdown: record.bio_markdown,
              avatar_id: record.avatar_id,
              total_views: record.total_views,
              avatar_url: record.avatar_url,
            }
          };
          await session.run(`
            MERGE (e:Emcee {id: $id})
            SET e += $props
          `, params);
        } else if (type === 'DELETE') {
          await session.run(`
            MATCH (e:Emcee {id: $id})
            DETACH DELETE e
          `, { id: old_record.id });
        }
      } else if (table === 'battles') {
        if (type === 'INSERT' || type === 'UPDATE') {
          const params = {
            id: record.id,
            props: {
              id: record.id,
              created_at: record.created_at,
              slug: record.slug,
              status: record.status,
              updated_at: record.updated_at,
              match_format: record.match_format,
              primary_language: record.primary_language,
              vocal_format: record.vocal_format,
              host_id: record.host_id,
              event_id: record.event_id,
              is_promo: record.is_promo,
              is_tryout: record.is_tryout,
              view_count: record.view_count,
              winner: record.winner,
            }
          };
          await session.run(`
            MERGE (b:Battle {id: $id})
            SET b += $props
          `, params);
        } else if (type === 'DELETE') {
          await session.run(`
            MATCH (b:Battle {id: $id})
            DETACH DELETE b
          `, { id: old_record.id });
        }
      } else if (table === 'battle_participants') {
        if (type === 'INSERT' || type === 'UPDATE') {
           const params = {
            emcee_id: record.emcee_id,
            battle_id: record.battle_id,
            props: {
              team_side: record.team_side,
              billed_as: record.billed_as,
            }
          };
          // We only create the relationship if both the Emcee and Battle nodes exist
          await session.run(`
            MATCH (e:Emcee {id: $emcee_id}), (b:Battle {id: $battle_id})
            MERGE (e)-[r:PARTICIPATED_IN]->(b)
            SET r += $props
          `, params);
        } else if (type === 'DELETE') {
          await session.run(`
            MATCH (e:Emcee {id: $emcee_id})-[r:PARTICIPATED_IN]->(b:Battle {id: $battle_id})
            DELETE r
          `, { emcee_id: old_record.emcee_id, battle_id: old_record.battle_id });
        }
      }

      // Log success to Supabase
      if (supabaseUrl && supabaseServiceKey) {
        await supabase.from('neo4j_sync_logs').insert({
          table_name: table,
          operation_type: type,
          status: 'SUCCESS',
          record_id: record?.id || old_record?.id || null
        });
      }

      return new Response(JSON.stringify({ message: "Processed successfully" }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });

    } finally {
      await session.close();
    }
  } catch (err) {
    console.error("Error processing webhook:", err);
    
    // Attempt to log the error, even if the payload is malformed
    let table = 'unknown';
    let type = 'unknown';
    let recordId = null;
    
    try {
      const clonedReq = req.clone();
      const payload = await clonedReq.json();
      table = payload?.table || 'unknown';
      type = payload?.type || 'unknown';
      recordId = payload?.record?.id || payload?.old_record?.id || null;
    } catch (e) {
      // Ignore json parse error here
    }

    if (supabaseUrl && supabaseServiceKey) {
      await supabase.from('neo4j_sync_logs').insert({
        table_name: table,
        operation_type: type,
        status: 'ERROR',
        error_message: err.message,
        record_id: recordId
      });
    }

    return new Response(JSON.stringify({ error: err.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});
