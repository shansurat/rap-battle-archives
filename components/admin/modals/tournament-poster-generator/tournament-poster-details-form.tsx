"use client";

import { useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Link2, Plus, RefreshCw, Trash2, Trophy } from "lucide-react";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import TournamentSeriesDropdown from "@/components/admin/fields/tournament-series-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import EmceeChiplist from "@/components/admin/fields/emcee-chiplist";
import { AdminImageDropzone } from "@/components/admin/forms/admin-image-dropzone";
import { cn } from "@/lib/utils";
import { slugify } from "../poster-generator/types";
import type {
  ExistingTournamentCandidate,
  StagedTournamentPlacement,
  TournamentActionMode,
} from "./types";

interface TournamentPosterDetailsFormProps {
  tournamentMode: TournamentActionMode;
  onSwitchTournamentMode: (mode: TournamentActionMode) => void;
  existingTournamentId: string;
  onSelectExistingTournament: (id: string) => void;
  existingTournamentMatches: ExistingTournamentCandidate[];
  selectedExistingTournament: ExistingTournamentCandidate | null;
  replaceTournamentPoster: boolean;
  setReplaceTournamentPoster: (val: boolean) => void;
  tournamentName: string;
  setTournamentName: (val: string) => void;
  slug: string;
  setSlug: (val: string) => void;
  setIsCustomSlug: (val: boolean) => void;
  organizationId: string;
  setOrganizationId: (val: string) => void;
  seriesId: string;
  setSeriesId: (val: string) => void;
  year: number | "";
  setYear: (val: number | "") => void;
  tournamentStatus: "published" | "draft" | "unlisted";
  setTournamentStatus: (val: "published" | "draft" | "unlisted") => void;
  placements: StagedTournamentPlacement[];
  setPlacements: React.Dispatch<React.SetStateAction<StagedTournamentPlacement[]>>;
  onMarkPlacementsManuallyEdited: () => void;
  onSyncPlacementsFromFinals: () => void;
  posterPreviewUrl: string | null;
  onPosterSelect: (file: File) => void;
  onRemovePoster: () => void;
  posterAlt: string;
  setPosterAlt: (val: string) => void;
  posterCaption: string;
  setPosterCaption: (val: string) => void;
  posterCredit: string;
  setPosterCredit: (val: string) => void;
  posterSourceUrl: string;
  setPosterSourceUrl: (val: string) => void;
  logoPreviewUrl: string | null;
  onLogoSelect: (file: File) => void;
  onRemoveLogo: () => void;
  logoAlt: string;
  setLogoAlt: (val: string) => void;
  logoCaption: string;
  setLogoCaption: (val: string) => void;
  logoCredit: string;
  setLogoCredit: (val: string) => void;
  logoSourceUrl: string;
  setLogoSourceUrl: (val: string) => void;
}

const PLACEMENT_LABELS: Record<number, string> = {
  1: "1st · Champion",
  2: "2nd · Runner-Up",
  3: "3rd · Semifinalist",
  4: "4th Place",
};

