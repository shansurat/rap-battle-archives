import * as path from 'path';
import { createClient } from '@supabase/supabase-js';
import neo4j from 'neo4j-driver';
import * as dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Use service role key to read all records

const neo4jUri = process.env.NEO4J_URI;
const neo4jUser = process.env.NEO4J_USERNAME;
const neo4jPassword = process.env.NEO4J_PASSWORD;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

if (!neo4jUri || !neo4jUser || !neo4jPassword) {
  console.error("Missing Neo4j credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const driver = neo4j.driver(neo4jUri, neo4j.auth.basic(neo4jUser, neo4jPassword));

async function fetchAllEmcees() {
  const allData: any[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from('emcees')
      .select(`
        *,
        avatar:images(public_url)
      `)
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch emcees on page ${page}: ${error.message}`);
    }

    if (data && data.length > 0) {
      allData.push(...data);
      if (data.length < pageSize) {
        hasMore = false;
      } else {
        page++;
      }
    } else {
      hasMore = false;
    }
  }

  return allData;
}

async function fetchAllParticipantsForViews() {
  const allData: any[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from('battle_participants')
      .select(`
        emcee_id,
        battle_id,
        team_side,
        battle:battle_id(
          battle_youtube_parts(
            youtube_video:youtube_video_id(view_count)
          )
        )
      `)
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch participants for views on page ${page}: ${error.message}`);
    }

    if (data && data.length > 0) {
      allData.push(...data);
      if (data.length < pageSize) {
        hasMore = false;
      } else {
        page++;
      }
    } else {
      hasMore = false;
    }
  }

  return allData;
}

