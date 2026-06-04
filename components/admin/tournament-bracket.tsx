"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createBracket } from 'bracketry';

interface TournamentBracketProps {
  tournamentBattles: any[];
  onRemoveBattle: (tbId: string) => void;
  onAddSlot: () => void;
  onEditSlot: (tbId: string, stage: string, matchNumber: number | null) => void;
}

export function TournamentBracket({
  tournamentBattles,
  onRemoveBattle,
  onAddSlot,
  onEditSlot,
}: TournamentBracketProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [editSlotData, setEditSlotData] = useState<any>(null);
  const [editStage, setEditStage] = useState("");
  const [editMatchNumber, setEditMatchNumber] = useState("");
  const bracketInstanceRef = useRef<any>(null);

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
      stage.battles.forEach((b: any, index: number) => {
        let sideA = b.participants.filter((p: any) => p.teamSide === 'A');
        let sideB = b.participants.filter((p: any) => p.teamSide === 'B');
        
        if (sideA.length === 0 && sideB.length === 0 && b.participants.length > 0) {
          const mid = Math.ceil(b.participants.length / 2);
          sideA = b.participants.slice(0, mid);
          sideB = b.participants.slice(mid);
        }

        const formatTitle = (participants: any[]) => {
          if (participants.length === 0) return "TBD";
          return participants.map((p: any) => p.billedAs || p.emceeName || "Unknown").join(" & ");
        };

        const isWinner = (participants: any[]) => participants.some((p: any) => p.isWinner);

        matches.push({
          roundIndex,
          order: index,
          matchStatus: b.isEmpty ? "TBD" : undefined,
          _tb_id: b.tb_id, // Custom data for our click handler
          _stage: b.stage,
          _match_number: b.match_number,
          sides: [
            { title: formatTitle(sideA), isWinner: isWinner(sideA) },
            { title: formatTitle(sideB), isWinner: isWinner(sideB) }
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
        setEditSlotData(match);
        setEditStage(match._stage || "");
        setEditMatchNumber(match._match_number ? String(match._match_number) : "");
      },
    });
    
    bracketInstanceRef.current = bracket;

    return () => {
       if (bracketInstanceRef.current && typeof bracketInstanceRef.current.uninstall === 'function') {
           bracketInstanceRef.current.uninstall();
           bracketInstanceRef.current = null;
       }
    };
  }, [bracketData]);

  if (!bracketData) {
    return (
      <div className="py-12 text-center text-neutral-500 text-sm h-full flex flex-col items-center justify-center gap-4">
        <p>No slots or battles added to bracket yet.</p>
        <button
          onClick={onAddSlot}
          className="rounded-none bg-white text-black hover:bg-white text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 transition-all -purple-950/20"
        >
          <Plus className="w-4 h-4" />
          Add First Slot
        </button>
      </div>
    );
  }

  return (
    <>
      <style>{`
        /* Force thinner border/outline on hover */
        .bracketry-container .match-body:hover {
          border-width: 1px !important;
          box-: none !important;
        }
      `}</style>
      
      <div className="w-full h-full p-6 overflow-hidden">
        <div ref={containerRef} className="w-full h-full min-h-[600px] bracketry-container" />
      </div>

      <Dialog open={!!editSlotData} onOpenChange={(open) => !open && setEditSlotData(null)}>
        <DialogContent className="sm:max-w-[425px] bg-black border-neutral-900 z-[200]">
          <DialogHeader>
            <DialogTitle className="text-neutral-100">Edit Bracket Slot</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-neutral-400">Stage / Round</label>
              <input 
                type="text" 
                value={editStage}
                onChange={(e) => setEditStage(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-none px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
                placeholder="e.g. Quarterfinals"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-neutral-400">Match Number</label>
              <input 
                type="number" 
                value={editMatchNumber}
                onChange={(e) => setEditMatchNumber(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-800 rounded-none px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
                placeholder="e.g. 1"
              />
            </div>
            
            <div className="flex gap-2 pt-4 border-t border-neutral-900">
              <button 
                onClick={() => {
                  const mn = editMatchNumber.trim() ? parseInt(editMatchNumber, 10) : null;
                  onEditSlot(editSlotData._tb_id, editStage, isNaN(mn as number) ? null : mn);
                  setEditSlotData(null);
                }}
                className="flex-1 bg-white text-black hover:bg-white text-white rounded-none py-2 text-sm font-semibold transition-colors"
              >
                Save Changes
              </button>
              <button 
                onClick={() => {
                  if (confirm("Are you sure you want to remove this slot from the bracket?")) {
                    onRemoveBattle(editSlotData._tb_id);
                    setEditSlotData(null);
                  }
                }}
                className="px-4 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-neutral-400 rounded-none py-2 text-sm font-semibold transition-colors flex items-center justify-center"
                title="Remove Slot"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
