"use client";

import { Trophy, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import DivisionDropdown from "@/components/admin/fields/division-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import { cn } from "@/lib/utils";
import { PosterBattleParticipants } from "./poster-battle-participants";
import { StagedMatchup, TOURNAMENT_STAGE_PRESETS, slugify } from "./types";

interface PosterBattleFormProps {
  activeBattle: StagedMatchup | null;
  activeBattleIndex: number;
  matchups: StagedMatchup[];
  setMatchups: React.Dispatch<React.SetStateAction<StagedMatchup[]>>;
  isSplit: boolean;
  days: Array<{ day_label: string; date: string }>;
  singleDate: string;
  onFormatChange: (matchupId: string, newFormat: string) => void;
  isDrafting: string | null;
  onQuickCreateDraft: (
    matchupId: string,
    sideIndex: number,
    participantIndex: number,
    rawName: string
  ) => void;
  onAddPartner: (matchupId: string, sideIndex: number) => void;
  onRemoveParticipant: (
    matchupId: string,
    sideIndex: number,
    participantIndex: number
  ) => void;
  onAddSide: (matchupId: string) => void;
  onRemoveSide: (matchupId: string, sideIndex: number) => void;
  onResetDayFilter: () => void;
}

export function PosterBattleForm({
  activeBattle,
  activeBattleIndex,
  matchups,
  setMatchups,
  isSplit,
  days,
  singleDate,
  onFormatChange,
  isDrafting,
  onQuickCreateDraft,
  onAddPartner,
  onRemoveParticipant,
  onAddSide,
  onRemoveSide,
  onResetDayFilter,
}: PosterBattleFormProps) {
  if (!activeBattle) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500 space-y-3">
        <Swords size={32} className="opacity-40" />
        <p className="text-sm">No battles found for selected day filter.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetDayFilter}
          className="rounded-none border-neutral-700 text-xs"
        >
          View All Battles ({matchups.length})
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full px-6 py-6 space-y-8">
        {/* Section 1: Participants */}
        <PosterBattleParticipants
          activeBattle={activeBattle}
          activeBattleIndex={activeBattleIndex}
          matchups={matchups}
          setMatchups={setMatchups}
          isDrafting={isDrafting}
          onQuickCreateDraft={onQuickCreateDraft}
          onAddPartner={onAddPartner}
          onRemoveParticipant={onRemoveParticipant}
          onAddSide={onAddSide}
          onRemoveSide={onRemoveSide}
        />

        {/* Section 2: Event Details */}
        <section id="battle-event-details-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Event Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Scheduled Day</Label>
              {isSplit ? (
                <select
                  value={activeBattle.day_label || ""}
                  onChange={(e) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].day_label = e.target.value;
                    setMatchups(updated);
                  }}
                  className="w-full h-11 border border-neutral-800 bg-neutral-900 text-white text-sm px-3 rounded-none outline-none font-mono focus:border-purple-500/60"
                >
                  {days.map((d, di) => (
                    <option key={di} value={d.day_label}>
                      {d.day_label} {d.date ? `(${d.date})` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  value={
                    singleDate ? `Single Day (${singleDate})` : "Single Day Event"
                  }
                  disabled
                  className="h-11 border-neutral-800 bg-neutral-900 text-neutral-400 rounded-none text-sm disabled:opacity-70 cursor-not-allowed"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Division</Label>
              <DivisionDropdown
                value={activeBattle.division_id || ""}
                onValueChange={(val: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].division_id = val || null;
                  setMatchups(updated);
                }}
                placeholder="Select a Division..."
              />
            </div>
          </div>
        </section>

        {/* Section 3: Tournament Details */}
        <section id="battle-tournament-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
              <Trophy size={16} className="text-neutral-400" />
              <span>Tournament Details</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Tournament</Label>
              <TournamentDropdown
                value={activeBattle.tournament_id || ""}
                onValueChange={(tId: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].tournament_id = tId || null;
                  if (!tId) {
                    updated[activeBattleIndex].tournament_stage = null;
                  }
                  setMatchups(updated);
                }}
                placeholder="Select a Tournament..."
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="tournament_stage"
                className={cn(
                  "text-neutral-300 text-sm",
                  !activeBattle.tournament_id && "opacity-50"
                )}
              >
                Tournament Stage
              </Label>
              <Input
                id="tournament_stage"
                list={`stage-presets-${activeBattle.id}`}
                value={activeBattle.tournament_stage || ""}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].tournament_stage = e.target.value;
                  setMatchups(updated);
                }}
                disabled={!activeBattle.tournament_id}
                placeholder={
                  activeBattle.tournament_id
                    ? "e.g. Finals, Semifinals..."
                    : "Select tournament first..."
                }
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-50"
              />
              <datalist id={`stage-presets-${activeBattle.id}`}>
                {TOURNAMENT_STAGE_PRESETS.map((st) => (
                  <option key={st} value={st} />
                ))}
              </datalist>
            </div>
          </div>
        </section>

        {/* Section 4: Format & Settings */}
        <section id="battle-format-settings-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Format & Settings
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="battle_name_override" className="text-neutral-300 text-sm">
                Battle Name (Optional Override)
              </Label>
              <Input
                id="battle_name_override"
                value={activeBattle.name}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].name = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="e.g. Special Match: Emcee A vs Emcee B"
                className="h-11 border-neutral-800 bg-neutral-900 text-white text-sm focus:border-purple-500/60 rounded-none"
              />
              <p className="text-[10px] text-neutral-500 italic px-1">
                If left blank, the title will be automatically generated from
                participants (e.g. &quot;Emcee A vs Emcee B&quot;).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Match Format</Label>
              <Select
                value={activeBattle.match_format}
                onValueChange={(val) => onFormatChange(activeBattle.id, val)}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                  <SelectValue placeholder="Format" />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  <SelectItem value="1v1">1v1</SelectItem>
                  <SelectItem value="2v2">2v2</SelectItem>
                  <SelectItem value="3v3">3v3</SelectItem>
                  <SelectItem value="5v5">5v5</SelectItem>
                  <SelectItem value="3way">3-Way</SelectItem>
                  <SelectItem value="royal_rumble">Royal Rumble</SelectItem>
                  <SelectItem value="handicap">Handicap</SelectItem>
                  <SelectItem value="1v1_noshow">1v1 (No-Show)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Vocal Format</Label>
              <Select
                value={activeBattle.vocal_format}
                onValueChange={(val) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].vocal_format = val;
                  setMatchups(updated);
                }}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                  <SelectValue placeholder="Vocal Format" />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  <SelectItem value="a_cappella">A Cappella</SelectItem>
                  <SelectItem value="beat">On Beat</SelectItem>
                  <SelectItem value="written">Written</SelectItem>
                  <SelectItem value="freestyle">Freestyle</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="primary_language" className="text-neutral-300 text-sm">
                Primary Language
              </Label>
              <Input
                id="primary_language"
                value={activeBattle.primary_language || "Tagalog"}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].primary_language = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="e.g. Tagalog"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none"
              />
            </div>

            <div className="space-y-4 pt-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="is_promo"
                  checked={Boolean(activeBattle.is_promo)}
                  onCheckedChange={(checked) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].is_promo = checked;
                    setMatchups(updated);
                  }}
                  className="data-[state=checked]:bg-amber-500"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="is_promo" className="text-neutral-300 text-sm font-medium">
                    Promo Battle
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    Unjudged promo battle (does not affect win/loss stats).
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <Switch
                  id="is_tryout"
                  checked={Boolean(activeBattle.is_tryout)}
                  onCheckedChange={(checked) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].is_tryout = checked;
                    setMatchups(updated);
                  }}
                  className="data-[state=checked]:bg-amber-500"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="is_tryout" className="text-neutral-300 text-sm font-medium">
                    Tryout Battle
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    An audition battle for new emcees.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Host */}
        <section id="battle-host-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Host</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Host</Label>
              <EmceeDropdown
                value={activeBattle.host_id || ""}
                onValueChange={(val: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].host_id = val || null;
                  setMatchups(updated);
                }}
                placeholder="Select Host..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guest_host_name" className="text-neutral-300 text-sm">
                Guest Host Name
              </Label>
              <Input
                id="guest_host_name"
                value={activeBattle.guest_host_name || ""}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].guest_host_name = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="e.g. Special Guest Emcee"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none"
              />
            </div>
          </div>
        </section>

        {/* Section 6: URL Slug */}
        <section id="battle-slug-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">URL Slug</h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="battle_slug" className="text-neutral-300 text-sm">
              Battle Slug
            </Label>
            <div className="flex items-center">
              <span className="h-11 px-3 bg-neutral-950 border border-r-0 border-neutral-800 text-neutral-500 text-xs font-mono flex items-center">
                /battle/
              </span>
              <Input
                id="battle_slug"
                value={activeBattle.slug || slugify(activeBattle.name)}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].slug = slugify(e.target.value);
                  setMatchups(updated);
                }}
                placeholder="battle-slug"
                className="h-11 border-neutral-800 bg-neutral-900 text-white font-mono text-xs rounded-none"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
