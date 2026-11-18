import neo4j from 'neo4j-driver';
import { createClient } from '@supabase/supabase-js';
import { Redis } from '@upstash/redis';

const NEO4J_URI = Deno.env.get('NEO4J_URI') || '';
const NEO4J_USERNAME = Deno.env.get('NEO4J_USERNAME') || '';
const NEO4J_PASSWORD = Deno.env.get('NEO4J_PASSWORD') || '';

const UPSTASH_REDIS_REST_URL = Deno.env.get('UPSTASH_REDIS_REST_URL') || '';
const UPSTASH_REDIS_REST_TOKEN = Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '';

let driver: neo4j.Driver | null = null;
function getDriver() {
  if (!driver) {
    if (!NEO4J_URI || !NEO4J_USERNAME || !NEO4J_PASSWORD) {
      throw new Error("Missing Neo4j environment variables (NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD)");
    }
    driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USERNAME, NEO4J_PASSWORD));
  }
  return driver;
}

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function invalidateCache() {
  if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) {
    try {
      console.log('Invalidating Redis cache...');
      const redis = new Redis({
        url: UPSTASH_REDIS_REST_URL,
        token: UPSTASH_REDIS_REST_TOKEN,
      });
      await redis.del('pulso:graph_data');
      console.log('Successfully invalidated pulso:graph_data Redis cache');
    } catch (err) {
      console.error('Failed to invalidate Redis cache:', err);
    }
  } else {
    console.warn('Missing Upstash Redis credentials. Invalidation skipped.');
  }
}

async function syncCombatantTotalViews(session: neo4j.Session, combatantId: string) {
  console.log(`Recalculating total views for combatant ${combatantId}`);
  let totalViews = 0;
  let battleIds: string[] = [];

  if (combatantId.startsWith('team_')) {
    // For teams, query all battles connected to this team node in Neo4j
    const res = await session.run(`
      MATCH (t:Emcee {id: $teamId})-[r:DEFEATED|BATTLED]-()
      RETURN DISTINCT r.battle_id AS battleId
    `, { teamId: combatantId });
    battleIds = res.records.map((rec: neo4j.Record) => rec.get('battleId'));
  } else {
    // For individual emcees, query battle_participants
    const { data: bpData } = await supabase
      .from('battle_participants')
      .select('battle_id')
      .eq('emcee_id', combatantId);
    if (bpData) {
      battleIds = bpData.map((b: { battle_id: string }) => b.battle_id);
    }
  }

  if (battleIds.length > 0) {
    const { data: partsData } = await supabase
      .from('battle_youtube_parts')
      .select('youtube_video:youtube_video_id(view_count)')
      .in('battle_id', battleIds);

    if (partsData) {
      for (const part of partsData) {
        const video = Array.isArray(part.youtube_video) ? part.youtube_video[0] : part.youtube_video;
        if (video?.view_count) {
          totalViews += Number(video.view_count) || 0;
        }
      }
    }
  }

  await session.run(`
    MATCH (e:Emcee {id: $id})
    SET e.total_views = $totalViews
  `, { id: combatantId, totalViews });

  // If it's a team, also sync views for each member of this team
  if (combatantId.startsWith('team_')) {
    const membersRes = await session.run(`
      MATCH (member:Emcee)-[:MEMBER_OF]->(t:Emcee {id: $teamId})
      RETURN member.id AS id
    `, { teamId: combatantId });
    const memberIds = membersRes.records.map((rec: neo4j.Record) => rec.get('id'));
    for (const mId of memberIds) {
      await syncCombatantTotalViews(session, mId);
    }
  }
}

