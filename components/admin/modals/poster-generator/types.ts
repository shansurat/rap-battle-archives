import type { EventOrganizerValue } from "@/components/admin/fields/organization-multi-dropdown";

export type EventActionMode = "create" | "link";
export type BattleActionMode = "create" | "link" | "skip";

export interface ExistingEventCandidate {
  id: string;
  event_name: string;
  slug: string;
  date: string | null;
  year: number | null;
  organization_id: string | null;
  organization_ids?: string[];
  organizers?: EventOrganizerValue[];
  series_id: string | null;
  parent_event_id: string | null;
  venue_name: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  google_maps_url: string | null;
  description: string | null;
  status: "published" | "draft" | "unlisted" | null;
  has_poster: boolean;
  confidence: "high" | "medium";
  child_events?: Array<{
    id: string;
    event_name: string;
    slug: string;
    date: string | null;
  }>;
}

export interface ExistingBattleCandidate {
  id: string;
  name: string | null;
  slug: string;
  event_id: string | null;
  event_name: string | null;
  event_date: string | null;
  event_year: number | null;
  match_format: string | null;
  status: string | null;
  has_poster: boolean;
  has_video: boolean;
  tournament_id: string | null;
  tournament_stage: string | null;
  match_reason:
    | "same_event"
    | "unassigned_event"
    | "same_year_lineup"
    | "rematch_lineup"
    | "slug_match";
  confidence: "high" | "medium" | "low";
}

export interface StagedParticipant {
  raw_name: string;
  emcee_id: string;
  emcee_name: string;
  is_guest?: boolean;
  guest_name?: string;
  billed_as?: string;
  representing_organization_id?: string | null;
  is_unofficial?: boolean;
  confidence: "high" | "medium" | "unmatched";
  score: number;
  suggestions: Array<{ id: string; stage_name: string; slug: string; score: number }>;
}

export interface StagedSide {
  team_side: string; // "a", "b", "c", "d", "e", "f"
  label: string;
  participants: StagedParticipant[];
}

export interface StagedBattlePoster {
  local_id: string;
  file: File;
  preview_url: string;
  is_main: boolean;
  sort_order: number;
  alt_text: string;
  caption: string;
  credit: string;
  source_url: string;
}

export interface StagedMatchup {
  id: string;
  name: string;
  slug?: string;
  status?: "published" | "draft" | "unlisted";
  match_format: string;
  vocal_format: string;
  primary_language?: string;
  day_label: string | null;
  division_id: string | null;
  tournament_id: string | null;
  tournament_stage: string | null;
  host_id: string | null;
  guest_host_name: string | null;
  winner: string[] | null;
  is_promo: boolean;
  is_tryout: boolean;
  posters?: StagedBattlePoster[];
  cover_image_file?: File | null;
  cover_image_preview_url?: string | null;
  cover_image_alt?: string;
  cover_image_caption?: string;
  cover_image_credit?: string;
  cover_image_source_url?: string;
  sides: StagedSide[];
  // Existing battle reconciliation fields
  action_mode: BattleActionMode;
  existing_battle_id: string | null;
  existing_candidates: ExistingBattleCandidate[];
  reassign_event: boolean;
}

export function getStagedBattleTitle(battle: StagedMatchup): string {
  if (battle.name?.trim()) return battle.name.trim();
  const sideNames = battle.sides
    .map((s) =>
      s.participants
        .map((p) => p.billed_as || p.emcee_name || p.guest_name || p.raw_name)
        .filter(Boolean)
        .join(" & ")
    )
    .filter(Boolean);
  return sideNames.length > 1
    ? sideNames.join(" vs ")
    : sideNames[0] || "Untitled Battle";
}

export interface StagedDayEvent {
  day_label: string; // e.g. "Day 1", "Day 2"
  existing_event_id?: string | null; // optional existing child event ID when linking a multi-day event
  custom_name?: string; // override if edited; defaults to `${eventName} (${day_label})`
  slug?: string; // defaults to slugify(`${eventName} (${day_label})`)
  is_custom_slug?: boolean;
  date: string; // YYYY-MM-DD
  year?: number | "";
  venue_name?: string;
  address?: string;
  city?: string;
  country?: string;
  google_maps_url?: string;
  description?: string;
  poster_file?: File | null;
  poster_preview_url?: string | null;
  poster_alt?: string;
  poster_caption?: string;
  poster_credit?: string;
  poster_source_url?: string;
  logo_file?: File | null;
  logo_preview_url?: string | null;
  logo_alt?: string;
  logo_caption?: string;
  logo_credit?: string;
  logo_source_url?: string;
  status?: "published" | "draft" | "unlisted";
}

export interface PosterEventGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (eventId: string) => void;
}

export type EventDetailsActiveTab = "parent" | number;

export const SIDE_ACCENTS: Record<
  string,
  { border: string; text: string; dot: string; label: string }
> = {
  a: { border: "border-blue-500", text: "text-blue-400", dot: "bg-blue-500", label: "Side A" },
  b: { border: "border-purple-500", text: "text-purple-400", dot: "bg-purple-500", label: "Side B" },
  c: { border: "border-emerald-500", text: "text-emerald-400", dot: "bg-emerald-500", label: "Side C" },
  d: { border: "border-amber-500", text: "text-amber-400", dot: "bg-amber-500", label: "Side D" },
  e: { border: "border-pink-500", text: "text-pink-400", dot: "bg-pink-500", label: "Side E" },
  f: { border: "border-cyan-500", text: "text-cyan-400", dot: "bg-cyan-500", label: "Side F" },
};

export function getSideAccent(teamSide: string) {
  const clean = teamSide.toLowerCase().trim();
  return (
    SIDE_ACCENTS[clean] || {
      border: "border-neutral-500",
      text: "text-neutral-400",
      dot: "bg-neutral-500",
      label: `Side ${teamSide.toUpperCase()}`,
    }
  );
}

export const MATCH_FORMAT_OPTIONS = [
  { value: "1v1", label: "1v1" },
  { value: "2v2", label: "2v2" },
  { value: "handicap", label: "Handicap" },
  { value: "3way", label: "3-Way" },
  { value: "royal_rumble", label: "Royal Rumble" },
  { value: "3v3", label: "3v3" },
  { value: "5v5", label: "5v5" },
];

export const VOCAL_FORMAT_OPTIONS = [
  { value: "a_cappella", label: "A Cappella" },
  { value: "beat", label: "On Beat" },
];

export const TOURNAMENT_STAGE_PRESETS = [
  "Finals",
  "Semifinals",
  "Quarterfinals",
  "Round 1",
  "Round 2",
  "Round 3",
  "Preliminaries",
  "Play-in",
];

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