async function fetchAllRows(tableName: string) {
  const allData: any[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch ${tableName} on page ${page}: ${error.message}`);
    }

    if (data && data.length > 0) {
      allData.push(...data);
      if (data.length < pageSize) {
        hasMore = false;
      } else {
        page++;
      }
    } else {
      hasMore = false;
    }
  }

  return allData;
}

interface TeamMetadata {
  id: string;
  stage_name: string;
  slug: string;
  memberIds: string[];
}

async function main() {
  const session = driver.session();
  try {
    console.log("Connected to Neo4j and Supabase successfully.");

    // Clear existing database
    console.log("Wiping Neo4j database to start fresh...");
    await session.run("MATCH (n) DETACH DELETE n");

    // Fetch basic structures
    console.log("Fetching emcees, events, battles, and participants...");
    const emcees = await fetchAllEmcees();
    const events = await fetchAllRows('events');
    const battles = await fetchAllRows('battles');
    const participantsData = await fetchAllParticipantsForViews();

    const emceesMap = new Map<string, any>();
    for (const e of emcees) {
      emceesMap.set(e.id, e);
    }

    const battlesMap = new Map<string, any>();
    for (const b of battles) {
      battlesMap.set(b.id, b);
    }

    // Group participants by battle_id
    const battleParticipantsMap: Record<string, any[]> = {};
    for (const p of participantsData) {
      if (!battleParticipantsMap[p.battle_id]) {
        battleParticipantsMap[p.battle_id] = [];
      }
      battleParticipantsMap[p.battle_id].push(p);
    }

    // 1. Resolve Teams and Calculate view counts for individual emcees and team nodes
    console.log("Identifying teams and aggregating view counts...");
    const teamsMap = new Map<string, TeamMetadata>();
    const combatantViewsMap = new Map<string, number>();

    for (const battleId of Object.keys(battleParticipantsMap)) {
      const parts = battleParticipantsMap[battleId];
      const battle = battlesMap.get(battleId);
      if (!battle) continue;

      // Calculate battle views
      let battleViews = 0;
      if (parts.length > 0 && parts[0].battle) {
        const firstPartWithBattle = parts.find(p => p.battle);
        if (firstPartWithBattle) {
          const ytParts = Array.isArray(firstPartWithBattle.battle.battle_youtube_parts)
            ? firstPartWithBattle.battle.battle_youtube_parts
            : (firstPartWithBattle.battle.battle_youtube_parts ? [firstPartWithBattle.battle.battle_youtube_parts] : []);
          for (const ytp of ytParts) {
            const video = Array.isArray(ytp.youtube_video) ? ytp.youtube_video[0] : ytp.youtube_video;
            if (video?.view_count) {
              battleViews += Number(video.view_count) || 0;
            }
          }
        }
      }

      // Group participants dynamically by side
      const sidesMap = new Map<string, any[]>();
      for (const p of parts) {
        if (!p.team_side) continue;
        if (!sidesMap.has(p.team_side)) sidesMap.set(p.team_side, []);
        sidesMap.get(p.team_side)!.push(p);
      }

      const processSide = (sideParticipants: any[]) => {
        if (sideParticipants.length === 0) return null;
        if (sideParticipants.length === 1) {
          const emceeId = sideParticipants[0].emcee_id;
          if (emceeId) {
            combatantViewsMap.set(emceeId, (combatantViewsMap.get(emceeId) || 0) + battleViews);
            return emceeId;
          }
          return null;
        }

        // Multiple participants -> It is a Team!
        const sortedMembers = sideParticipants
          .map(p => emceesMap.get(p.emcee_id))
          .filter(Boolean)
          .sort((a, b) => a.id.localeCompare(b.id));

        if (sortedMembers.length === 0) return null;

        const memberIds = sortedMembers.map(m => m.id);
        const teamId = `team_${memberIds.join('_')}`;

        if (!teamsMap.has(teamId)) {
          const stage_name = sortedMembers.map(m => m.stage_name).join(' & ');
          const slug = sortedMembers.map(m => m.slug).join('-and-');
          teamsMap.set(teamId, {
            id: teamId,
            stage_name,
            slug,
            memberIds
          });
        }

        // Add views to the team node
        combatantViewsMap.set(teamId, (combatantViewsMap.get(teamId) || 0) + battleViews);

        // Also add views to each individual teammate
        for (const mId of memberIds) {
          combatantViewsMap.set(mId, (combatantViewsMap.get(mId) || 0) + battleViews);
        }

        return teamId;
      };

      for (const sideParticipants of Array.from(sidesMap.values())) {
        processSide(sideParticipants);
      }
    }

    // 2. Sync Individual Emcee Nodes
    console.log(`Syncing ${emcees.length} individual emcee nodes to Neo4j...`);
    for (let i = 0; i < emcees.length; i += 100) {
      const batch = emcees.slice(i, i + 100);
      const tx = session.beginTransaction();
      try {
        for (const record of batch) {
          const avatarUrl = Array.isArray(record.avatar) ? record.avatar[0]?.public_url : record.avatar?.public_url;
          const totalViews = combatantViewsMap.get(record.id) || 0;

          const props = {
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
            total_views: totalViews,
            avatar_url: avatarUrl || null,
            is_team: false,
          };
          await tx.run(`
            MERGE (e:Emcee {id: $id})
            SET e += $props
          `, { id: record.id, props });
        }
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    }

    // 3. Sync Team Nodes and MEMBER_OF relationships
    console.log(`Syncing ${teamsMap.size} team nodes and member relationships to Neo4j...`);
    const teamsList = Array.from(teamsMap.values());
    for (let i = 0; i < teamsList.length; i += 100) {
      const batch = teamsList.slice(i, i + 100);
      const tx = session.beginTransaction();
      try {
        for (const team of batch) {
          const totalViews = combatantViewsMap.get(team.id) || 0;
          const props = {
            id: team.id,
            stage_name: team.stage_name,
            slug: team.slug,
            status: 'published',
            total_views: totalViews,
            avatar_url: null,
            hometown: null,
            is_team: true,
          };

          // Merge Team node (labeled both Emcee and Team so it shows up in queries naturally)
          await tx.run(`
            MERGE (t:Emcee:Team {id: $id})
            SET t += $props
          `, { id: team.id, props });

          // Merge MEMBER_OF relationships
          for (const memberId of team.memberIds) {
            await tx.run(`
              MATCH (member:Emcee {id: $memberId}), (team:Emcee {id: $teamId})
              MERGE (member)-[:MEMBER_OF]->(team)
            `, { memberId, teamId: team.id });
          }
        }
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    }

    // 4. Sync Events
    console.log(`Syncing ${events.length} events to Neo4j...`);
    for (let i = 0; i < events.length; i += 100) {
      const batch = events.slice(i, i + 100);
      const tx = session.beginTransaction();
      try {
        for (const record of batch) {
          const props = {
            id: record.id,
            event_name: record.event_name,
            year: record.year,
            slug: record.slug,
            status: record.status,
            created_at: record.created_at,
            updated_at: record.updated_at,
          };
          await tx.run(`
            MERGE (ev:Event {id: $id})
            SET ev += $props
          `, { id: record.id, props });
        }
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    }

    // 5. Sync Battles and construct HELD_AT relationships
    console.log(`Syncing ${battles.length} battles and HELD_AT relationships...`);
    for (let i = 0; i < battles.length; i += 100) {
      const batch = battles.slice(i, i + 100);
      const tx = session.beginTransaction();
      try {
        for (const record of batch) {
          const props = {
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
          };
          await tx.run(`
            MERGE (b:Battle {id: $id})
            SET b += $props
          `, { id: record.id, props });

          if (record.event_id) {
            await tx.run(`
              MATCH (b:Battle {id: $battleId}), (ev:Event {id: $eventId})
              MERGE (b)-[:HELD_AT]->(ev)
            `, { battleId: record.id, eventId: record.event_id });
          }
        }
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    }

    // 6. Build DEFEATED / BATTLED relationships between combatant nodes (Emcees or Teams)
    console.log("Building combatant DEFEATED and BATTLED relationships...");
    const battleIds = Object.keys(battleParticipantsMap);
    for (let i = 0; i < battleIds.length; i += 100) {
      const batchIds = battleIds.slice(i, i + 100);
      const tx = session.beginTransaction();
      try {
        for (const battleId of batchIds) {
          const parts = battleParticipantsMap[battleId];
          const battle = battlesMap.get(battleId);
          if (!battle) continue;

          // Group participants dynamically by side
          const sidesMap = new Map<string, any[]>();
          for (const p of parts) {
            if (!p.team_side) continue;
            if (!sidesMap.has(p.team_side)) sidesMap.set(p.team_side, []);
            sidesMap.get(p.team_side)!.push(p);
          }

          const sides = Array.from(sidesMap.entries());
          if (sides.length < 2) continue;

          // Helper to get combatant node ID (either team ID or individual ID)
          const getCombatantId = (side: any[]) => {
            if (side.length === 1) return side[0].emcee_id;
            const sortedIds = side
              .map(p => p.emcee_id)
              .filter(Boolean)
              .sort((a, b) => a.localeCompare(b));
            return `team_${sortedIds.join('_')}`;
          };

          const combatantIds = new Map<string, string>();
          for (const [sideName, sideMembers] of sides) {
            const cid = getCombatantId(sideMembers);
            if (cid) combatantIds.set(sideName, cid);
          }

          const sideNames = Array.from(combatantIds.keys());
          if (sideNames.length < 2) continue;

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
                await tx.run(`
                  MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
                  MERGE (source)-[r:DEFEATED {battle_id: $battleId}]->(target)
                `, { sourceId: cid1, targetId: cid2, battleId: battle.id });
              } else if (side2Won) {
                await tx.run(`
                  MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
                  MERGE (source)-[r:DEFEATED {battle_id: $battleId}]->(target)
                `, { sourceId: cid2, targetId: cid1, battleId: battle.id });
              } else {
                await tx.run(`
                  MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
                  MERGE (source)-[r:BATTLED {battle_id: $battleId}]->(target)
                `, { sourceId: cid1, targetId: cid2, battleId: battle.id });
                await tx.run(`
                  MATCH (source:Emcee {id: $sourceId}), (target:Emcee {id: $targetId})
                  MERGE (source)-[r:BATTLED {battle_id: $battleId}]->(target)
                `, { sourceId: cid2, targetId: cid1, battleId: battle.id });
              }
            }
          }
        }
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    }

    console.log("Resync completed successfully!");
  } catch (error) {
    console.error("Error during Neo4j resync:", error);
    process.exit(1);
  } finally {
    await session.close();
    await driver.close();
  }
}

main();
