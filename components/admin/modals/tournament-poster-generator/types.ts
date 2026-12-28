import type {
  BattleActionMode,
  ExistingBattleCandidate,
  StagedMatchup,
} from "../poster-generator/types";

export type TournamentActionMode = "create" | "link";

export interface ExistingTournamentPlacementRef {
  placement: number;
  emcee_ids: string[];
}

export interface ExistingTournamentCandidate {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  organization_id: string | null;
  series_id: string | null;
  status: "published" | "draft" | "unlisted" | null;
  has_poster: boolean;
  has_logo: boolean;
  battle_count: number;
  existing_battle_ids: string[];
  placements: ExistingTournamentPlacementRef[];
  confidence: "high" | "medium";
}

export interface StagedTournamentPlacement {
  placement: number;
  emcee_ids: string[];
  raw_names?: string[];
}

export interface StagedTournamentMatchup extends StagedMatchup {
  slot_key: string;
  round_index: number;
  match_number: number;
  bracket_side: "left" | "right" | "center";
  feeds_into_slot_key: string | null;
  event_id: string | null;
  overwrite_winner: boolean;
  is_tbd: boolean;
}

export interface PosterTournamentGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (tournamentId: string) => void;
}

export const BRACKET_STAGE_PRESETS = [
  "Round of 32",
  "Round of 16",
  "Quarterfinals",
  "Semifinals",
  "Finals",
  "3rd Place",
  "Play-in",
];

export type TournamentBattleActionMode = BattleActionMode;
export type TournamentBattleCandidate = ExistingBattleCandidate;
