"use client";

import React, { useMemo, useEffect, useRef } from "react";
import { createBracket } from 'bracketry';
import { useRouter } from "next/navigation";

interface PublicTournamentBracketProps {
  tournamentBattles: any[];
}

export function PublicTournamentBracket({
  tournamentBattles,
}: PublicTournamentBracketProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bracketInstanceRef = useRef<any>(null);
  const router = useRouter();

  const bracketData = useMemo(() => {
    if (!tournamentBattles || tournamentBattles.length === 0) return null;

    const grouped = tournamentBattles.reduce((acc: any, b: any) => {
      const s = b.stage || "Unknown";
      if (!acc[s]) acc[s] = [];
      acc[s].push(b);
      return acc;
    }, {});

    const stageList = Object.keys(grouped).map((key) => ({
      name: key,
      battles: grouped[key].sort((a: any, b: any) => (a.match_number || 0) - (b.match_number || 0)),
    }));

    // Bracketry expects rounds in order from Left to Right (Elimination -> Final)
    const sortedStages = stageList.sort((a, b) => b.battles.length - a.battles.length);

    const rounds = sortedStages.map(s => ({ name: s.name }));
    const matches: any[] = [];

    sortedStages.forEach((stage, roundIndex) => {
      stage.battles.forEach((tb: any, index: number) => {
        const b = tb.battle;
        if (!b) return;

        let sideA = b.battle_participants.filter((p: any) => p.team_side === 'A' || p.team_side === 'a');
        let sideB = b.battle_participants.filter((p: any) => p.team_side === 'B' || p.team_side === 'b');
        
        if (sideA.length === 0 && sideB.length === 0 && b.battle_participants.length > 0) {
          const mid = Math.ceil(b.battle_participants.length / 2);
          sideA = b.battle_participants.slice(0, mid);
          sideB = b.battle_participants.slice(mid);
        }

        const formatTitle = (participants: any[]) => {
          if (participants.length === 0) return "TBD";
          return participants.map((p: any) => p.billed_as || p.emcee?.stage_name || "Unknown").join(" & ");
        };

        const winnersArray = Array.isArray(b.winner) ? b.winner : (b.winner ? [b.winner] : []);
        
        const isWinner = (teamSideStr: string) => winnersArray.map((w: string) => w.toLowerCase()).includes(teamSideStr.toLowerCase());

        matches.push({
          roundIndex,
          order: index,
          matchStatus: b.status === "published" ? undefined : "TBD",
          _slug: b.slug,
          sides: [
            { title: formatTitle(sideA), isWinner: isWinner('a') },
            { title: formatTitle(sideB), isWinner: isWinner('b') }
          ]
        });
      });
    });

    return { rounds, matches };
  }, [tournamentBattles]);

  useEffect(() => {
    if (!containerRef.current || !bracketData) return;

    // Destroy previous instance if it exists
    if (bracketInstanceRef.current && typeof bracketInstanceRef.current.uninstall === 'function') {
      bracketInstanceRef.current.uninstall();
    }
    
    // Clear container
    containerRef.current.innerHTML = '';

    const bracket = createBracket(bracketData, containerRef.current, {
      rootBgColor: 'transparent',
      rootFontFamily: 'inherit',
      roundTitlesFontFamily: 'inherit',
      roundTitlesFontSize: 11,
      roundTitleColor: '#a1a1aa',
      roundTitlesBorderColor: 'transparent',
      matchTextColor: '#f4f4f5',
      matchFontSize: 12,
      connectionLinesColor: '#3f3f46',
      connectionLinesWidth: 1,
      wrapperBorderColor: 'transparent',
      highlightedPlayerTitleColor: '#ef4444',
      highlightedConnectionLinesColor: '#ef4444',
      navButtonsPosition: 'hidden',
      onMatchClick: (match: any) => {
        if (match._slug) {
          router.push(`/battle/${match._slug}`);
        }
      },
    });
    
    bracketInstanceRef.current = bracket;

    return () => {
       if (bracketInstanceRef.current && typeof bracketInstanceRef.current.uninstall === 'function') {
           bracketInstanceRef.current.uninstall();
           bracketInstanceRef.current = null;
       }
    };
  }, [bracketData, router]);

  if (!bracketData) {
    return (
      <div className="py-12 text-center text-neutral-500 text-sm h-full flex flex-col items-center justify-center gap-4">
        <p>Bracket not available.</p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .bracketry-container .match-body {
          cursor: pointer !important;
          transition: all 0.2s ease !important;
        }
        .bracketry-container .match-body:hover {
          border-width: 1px !important;
          border-color: #52525b !important;
        }
      `}</style>
      
      <div className="w-full h-full min-h-[600px] overflow-hidden">
        <div ref={containerRef} className="w-full h-full min-h-[600px] bracketry-container" />
      </div>
    </>
  );
}
