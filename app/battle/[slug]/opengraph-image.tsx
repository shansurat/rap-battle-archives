import { ImageResponse } from 'next/og';
import { createClient } from "@/lib/supabase/server";

export const alt = 'Rap Battle Archives Matchup';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  // Fetch battle details
  const { data: battle } = await supabase
    .from("battles")
    .select(`
      *,
      event:event_id(event_name, organization:organization_id(name)),
      battle_participants(
        team_side,
        billed_as,
        emcee:emcee_id(stage_name, avatar_id, avatar:avatar_id(storage_path))
      )
    `)
    .eq("slug", slug)
    .single();

  if (!battle) {
    return new ImageResponse(
      (
        <div style={{ background: 'black', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <h1 style={{ color: 'white', fontSize: 60, fontWeight: 'bold' }}>Rap Battle Archives</h1>
        </div>
      ),
      { ...size }
    );
  }

  // Parse Participants
  const participants = battle.battle_participants || [];
  const teams = participants.reduce((acc: any, p: any) => {
    const side = p.team_side || "1";
    if (!acc[side]) acc[side] = [];
    acc[side].push(p);
    return acc;
  }, {});

  const teamList = Object.keys(teams).sort().map(side => teams[side]);
  
  const team1Name = teamList[0]?.map((p: any) => p.emcee?.stage_name || p.billed_as).join(" / ") || "Team 1";
  const team2Name = teamList[1]?.map((p: any) => p.emcee?.stage_name || p.billed_as).join(" / ") || "Team 2";
  
  const orgName = battle.event?.organization?.name || "Rap Battle Archives";
  const eventName = battle.event?.event_name || "Official Match";

  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(to bottom right, #1a1a1a, #000000)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
          color: 'white',
          position: 'relative',
          padding: 80,
        }}
      >
        <div style={{ display: 'flex', marginBottom: 20, color: '#888888', fontSize: 32, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 800 }}>
          {orgName}
        </div>
        
        <div style={{ display: 'flex', marginBottom: 60, color: '#555555', fontSize: 24, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}>
          {eventName}
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
          <div style={{ display: 'flex', flex: 1, justifyContent: 'flex-end', fontSize: 72, fontWeight: 900, textTransform: 'uppercase', textAlign: 'right', paddingRight: 40 }}>
            {team1Name}
          </div>
          
          <div style={{ display: 'flex', color: '#333333', fontSize: 48, fontStyle: 'italic', fontWeight: 900 }}>
            VS
          </div>
          
          <div style={{ display: 'flex', flex: 1, justifyContent: 'flex-start', fontSize: 72, fontWeight: 900, textTransform: 'uppercase', textAlign: 'left', paddingLeft: 40 }}>
            {team2Name}
          </div>
        </div>
        
        <div style={{ position: 'absolute', bottom: 40, display: 'flex', color: '#444444', fontSize: 20, letterSpacing: '0.2em', fontWeight: 'bold' }}>
          RAP BATTLE ARCHIVES
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
