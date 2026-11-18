export type BattleFormMode = "add" | "edit";

export type BattleActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface BattlePosterFormItem {
  id?: string;
  image_id?: string;
  public_url?: string;
  file?: File;
  preview_url?: string;
  is_main: boolean;
  sort_order: number;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
  is_removed?: boolean;
}

export interface BattleFormInitialValues {
  id?: string;
  slug?: string | null;
  name?: string | null;
  event_id?: string | null;
  tournament_id?: string | null;
  division_id?: string | null;
  tournament_stage?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  host_id?: string | null;
  host?: {
    stage_name: string | null;
  } | null;
  guest_host_name?: string | null;
  status?: string;
  winner?: string[] | null;
  poster?: {
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
    public_url?: string | null;
  } | null;
  posters?: BattlePosterFormItem[];
  cover_image?: {
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
    public_url?: string | null;
  } | null;
  participants?: {
    id?: string;
    emcee_id: string;
    guest_name?: string | null;
    team_side: string;
    billed_as?: string | null;
    representing_organization_id?: string | null;
    emcee_name?: string | null;
    emcee_slug?: string | null;
    is_unofficial?: boolean;
  }[];
  youtube_parts?: {
    id?: string;
    youtube_video_id: string;
    part_index: number;
    part_label?: string | null;
    timestamp_start?: string | null;
    timestamp_end?: string | null;
    youtube_video?: {
      id: string;
      youtube_id: string;
      youtube_title: string;
      duration_seconds?: number | null;
    } | null;
  }[];
  battle_judgments?: {
    id?: string;
    judge_type: "emcee" | "guest" | "unknown" | "crowd";
    emcee_id: string;
    guest_name: string;
    voted_for_team: string;
    emcee_name?: string | null;
    sort_order?: number;
  }[];
  updated_at?: string;
}

export interface BattleFormProps {
  action: (formData: FormData) => unknown | Promise<unknown>;
  mode?: BattleFormMode;
  initialValues?: BattleFormInitialValues;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
  showParticipantsSection?: boolean;
  activeTab?: "details" | "participants" | "videos" | "judgements";
}