export function TournamentPosterDetailsForm({
  tournamentMode,
  onSwitchTournamentMode,
  existingTournamentId,
  onSelectExistingTournament,
  existingTournamentMatches,
  selectedExistingTournament,
  replaceTournamentPoster,
  setReplaceTournamentPoster,
  tournamentName,
  setTournamentName,
  slug,
  setSlug,
  setIsCustomSlug,
  organizationId,
  setOrganizationId,
  seriesId,
  setSeriesId,
  year,
  setYear,
  tournamentStatus,
  setTournamentStatus,
  placements,
  setPlacements,
  onMarkPlacementsManuallyEdited,
  onSyncPlacementsFromFinals,
  posterPreviewUrl,
  onPosterSelect,
  onRemovePoster,
  posterAlt,
  setPosterAlt,
  posterCaption,
  setPosterCaption,
  posterCredit,
  setPosterCredit,
  posterSourceUrl,
  setPosterSourceUrl,
  logoPreviewUrl,
  onLogoSelect,
  onRemoveLogo,
  logoAlt,
  setLogoAlt,
  logoCaption,
  setLogoCaption,
  logoCredit,
  setLogoCredit,
  logoSourceUrl,
  setLogoSourceUrl,
}: TournamentPosterDetailsFormProps) {
  const [isPosterDragging, setIsPosterDragging] = useState(false);
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const [isLogoDragging, setIsLogoDragging] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddPlacementRow = () => {
    const used = new Set(placements.map((p) => p.placement));
    let nextRank = 1;
    while (used.has(nextRank)) nextRank++;
    setPlacements((prev) => [...prev, { placement: nextRank, emcee_ids: [] }]);
    onMarkPlacementsManuallyEdited();
  };

  return (
    <div className="mx-auto w-full px-6 py-5 space-y-10">
      {/* Existing Tournament Reconciliation Strip */}
      <div
        className={cn(
          "border rounded-none p-4 space-y-3 transition-colors",
          tournamentMode === "link"
            ? "border-cyan-500/35 bg-cyan-950/15"
            : "border-neutral-800 bg-neutral-900/50"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Link2
              size={14}
              className={
                tournamentMode === "link"
                  ? "text-cyan-400 shrink-0"
                  : "text-neutral-400 shrink-0"
              }
            />
            <span
              className={cn(
                "text-[10px] font-mono uppercase tracking-widest font-bold shrink-0",
                tournamentMode === "link" ? "text-cyan-300" : "text-neutral-300"
              )}
            >
              {existingTournamentMatches.length > 0
                ? "Existing Tournament Match"
                : "Tournament Target"}
            </span>
          </div>

          <div className="flex items-center border border-neutral-800 bg-black p-0.5">
            <button
              type="button"
              onClick={() => onSwitchTournamentMode("create")}
              className={cn(
                "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                tournamentMode === "create"
                  ? "bg-white text-black font-bold"
                  : "text-neutral-400 hover:text-white"
              )}
            >
              Create New
            </button>
            <button
              type="button"
              onClick={() => onSwitchTournamentMode("link")}
              className={cn(
                "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                tournamentMode === "link"
                  ? "bg-cyan-500 text-black font-bold"
                  : "text-neutral-400 hover:text-white"
              )}
            >
              Link Existing
            </button>
          </div>
        </div>

        {existingTournamentMatches.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {existingTournamentMatches.map((cand) => {
              const isSelected =
                tournamentMode === "link" && existingTournamentId === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => onSelectExistingTournament(cand.id)}
                  className={cn(
                    "px-2.5 py-1.5 text-left text-xs border rounded-none transition-colors flex items-center gap-2",
                    isSelected
                      ? "border-cyan-400 bg-cyan-500/15 text-white"
                      : "border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-neutral-600"
                  )}
                >
                  <span className="font-semibold">{cand.name}</span>
                  {cand.year && (
                    <span className="text-[10px] font-mono text-neutral-400">
                      {cand.year}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-neutral-500">
                    ({cand.battle_count} battles)
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tournamentMode === "link" && (
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Target Existing Tournament
              </Label>
              <TournamentDropdown
                value={existingTournamentId}
                onValueChange={onSelectExistingTournament}
                placeholder="Select tournament to update..."
              />
            </div>

            {selectedExistingTournament?.has_poster && (
              <div className="flex items-center justify-between gap-3 border border-neutral-800 bg-black/50 px-3 py-2">
                <div>
                  <p className="text-xs font-medium text-neutral-200">
                    Replace existing tournament poster
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Useful when uploading an updated bracket for later rounds.
                  </p>
                </div>
                <Switch
                  checked={replaceTournamentPoster}
                  onCheckedChange={setReplaceTournamentPoster}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 1: Core Tournament Details */}
      <section className="space-y-5">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">
            Tournament Details
          </h2>
          <p className="text-[11px] text-neutral-500">
            Review extracted league, series, year, and publication status.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="tp-name"
              className="text-[10px] font-mono uppercase tracking-wider text-neutral-400"
            >
              Tournament Name *
            </Label>
            <Input
              id="tp-name"
              value={tournamentName}
              onChange={(e) => setTournamentName(e.target.value)}
              disabled={tournamentMode === "link"}
              placeholder="e.g. Isabuhay 2026"
              className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="tp-slug"
              className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 flex items-center justify-between"
            >
              <span>Slug *</span>
              {tournamentMode === "create" && (
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomSlug(false);
                    setSlug(slugify(tournamentName));
                  }}
                  className="inline-flex items-center gap-1 text-[10px] text-neutral-500 hover:text-neutral-200"
                >
                  <RefreshCw size={10} />
                  Auto
                </button>
              )}
            </Label>
            <Input
              id="tp-slug"
              value={slug}
              onChange={(e) => {
                setIsCustomSlug(true);
                setSlug(e.target.value);
              }}
              disabled={tournamentMode === "link"}
              placeholder="isabuhay-2026"
              className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-200 font-mono h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
              Organization / League *
            </Label>
            <LeagueDropdown
              value={organizationId}
              onValueChange={(val) => {
                setOrganizationId(val);
                if (val !== organizationId) {
                  setSeriesId("");
                }
              }}
              placeholder="Select league..."
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
              Tournament Series (Optional)
            </Label>
            <TournamentSeriesDropdown
              value={seriesId}
              onValueChange={setSeriesId}
              leagueId={organizationId || undefined}
              disabled={!organizationId}
              placeholder={
                organizationId
                  ? "Select series (e.g. Isabuhay)"
                  : "Select a league first"
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="tp-year"
              className="text-[10px] font-mono uppercase tracking-wider text-neutral-400"
            >
              Year {seriesId ? "*" : ""}
            </Label>
            <Input
              id="tp-year"
              type="number"
              min={2000}
              max={2100}
              value={year}
              onChange={(e) => {
                const raw = e.target.value;
                setYear(raw === "" ? "" : parseInt(raw, 10) || "");
              }}
              placeholder="2026"
              className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-sm tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
              Published Status
            </Label>
            <PublishedStatusDropdown
              value={tournamentStatus}
              onValueChange={(val) => {
                if (val === "published" || val === "draft" || val === "unlisted") {
                  setTournamentStatus(val);
                }
              }}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Standings / Placements */}
      <section className="space-y-4">
        <div className="border-b border-neutral-800 pb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
              <Trophy size={15} className="text-amber-400" />
              Standings & Placements
            </h2>
            <p className="text-[11px] text-neutral-500">
              Auto-detected when Finals is decided; supports 1v1 solo and 2v2 duo winners.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSyncPlacementsFromFinals}
              className="rounded-none border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 text-[11px] h-8"
            >
              Sync from Finals
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddPlacementRow}
              className="rounded-none border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 text-[11px] h-8"
            >
              <Plus size={12} className="mr-1" />
              Add Placement
            </Button>
          </div>
        </div>

        {placements.length === 0 ? (
          <div className="border border-dashed border-neutral-800 bg-neutral-950/60 px-4 py-5 text-center text-xs text-neutral-500">
            No final placements recorded yet (ongoing tournament). Click{" "}
            <strong className="text-neutral-300">Sync from Finals</strong> once a
            Finals winner is set, or add manually.
          </div>
        ) : (
          <div className="space-y-3">
            {placements.map((entry, idx) => (
              <div
                key={`${entry.placement}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center gap-3 border border-neutral-800 bg-neutral-900/50 p-3"
              >
                <div className="flex items-center gap-2 sm:w-44 shrink-0">
                  <Input
                    type="number"
                    min={1}
                    max={64}
                    value={entry.placement}
                    onChange={(e) => {
                      const nextRank = Math.max(1, parseInt(e.target.value, 10) || 1);
                      setPlacements((prev) =>
                        prev.map((row, ri) =>
                          ri === idx ? { ...row, placement: nextRank } : row
                        )
                      );
                      onMarkPlacementsManuallyEdited();
                    }}
                    className="w-16 h-8 rounded-none bg-neutral-950 border-neutral-800 text-xs font-mono text-center"
                  />
                  <span className="text-[11px] font-mono text-neutral-400 truncate">
                    {PLACEMENT_LABELS[entry.placement] || `#${entry.placement}`}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <EmceeChiplist
                    id={`tp-placement-${idx}`}
                    values={entry.emcee_ids}
                    onValueChange={(ids) => {
                      setPlacements((prev) =>
                        prev.map((row, ri) =>
                          ri === idx ? { ...row, emcee_ids: ids } : row
                        )
                      );
                      onMarkPlacementsManuallyEdited();
                    }}
                    placeholder="Select emcee(s)..."
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPlacements((prev) => prev.filter((_, ri) => ri !== idx));
                    onMarkPlacementsManuallyEdited();
                  }}
                  className="h-8 w-8 shrink-0 flex items-center justify-center border border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-red-400 hover:border-red-800 transition-colors"
                  title="Remove placement"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Poster & Logo Assets */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">
            Bracket Poster & Logo Metadata
          </h2>
          <p className="text-[11px] text-neutral-500">
            Attribution metadata saved alongside the uploaded tournament poster and optional logo.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tournament Poster */}
          <div className="space-y-3 border border-neutral-800 bg-neutral-900/30 p-4">
            <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-300">
              Bracket Poster (2:1 / Landscape)
            </Label>
            <AdminImageDropzone
              previewUrl={posterPreviewUrl}
              inputRef={posterInputRef}
              isDragging={isPosterDragging}
              setIsDragging={setIsPosterDragging}
              onFileSelect={onPosterSelect}
              onRemove={onRemovePoster}
              aspectRatio="aspect-[2/1]"
              helperText="Drop or click to replace bracket poster"
              inputId="tp-poster-input"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[10px] font-mono uppercase text-neutral-500">
                  Credit *
                </Label>
                <Input
                  value={posterCredit}
                  onChange={(e) => setPosterCredit(e.target.value)}
                  placeholder="FlipTop Battle League"
                  className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-mono uppercase text-neutral-500">
                  Source URL *
                </Label>
                <Input
                  value={posterSourceUrl}
                  onChange={(e) => setPosterSourceUrl(e.target.value)}
                  placeholder="https://facebook.com/..."
                  className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-mono uppercase text-neutral-500">
                  Alt Text
                </Label>
                <Input
                  value={posterAlt}
                  onChange={(e) => setPosterAlt(e.target.value)}
                  className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-mono uppercase text-neutral-500">
                  Caption
                </Label>
                <Input
                  value={posterCaption}
                  onChange={(e) => setPosterCaption(e.target.value)}
                  className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                />
              </div>
            </div>
          </div>

          {/* Optional Tournament Logo */}
          <div className="space-y-3 border border-neutral-800 bg-neutral-900/30 p-4">
            <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-300">
              Tournament Logo (Optional)
            </Label>
            <AdminImageDropzone
              previewUrl={logoPreviewUrl}
              inputRef={logoInputRef}
              isDragging={isLogoDragging}
              setIsDragging={setIsLogoDragging}
              onFileSelect={onLogoSelect}
              onRemove={onRemoveLogo}
              aspectRatio="aspect-[2/1]"
              helperText="Drop or click to upload optional tournament logo"
              inputId="tp-logo-input"
            />
            {logoPreviewUrl && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[10px] font-mono uppercase text-neutral-500">
                    Logo Credit *
                  </Label>
                  <Input
                    value={logoCredit}
                    onChange={(e) => setLogoCredit(e.target.value)}
                    className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-mono uppercase text-neutral-500">
                    Logo Source URL *
                  </Label>
                  <Input
                    value={logoSourceUrl}
                    onChange={(e) => setLogoSourceUrl(e.target.value)}
                    className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-mono uppercase text-neutral-500">
                    Logo Alt Text
                  </Label>
                  <Input
                    value={logoAlt}
                    onChange={(e) => setLogoAlt(e.target.value)}
                    className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-mono uppercase text-neutral-500">
                    Logo Caption
                  </Label>
                  <Input
                    value={logoCaption}
                    onChange={(e) => setLogoCaption(e.target.value)}
                    className="rounded-none bg-neutral-950 border-neutral-800 text-xs h-8"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