async function syncBattleRelationships(session: neo4j.Session, battleId: string) {
  console.log(`Syncing relationships for battle ${battleId}`);

  // 1. Delete existing DEFEATED and BATTLED relationships for this battle
  await session.run(`
    MATCH (source:Emcee)-[r:DEFEATED|BATTLED {battle_id: $battleId}]-(target:Emcee)
    DELETE r
  `, { battleId });

  // 2. Fetch battle details
  const { data: battle, error: battleErr } = await supabase
    .from('battles')
    .select('id, winner, match_format, event_id')
    .eq('id', battleId)
    .single();

  if (battleErr || !battle) {
    console.error(`Error fetching battle details for sync: ${battleErr?.message}`);
    return;
  }

  // 3. Fetch participants and their details
  const { data: participants, error: partErr } = await supabase
    .from('battle_participants')
    .select('emcee_id, team_side')
    .eq('battle_id', battleId);

  if (partErr || !participants || participants.length === 0) {
    console.error(`Error fetching battle participants for sync: ${partErr?.message}`);
    return;
  }

  const emceeIds = participants.map((p: { emcee_id: string | null }) => p.emcee_id).filter(Boolean);
  if (emceeIds.length === 0) {
    console.log(`Battle ${battleId} has no registered emcee participants to sync.`);
    return;
  }

  const { data: emcees, error: emceesErr } = await supabase
    .from('emcees')
    .select('id, stage_name, slug')
    .in('id', emceeIds);

  if (emceesErr || !emcees) {
    console.error(`Error fetching emcees for sync: ${emceesErr?.message}`);
    return;
  }

  const emceesMap = new Map<string, { id: string, stage_name: string, slug: string }>();
  for (const e of emcees) {
    emceesMap.set(e.id, e);
  }

  // 4. Create HELD_AT relationship
  if (battle.event_id) {
    await session.run(`
      MATCH (b:Battle {id: $battleId}), (ev:Event {id: $eventId})
      MERGE (b)-[:HELD_AT]->(ev)
    `, { battleId, eventId: battle.event_id });
  }

  // 5. Group registered emcee participants dynamically by side (skip unregistered guest rows)
  const sidesMap = new Map<string, Array<Record<string, unknown>>>();
  for (const p of participants) {
    if (!p.team_side || !p.emcee_id) continue;
    if (!sidesMap.has(p.team_side)) sidesMap.set(p.team_side, []);
    sidesMap.get(p.team_side)!.push(p);
  }

  const sides = Array.from(sidesMap.entries());
  if (sides.length < 2) {
    console.log(`Battle ${battleId} does not have at least 2 sides. Found sides: ${Array.from(sidesMap.keys()).join(', ')}`);
    return;
  }

  // Helper to resolve combatant node ID (and create Team node if needed)
  const resolveCombatant = async (side: Array<Record<string, unknown>>) => {
    if (side.length === 1) return side[0].emcee_id as string;

    const sortedMembers = side
      .map(p => emceesMap.get(p.emcee_id as string))
      .filter((m): m is { id: string, stage_name: string, slug: string } => Boolean(m))
      .sort((a, b) => a.id.localeCompare(b.id));

    if (sortedMembers.length === 0) return null;

    const memberIds = sortedMembers.map(m => m.id);
    const teamId = `team_${memberIds.join('_')}`;
    const stage_name = sortedMembers.map(m => m.stage_name).join(' & ');
    const slug = sortedMembers.map(m => m.slug).join('-and-');

    const props = {
      id: teamId,
      stage_name,
      slug,
      status: 'published',
      total_views: 0,
      avatar_url: null,
      hometown: null,
      is_team: true,
    };

    // MERGE team node
    await session.run(`
      MERGE (t:Emcee:Team {id: $id})
      SET t += $props
    `, { id: teamId, props });

    // Link members
    for (const mId of memberIds) {
      await session.run(`
        MATCH (member:Emcee {id: $memberId}), (team:Emcee {id: $teamId})
        MERGE (member)-[:MEMBER_OF]->(team)
      `, { memberId: mId, teamId });
    }

    return teamId;
  };

  // Resolve all combatants
  const combatantIds = new Map<string, string>();
  for (const [sideName, sideMembers] of sides) {
    const cid = await resolveCombatant(sideMembers);
    if (cid) combatantIds.set(sideName, cid);
  }

  const sideNames = Array.from(combatantIds.keys());
  if (sideNames.length < 2) {
    console.log(`Battle ${battleId} failed to resolve at least 2 combatant IDs.`);
    return;
  }

  const winners = battle.winner || [];

  // Generate links between all unique pairs of combatants (clique)
  for (let i = 0; i < sideNames.length; i++) {
    for (let j = i + 1; j < sideNames.length; j++) {
      const side1 = sideNames[i];
      const side2 = sideNames[j];
      const cid1 = combatantIds.get(side1)!;
      const cid2 = combatantIds.get(side2)!;

      const side1Won = winners.includes(side1) && !winners.includes(side2);
      const side2Won = winners.includes(side2) && !winners.includes(side1);

      if (side1Won) {
        await session.run(`
          MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
          MERGE (source)-[r:DEFEATED {battle_id: $battleId}]->(target)
        `, { sourceId: cid1, targetId: cid2, battleId });
      } else if (side2Won) {
        await session.run(`
          MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
          MERGE (source)-[r:DEFEATED {battle_id: $battleId}]->(target)
        `, { sourceId: cid2, targetId: cid1, battleId });
      } else {
        await session.run(`
          MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
          MERGE (source)-[r:BATTLED {battle_id: $battleId}]->(target)
        `, { sourceId: cid1, targetId: cid2, battleId });
        await session.run(`
          MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
          MERGE (source)-[r:BATTLED {battle_id: $battleId}]->(target)
        `, { sourceId: cid2, targetId: cid1, battleId });
      }
    }
  }

  // Update total views for all combatants
  for (const cid of combatantIds.values()) {
    await syncCombatantTotalViews(session, cid);
  }
}

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const { type, table, record, old_record } = payload;
    
    console.log(`Received webhook for table ${table} with type ${type}`);

    const session = getDriver().session();

    try {
      if (table === 'emcees') {
        if (type === 'INSERT' || type === 'UPDATE') {
          let avatarUrl = null;
          if (record.avatar_id) {
            const { data: img } = await supabase
              .from('images')
              .select('public_url')
              .eq('id', record.avatar_id)
              .maybeSingle();
            avatarUrl = img?.public_url || null;
          }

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
              avatar_url: avatarUrl,
              is_team: false,
            }
          };
          await session.run(`
            MERGE (e:Emcee {id: $id})
            SET e += $props
          `, params);

          // Sync total views
          await syncCombatantTotalViews(session, record.id);
        } else if (type === 'DELETE') {
          await session.run(`
            MATCH (e:Emcee {id: $id})
            DETACH DELETE e
          `, { id: old_record.id });
        }
      } else if (table === 'events') {
        if (type === 'INSERT' || type === 'UPDATE') {
          const params = {
            id: record.id,
            props: {
              id: record.id,
              event_name: record.event_name,
              year: record.year,
              slug: record.slug,
              status: record.status,
              created_at: record.created_at,
              updated_at: record.updated_at,
            }
          };
          await session.run(`
            MERGE (ev:Event {id: $id})
            SET ev += $props
          `, params);
        } else if (type === 'DELETE') {
          await session.run(`
            MATCH (ev:Event {id: $id})
            DETACH DELETE ev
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
              winner: record.winner,
            }
          };
          await session.run(`
            MERGE (b:Battle {id: $id})
            SET b += $props
          `, params);

          // Update HELD_AT and relationship links
          await syncBattleRelationships(session, record.id);
        } else if (type === 'DELETE') {
          // Delete DEFEATED and BATTLED relationships first
          await session.run(`
            MATCH (source:Emcee)-[r:DEFEATED|BATTLED {battle_id: $battleId}]-(target:Emcee)
            DELETE r
          `, { battleId: old_record.id });

          // Delete the Battle node
          await session.run(`
            MATCH (b:Battle {id: $id})
            DETACH DELETE b
          `, { id: old_record.id });
        }
      } else if (table === 'battle_participants') {
        const battleId = record?.battle_id || old_record?.battle_id;
        if (battleId) {
          await syncBattleRelationships(session, battleId);
        }
      }

      // Invalidate frontend Redis cache
      await invalidateCache();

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
    } catch (_e) {
      // Ignore json parse error here
    }

    if (supabaseUrl && supabaseServiceKey) {
      await supabase.from('neo4j_sync_logs').insert({
        table_name: table,
        operation_type: type,
        status: 'ERROR',
        error_message: err instanceof Error ? err.message : String(err),
        record_id: recordId
      });
    }

    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});
