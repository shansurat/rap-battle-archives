"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { Layout, Trash2 } from "@/components/ui/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createBracket } from 'bracketry';

interface TournamentBracketProps {
  tournamentBattles: any[];
  onRemoveBattle: (tbId: string) => void;
  onEditSlot: (tbId: string, stage: string, matchNumber: number | null) => void;
  viewMode: "standard" | "split";
}

function computeBracketData(tournamentBattles: any[]) {
  if (!tournamentBattles || tournamentBattles.length === 0) return null;

  // 1. Build adjacency lists
  const childrenByParent = new Map<string, any[]>();
  const battleByTbId = new Map<string, any>();

  tournamentBattles.forEach(b => {
    if (b.tb_id) battleByTbId.set(b.tb_id, b);
    if (!b.next_match_id) return;
    if (!childrenByParent.has(b.next_match_id)) childrenByParent.set(b.next_match_id, []);
    childrenByParent.get(b.next_match_id)!.push(b);
  });

  // 2. Identify roots
  // A node is a root if it has no parent, or if its parent is not included in this dataset (e.g. for sub-trees)
  const roots = tournamentBattles.filter(b => b.tb_id && (!b.next_match_id || !battleByTbId.has(b.next_match_id)));

  // 3. Compute sort values bottom-up (Bubble Up algorithm)
  const sortValueCache = new Map<string, number>();

  function getSortValue(tb_id: string): number {
    if (sortValueCache.has(tb_id)) return sortValueCache.get(tb_id)!;

    const node = battleByTbId.get(tb_id);
    if (!node) return 999999;

    // If user explicitly set a match number, that is the primary sort value!
    if (node.match_number !== null && node.match_number !== undefined) {
      sortValueCache.set(tb_id, node.match_number);
      return node.match_number;
    }

    const children = childrenByParent.get(tb_id) || [];
    if (children.length === 0) {
      // No children, no match number. Fallback to a large number so numbered items come first.
      return 999999;
    }

    // Inherit the minimum sort value from children
    const childValues = children.map(c => getSortValue(c.tb_id));
    const minChildValue = Math.min(...childValues);

    sortValueCache.set(tb_id, minChildValue);
    return minChildValue;
  }

  function sortNodes(a: any, b: any) {
    const valA = getSortValue(a.tb_id);
    const valB = getSortValue(b.tb_id);
    if (valA !== valB) return valA - valB;
    // Tie-breaker
    return (a.tb_id || "").localeCompare(b.tb_id || "");
  }

  // Sort roots by bubbled up sort values
  roots.sort(sortNodes);

  // 4. Assign computed_match_number
  function assignComputedMatchNumber(node: any, pos: number) {
    node.computed_match_number = pos;
    const children = childrenByParent.get(node.tb_id) || [];

    // Sort children by bubbled up sort values
    children.sort(sortNodes);

    if (children[0]) assignComputedMatchNumber(children[0], pos * 2 - 1);
    if (children[1]) assignComputedMatchNumber(children[1], pos * 2);
  }

  roots.forEach((root, idx) => assignComputedMatchNumber(root, idx + 1));

  // 4. Compute Topological Depth
  const depthMap = new Map<string, number>();

  function getDepth(tb_id: string): number {
    if (depthMap.has(tb_id)) return depthMap.get(tb_id)!;

    const node = battleByTbId.get(tb_id);
    if (!node || !node.next_match_id) {
      depthMap.set(tb_id, 0);
      return 0;
    }

    const nextDepth = getDepth(node.next_match_id);
    const depth = nextDepth + 1;
    depthMap.set(tb_id, depth);
    return depth;
  }

  tournamentBattles.forEach(b => {
    if (b.tb_id && b.stage !== "Unlinked") {
      getDepth(b.tb_id);
    }
  });

  const maxDepth = Math.max(0, ...Array.from(depthMap.values()));

  // 5. Group by topological round index
  const grouped = tournamentBattles.reduce((acc: any, b: any) => {
    if (b.stage === "Unlinked" || !b.tb_id) return acc;
    const d = getDepth(b.tb_id);
    const roundIdx = maxDepth - d; // Leftmost round is 0

    if (!acc[roundIdx]) acc[roundIdx] = [];
    acc[roundIdx].push(b);
    return acc;
  }, {});

  const stageList = Object.keys(grouped).map((key) => {
    const battles = grouped[key];
    // Find the most common stage name in this group
    const nameCounts = battles.reduce((counts: any, b: any) => {
      const n = b.stage || "Unknown";
      counts[n] = (counts[n] || 0) + 1;
      return counts;
    }, {});

    let bestName = "Unknown";
    let maxCount = 0;
    for (const [name, count] of Object.entries(nameCounts)) {
      if ((count as number) > maxCount) {
        maxCount = count as number;
        bestName = name;
      }
    }

    return {
      roundIdx: parseInt(key),
      name: bestName,
      battles: battles.sort((a: any, b: any) => (a.computed_match_number || a.match_number || 0) - (b.computed_match_number || b.match_number || 0)),
    };
  });

  // Sort stages purely by roundIdx
  const sortedStages = stageList.sort((a, b) => a.roundIdx - b.roundIdx);

  const rounds = sortedStages.map(s => ({ name: s.name }));
  const matches: any[] = [];

  sortedStages.forEach((stage, roundIndex) => {
    // Pad the array with empty battles up to the maximum match_number
    // This ensures that the array index exactly matches (match_number - 1)
    // which is required for bracketry's Math.floor(index / 2) line drawing logic.
    const expectedSize = Math.max(1, ...stage.battles.map((b: any) => b.computed_match_number || b.match_number || 0));
    const paddedBattles = [];
    for (let i = 1; i <= expectedSize; i++) {
      const existing = stage.battles.find((b: any) => (b.computed_match_number || b.match_number) === i);
      paddedBattles.push(existing || { isEmpty: true, stage: stage.name, computed_match_number: i, participants: [] });
    }

    paddedBattles.forEach((b: any, index: number) => {
      let sideA = b.participants?.filter((p: any) => p.teamSide === 'A') || [];
      let sideB = b.participants?.filter((p: any) => p.teamSide === 'B') || [];

      if (sideA.length === 0 && sideB.length === 0 && b.participants && b.participants.length > 0) {
        const mid = Math.ceil(b.participants.length / 2);
        sideA = b.participants.slice(0, mid);
        sideB = b.participants.slice(mid);
      }

      // --- DYNAMIC PARTICIPANT ALIGNMENT ---
      // Ensure that the participant in sideA (top slot) visually corresponds to the top feeder match,
      // so that the lines never cross in the bracket visualizer.
      if (b.tb_id) {
        const children = childrenByParent.get(b.tb_id) || [];
        children.sort(sortNodes); // Ensure they are sorted by bubble-up order

        if (children.length > 0) {
          const topFeeder = children[0];
          const topFeederNames = (topFeeder.participants || []).map((p: any) => p.billedAs || p.emceeName);

          const sideBCameFromTop = sideB.some((p: any) => topFeederNames.includes(p.billedAs || p.emceeName));
          const sideACameFromTop = sideA.some((p: any) => topFeederNames.includes(p.billedAs || p.emceeName));

          // If sideB (bottom slot) came from the top feeder, but sideA didn't, swap them!
          if (sideBCameFromTop && !sideACameFromTop) {
            const temp = sideA;
            sideA = sideB;
            sideB = temp;
          }
        }
      }

      const formatTitle = (participants: any[]) => {
        if (!participants || participants.length === 0) return "TBD";
        return participants.map((p: any) => p.billedAs || p.emceeName || "Unknown").join(" / ");
      };

      const isWinner = (participants: any[]) => participants && participants.some((p: any) => p.isWinner);

      const battleHasVotes = b.participants?.some((p: any) => (p.judgeVotes || 0) > 0);

      matches.push({
        roundIndex,
        order: index,
        matchStatus: b.isEmpty ? "TBD" : undefined,
        _tb_id: b.tb_id, // Custom data for our click handler
        _stage: b.stage,
        _match_number: b.match_number,
        sides: [
          { 
            title: formatTitle(sideA), 
            isWinner: isWinner(sideA),
            ...(battleHasVotes && { scores: [{ mainScore: sideA[0]?.judgeVotes || 0 }] })
          },
          { 
            title: formatTitle(sideB), 
            isWinner: isWinner(sideB),
            ...(battleHasVotes && { scores: [{ mainScore: sideB[0]?.judgeVotes || 0 }] })
          }
        ]
      });
    });
  });

  return { rounds, matches };
}

export function TournamentBracket({
  tournamentBattles,
  onRemoveBattle,
  onEditSlot,
  viewMode
}: TournamentBracketProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leftContainerRef = useRef<HTMLDivElement>(null);
  const rightContainerRef = useRef<HTMLDivElement>(null);

  const [editSlotData, setEditSlotData] = useState<any>(null);
  const [editStage, setEditStage] = useState("");
  const [editMatchNumber, setEditMatchNumber] = useState("");
  const bracketInstanceRef = useRef<any>(null);
  const leftBracketInstanceRef = useRef<any>(null);
  const rightBracketInstanceRef = useRef<any>(null);

  const bracketData = useMemo(() => {
    return computeBracketData(tournamentBattles);
  }, [tournamentBattles]);

  const splitData = useMemo(() => {
    if (viewMode !== "split" || !tournamentBattles || tournamentBattles.length === 0) return null;

    const cloneData = (data: any[]) => JSON.parse(JSON.stringify(data));

    // 1. Build adjacency for linked battles only
    const childrenByParent = new Map<string, any[]>();
    const battleByTbId = new Map<string, any>();

    const linkedBattles = tournamentBattles.filter(b => b.stage !== "Unlinked");

    linkedBattles.forEach(b => {
      if (b.tb_id) battleByTbId.set(b.tb_id, b);
      if (!b.next_match_id) return;
      if (!childrenByParent.has(b.next_match_id)) childrenByParent.set(b.next_match_id, []);
      childrenByParent.get(b.next_match_id)!.push(b);
    });

    let potentialRoots = linkedBattles.filter(b => !b.next_match_id && b.tb_id);

    // Fallback if no linked roots
    if (potentialRoots.length === 0) {
      potentialRoots = tournamentBattles.filter(b => !b.next_match_id && b.tb_id);
    }

    // Find the true center match (the one with the largest subtree)
    let centerMatch: any = null;
    let maxSubtreeSize = -1;

    potentialRoots.forEach(root => {
      const size = getSubtree([root]).length;
      if (size > maxSubtreeSize) {
        maxSubtreeSize = size;
        centerMatch = root;
      }
    });

    let leftRoots: any[] = [];
    let rightRoots: any[] = [];

    if (centerMatch) {
      const children = childrenByParent.get(centerMatch.tb_id) || [];
      children.sort((a, b) => (a.match_number || 999) - (b.match_number || 999));

      if (children.length >= 1) leftRoots.push(children[0]);
      if (children.length >= 2) rightRoots.push(children[1]);
      for (let i = 2; i < children.length; i++) {
        if (i % 2 === 0) leftRoots.push(children[i]);
        else rightRoots.push(children[i]);
      }
    }

    function getSubtree(startRoots: any[]) {
      const result = new Set<any>();
      function traverse(node: any) {
        if (!node) return;
        result.add(node);
        const children = childrenByParent.get(node.tb_id) || [];
        children.forEach(traverse);
      }
      startRoots.forEach(traverse);
      return Array.from(result);
    }

    const leftBattles = getSubtree(leftRoots);
    const rightBattles = getSubtree(rightRoots);

    return {
      leftData: computeBracketData(cloneData(leftBattles)) || { rounds: [], matches: [] },
      rightData: computeBracketData(cloneData(rightBattles)) || { rounds: [], matches: [] },
      centerMatch,
    };
  }, [tournamentBattles, viewMode]);

  const options = useMemo(() => ({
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
    highlightedPlayerTitleColor: '#a855f7',
    highlightedConnectionLinesColor: '#a855f7',
    navButtonsPosition: 'hidden' as any,
    onMatchClick: (match: any) => {
      setEditSlotData(match);
      setEditStage(match._stage || "");
      setEditMatchNumber(match._match_number ? String(match._match_number) : "");
    },
  }), []);

  useEffect(() => {
    if (viewMode === "standard" && containerRef.current && bracketData) {
      if (bracketInstanceRef.current && typeof bracketInstanceRef.current.uninstall === 'function') {
        bracketInstanceRef.current.uninstall();
      }
      containerRef.current.innerHTML = '';
      bracketInstanceRef.current = createBracket(bracketData, containerRef.current, options);
    }
  }, [bracketData, viewMode, options]);

  useEffect(() => {
    if (viewMode === "split" && leftContainerRef.current && rightContainerRef.current && splitData) {
      if (leftBracketInstanceRef.current && typeof leftBracketInstanceRef.current.uninstall === 'function') {
        leftBracketInstanceRef.current.uninstall();
      }
      if (rightBracketInstanceRef.current && typeof rightBracketInstanceRef.current.uninstall === 'function') {
        rightBracketInstanceRef.current.uninstall();
      }
      leftContainerRef.current.innerHTML = '';
      rightContainerRef.current.innerHTML = '';

      leftBracketInstanceRef.current = createBracket(splitData.leftData, leftContainerRef.current, options);
      rightBracketInstanceRef.current = createBracket(splitData.rightData, rightContainerRef.current, options);
    }
  }, [splitData, viewMode, options]);

  if (!bracketData) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-neutral-500">
        <Layout className="w-12 h-12 mb-4 opacity-20" />
        <p>No battles linked to this tournament yet.</p>
        <p className="text-sm mt-2">Link battles in the Battles tab, then click Generate Bracket.</p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .bracketry-container .match-body:hover {
          border-width: 1px !important;
          box-shadow: none !important;
        }
        .bracket-rtl {
          transform: scaleX(-1);
        }
        .bracket-rtl .player-title,
        .bracket-rtl .match-status,
        .bracket-rtl .side-scores,
        .bracket-rtl .round-title {
          transform: scaleX(-1);
        }
        .bracket-rtl .player-wrapper .player-title {
          text-align: right !important;
          padding-right: 0 !important;
        }
        .bracketry-container .winner-mark,
        .bracket-root .winner-mark {
          display: none !important;
        }
      `}</style>

      <div className="w-full h-full overflow-hidden relative">
        {viewMode === "standard" && (
          <div className="w-full h-full p-4 overflow-auto">
            <div ref={containerRef} className="min-w-max min-h-[600px] bracketry-container" />
          </div>
        )}

        {viewMode === "split" && (
          <div className="w-full h-full min-h-[600px] overflow-auto pt-8 pb-12 px-4">
            <div className="flex min-w-max items-stretch justify-center h-full">
              <div className="flex-none overflow-visible">
                <div ref={leftContainerRef} className="h-full bracketry-container" />
              </div>

              <div className="w-64 shrink-0 bracket-root !border-none !bg-transparent relative z-10 px-4" style={{ minWidth: 0, minHeight: 0, height: '100%' }}>
                {/* Simulated Round Title Area */}
                <div className="round-titles-grid-item flex justify-center items-end w-full" style={{ gridColumn: '1 / -1', gridRow: 2, borderColor: 'transparent', paddingBottom: '1px' }}>
                  <div className="round-title text-center font-bold" style={{ fontFamily: 'inherit', color: '#a855f7', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', padding: '8px 20px' }}>
                    {splitData?.centerMatch?.stage || "Finals"}
                  </div>
                </div>

                {/* Matches Positioner Area */}
                <div className="matches-scroller" style={{ gridColumn: '1 / -1', gridRow: 4, overflow: 'visible', display: 'flex', flexDirection: 'column' }}>
                  <div className="matches-positioner" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {(() => {
                      if (!splitData?.centerMatch) {
                        return <div className="text-4xl font-black italic text-neutral-800 tracking-tighter">VS</div>;
                      }

                      const parts = splitData.centerMatch.participants || [];
                      const sideA = parts.filter((p: any) => p.teamSide === 'A');
                      const sideB = parts.filter((p: any) => p.teamSide === 'B');

                      // Fallback for unassigned teams
                      if (sideA.length === 0 && sideB.length === 0 && parts.length > 0) {
                        const mid = Math.ceil(parts.length / 2);
                        sideA.push(...parts.slice(0, mid));
                        sideB.push(...parts.slice(mid));
                      }

                      const isWinnerA = sideA.some((p: any) => p.isWinner);
                      const isWinnerB = sideB.some((p: any) => p.isWinner);

                      const battleHasVotes = parts.some((p: any) => (p.judgeVotes || 0) > 0);

                      return (
                        <div className="rounded-lg p-5 w-full shadow-2xl relative">
                          <div className="absolute top-1/2 -translate-y-1/2 -left-4 w-4 h-px bg-neutral-600"></div>
                          <div className="absolute top-1/2 -translate-y-1/2 -right-4 w-4 h-px bg-neutral-600"></div>

                          <div className="space-y-4">
                            {sideA.length > 0 || sideB.length > 0 ? (
                              <>
                                <div className="flex flex-col items-center gap-1">
                                  <div className={`text-base font-black text-center tracking-tight leading-tight ${isWinnerA ? 'text-[#a855f7]' : 'text-white'}`}>
                                    {sideA.length > 0 ? sideA.map((p: any) => p.billedAs || p.emceeName || "TBD").join(" / ") : "TBD"}
                                  </div>
                                  {battleHasVotes && (
                                    <span className="text-[10px] text-neutral-500 font-medium leading-none text-center">
                                      {sideA[0]?.judgeVotes === 1 ? '1 vote' : `${sideA[0]?.judgeVotes || 0} votes`}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-neutral-700 text-center font-mono italic my-1">VS</div>
                                <div className="flex flex-col items-center gap-1">
                                  {battleHasVotes && (
                                    <span className="text-[10px] text-neutral-500 font-medium leading-none text-center">
                                      {sideB[0]?.judgeVotes === 1 ? '1 vote' : `${sideB[0]?.judgeVotes || 0} votes`}
                                    </span>
                                  )}
                                  <div className={`text-base font-black text-center tracking-tight leading-tight ${isWinnerB ? 'text-[#a855f7]' : 'text-white'}`}>
                                    {sideB.length > 0 ? sideB.map((p: any) => p.billedAs || p.emceeName || "TBD").join(" / ") : "TBD"}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-base font-black text-center text-neutral-500">TBD</div>
                                <div className="text-[10px] text-neutral-700 text-center font-mono italic">VS</div>
                                <div className="text-base font-black text-center text-neutral-500">TBD</div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="flex-none overflow-visible">
                <div ref={rightContainerRef} className="h-full bracketry-container bracket-rtl" />
              </div>
            </div>
          </div>
        )}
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
                  if (!editSlotData) return;
                  const mn = editMatchNumber.trim() ? parseInt(editMatchNumber, 10) : null;
                  onEditSlot(editSlotData._tb_id, editStage, isNaN(mn as number) ? null : mn);
                  setEditSlotData(null);
                }}
                className="flex-1 bg-white text-black hover:bg-neutral-200 rounded-none py-2 text-sm font-semibold transition-colors"
              >
                Save Changes
              </button>
              {editSlotData?._tb_id && (
                <button
                  onClick={() => {
                    if (!editSlotData) return;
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
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
