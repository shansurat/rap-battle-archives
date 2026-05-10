"use client";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { format } from "date-fns";
import {
  createEmceeAction,
  updateEmceeAction,
  updateEmceeCrewsAction,
} from "./actions";
import EmceeForm from "@/components/admin/forms/emcee-form";
import CrewDropdown from "@/components/admin/fields/crew-dropdown";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  FileText,
  User,
  Users,
  Swords,
} from "lucide-react";
import Image from "next/image";

type EmceeRow = {
  id: string;
  slug: string | null;
  avatar: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  stage_name: string | null;
  real_name: string | null;
  aliases: string | null;
  has_avatar: boolean;
  gender_identity: string | null;
  birthdate: string | null;
  death_date: string | null;
  debut_year: number | null;
  bio_markdown: string | null;
  hometown: string | null;
  crews?: {
    crew_id: string;
    is_active_member: boolean;
    crew_name?: string | null;
    crew_slug?: string | null;
    crew_logo_url?: string | null;
  }[];
  socials?: { platform_name: string; url: string }[];
  status: string;
  created_at?: string;
  updated_at?: string;
};

const emceeSelectQuery = `
      id, slug, avatar_id, stage_name, real_name, aliases, gender_identity, birthdate, death_date, debut_year, bio_markdown, hometown, status, created_at, updated_at,
      avatar_image:avatar_id (id, public_url, alt_text, caption, credit, source_url),
      emcee_crews (
        crew_id,
        is_active_member,
        crew:crew_id (
          id,
          name,
          slug,
          logo_image:logo_id (public_url)
        )
      ),
      emcee_socials (platform_name, url)
    `;

function mapEmceeRow(row: any): EmceeRow {
  return {
    ...row,
    avatar: row.avatar_image
      ? {
        id: row.avatar_image.id,
        public_url: `${row.avatar_image.public_url}?t=${new Date(row.updated_at || Date.now()).getTime()}`,
        alt_text: row.avatar_image.alt_text || undefined,
        caption: row.avatar_image.caption || undefined,
        credit: row.avatar_image.credit || undefined,
        source_url: row.avatar_image.source_url || undefined,
      }
      : null,
    aliases: Array.isArray(row.aliases)
      ? row.aliases.join(", ")
      : row.aliases || "",
    has_avatar: Boolean(row.avatar_image?.public_url),
    crews: (row.emcee_crews || []).map((crewLink: any) => ({
      crew_id: crewLink.crew_id,
      is_active_member: !!crewLink.is_active_member,
      crew_name: crewLink.crew?.name || null,
      crew_slug: crewLink.crew?.slug || null,
      crew_logo_url: crewLink.crew?.logo_image?.public_url || null,
    })),
    socials: row.emcee_socials || [],
  };
}

export default function EmceesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"add" | "edit">("add");
  const [addAvatarPreview, setAddAvatarPreview] = useState<string | null>(null);
  const [editAvatarPreview, setEditAvatarPreview] = useState<string | null>(
    null,
  );
  const [addStageName, setAddStageName] = useState<string>("");
  const [editStageName, setEditStageName] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"details" | "crews" | "battles">(
    "details",
  );
  const [editEmcee, setEditEmcee] = useState<EmceeRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editCrewLinks, setEditCrewLinks] = useState<EmceeRow["crews"]>([]);
  const [isSavingCrews, setIsSavingCrews] = useState(false);
  const [crewsError, setCrewsError] = useState<string | null>(null);

  const { data: emceeBattles, isLoading: loadingBattles } = useSWR(
    editEmcee && activeTab === "battles"
      ? ["emcee_battles", editEmcee.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("battle_participants")
        .select(`
          battle:battles(
            id,
            slug,
            status,
            battle_format,
            event:events(
              event_name, 
              date,
              organization:organizations(id, name)
            ),
            tournament:tournaments(
              name,
              organization:organizations(id, name)
            ),
            battle_participants(
              billed_as,
              team_side,
              is_winner,
              emcee:emcees(stage_name, real_name)
            ),
            battle_tags(
              tag:tags(name)
            ),
            battle_youtube_parts(
              part_index,
              youtube_video:youtube_videos(youtube_id)
            )
          )
        `)
        .eq("emcee_id", id);

      if (error) {
        console.error("Error fetching emcee battles:", error);
        throw error;
      }

      if (!data) return [];

      return data.map((participation: any) => {
        const battle = participation.battle;
        if (!battle) return null;

        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video)
          : null;

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
              .split("-")
              .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")
            : "Untitled Battle",
          status: battle.status,
          event_date: battle.event?.date || null,
          event_name: battle.event?.event_name || null,
          tournament_name: battle.tournament?.name || null,
          league_name: battle.event?.organization?.name || battle.tournament?.organization?.name || null,
          league_id: battle.event?.organization?.id || battle.tournament?.organization?.id || null,
          youtube_id: primaryVideo?.youtube_id || null,
          battle_format: battle.battle_format,
          battle_tags: (battle.battle_tags || []).map((bt: any) => bt.tag?.name).filter(Boolean),
          is_winner: !!battle.battle_participants?.find((p: any) => p.is_winner),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown",
            teamSide: p.team_side || null,
            isWinner: !!p.is_winner,
          })),
        };
      }).filter(Boolean);
    },
  );
  const openEditSheet = (emcee: EmceeRow) => {
    setSheetMode("edit");
    setSheetOpen(true);
    setEditEmcee(emcee);
    setActiveTab("details");
    setEditError(null);
    setCrewsError(null);
    setEditCrewLinks(emcee.crews || []);
  };

  const openAddSheet = () => {
    setSheetMode("add");
    setSheetOpen(true);
    setCreateError(null);
    setEditError(null);
    setEditEmcee(null);
    setEditAvatarPreview(null);
    setEditStageName("");
    setEditCrewLinks([]);
    setCrewsError(null);
  };

  const saveCrewLinks = async () => {
    if (!editEmcee) {
      return;
    }

    setIsSavingCrews(true);
    setCrewsError(null);

    const formData = new FormData();
    formData.set("emcee_id", editEmcee.id);
    formData.set(
      "crews_json",
      JSON.stringify(
        (editCrewLinks || []).map((crew) => ({
          crew_id: crew.crew_id,
          is_active_member: !!crew.is_active_member,
        })),
      ),
    );

    try {
      const result = await updateEmceeCrewsAction(formData);
      if (!result.ok) {
        setCrewsError(result.error || "Unable to update crew memberships.");
        return;
      }

      const refreshedEmcees = await mutate();
      const updatedEmcee = refreshedEmcees?.find(
        (item) => item.id === editEmcee.id,
      );
      if (updatedEmcee) {
        setEditEmcee(updatedEmcee);
        setEditCrewLinks(updatedEmcee.crews || []);
      }
    } catch (err) {
      setCrewsError(
        err instanceof Error
          ? err.message
          : "Unable to update crew memberships.",
      );
    } finally {
      setIsSavingCrews(false);
    }
  };

  const updateEmcee = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const emcee_id = String(
        formData.get("emcee_id") || editEmcee?.id || "",
      ).trim();
      formData.set("emcee_id", emcee_id);

      const result = await updateEmceeAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update emcee.");
        return result;
      }

      const refreshedEmcees = await mutate();
      const updatedEmcee = refreshedEmcees?.find(
        (item) => item.id === emcee_id,
      );
      if (updatedEmcee) {
        setEditEmcee(updatedEmcee);
      }
      return result;
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update emcee.",
      );
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Unable to update emcee.",
      };
    } finally {
      setIsEditing(false);
    }
  };
  const sortColumns: Array<{ label: string; value: keyof EmceeRow }> = [
    { label: "Stage Name", value: "stage_name" },
    { label: "Slug", value: "slug" },
    { label: "Real Name", value: "real_name" },
    { label: "Has Avatar", value: "has_avatar" },
    { label: "Birthdate", value: "birthdate" },
    { label: "Death Date", value: "death_date" },
    { label: "Debut Year", value: "debut_year" },
    { label: "Gender Identity", value: "gender_identity" },
    { label: "Hometown", value: "hometown" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof EmceeRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchEmcees = async (): Promise<EmceeRow[]> => {
    const supabase = createClient();
    let allData: any[] = [];
    const PAGE_SIZE = 1000;
    let from = 0;
    let to = PAGE_SIZE - 1;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("emcees")
        .select(emceeSelectQuery)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        throw new Error(error.message || "Unable to fetch emcees.");
      }

      if (data && data.length > 0) {
        allData = [...allData, ...data];
        if (data.length < PAGE_SIZE) {
          hasMore = false;
        } else {
          from += PAGE_SIZE;
          to += PAGE_SIZE;
        }
      } else {
        hasMore = false;
      }
    }

    return allData.map(mapEmceeRow);
  };

  const fetchEmceeById = async (id: string): Promise<EmceeRow | null> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("emcees")
      .select(emceeSelectQuery)
      .eq("id", id)
      .single();

    if (error || !data) {
      return null;
    }

    return mapEmceeRow(data);
  };

  const {
    data: emcees = [],
    error,
    isLoading,
    mutate,
  } = useSWR<EmceeRow[], Error>("admin-emcees", fetchEmcees, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createEmcee = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createEmceeAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create emcee.");
        return result;
      }

      const createdEmceeId = result.id;
      if (createdEmceeId) {
        const createdEmcee = await fetchEmceeById(createdEmceeId);
        if (createdEmcee) {
          setEditEmcee(createdEmcee);
          setEditAvatarPreview(createdEmcee.avatar?.public_url || null);
          setEditStageName(createdEmcee.stage_name || "");
          setSheetMode("edit");
          setActiveTab("details");
          await mutate();
          return result;
        }
      }

      await mutate();
      return result;
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create emcee.",
      );
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Unable to create emcee.",
      };
    } finally {
      setIsCreating(false);
    }
  };

  const handleHeaderSort = (column: keyof EmceeRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }

    setSortDropdownOpen(false);
    setPage(1);
  };

  const handleHeaderSortKeyDown = (
    event: React.KeyboardEvent<HTMLTableCellElement>,
    column: keyof EmceeRow,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const renderSortIndicator = (column: keyof EmceeRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  const renderColumnLabelColor = (column: keyof EmceeRow) => {
    if (sortBy == column) return "text-red-400";
  };

  const getStageNameInitial = (stageName: string | null) => {
    const trimmed = stageName?.trim();
    return trimmed && trimmed.length > 0
      ? trimmed.charAt(0).toUpperCase()
      : "?";
  };

  const getFallbackAvatarColor = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue} 58% 38%)`;
  };

  useEffect(() => {
    if (sheetOpen && sheetMode === "add") {
      setCreateError(null);
    }
  }, [sheetOpen, sheetMode]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  useEffect(() => {
    if (!sortDropdownOpen) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setSortDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [sortDropdownOpen]);

  // Live filter and sort logic
  let filteredEmcees =
    filter.trim() === ""
      ? emcees
      : emcees.filter((emcee) => {
        const q = filter.toLowerCase();
        return (
          (emcee.stage_name && emcee.stage_name.toLowerCase().includes(q)) ||
          (emcee.real_name && emcee.real_name.toLowerCase().includes(q)) ||
          (typeof emcee.aliases === "string" &&
            emcee.aliases.toLowerCase().includes(q)) ||
          (Array.isArray(emcee.aliases) &&
            emcee.aliases.some((alias) => alias.toLowerCase().includes(q)))
        );
      });
  filteredEmcees = [...filteredEmcees].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });
  const totalPages = filteredEmcees.length
    ? Math.ceil(filteredEmcees.length / pageSize)
    : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedEmcees = filteredEmcees.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading emcees: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded border border-zinc-700 bg-zinc-900 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-zinc-800"
          onClick={() => setSortDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-xs border ${sortAsc ? "bg-zinc-800 border-zinc-700" : "bg-zinc-900 text-zinc-400 border-zinc-700"}`}
            >
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${sortBy === opt.value ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-200"}`}
                onClick={() => {
                  setSortBy(opt.value);
                  setSortDropdownOpen(false);
                  setPage(1);
                }}
                type="button"
              >
                {opt.label}
              </button>
            ))}
            <div className="border-t border-zinc-800 mt-1 flex items-center justify-between px-3 py-2">
              <span className="text-xs text-zinc-400">Sort direction</span>
              <button
                className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${sortAsc ? "bg-zinc-800 text-zinc-200" : "bg-zinc-900 text-zinc-400"}`}
                onClick={() => {
                  setSortAsc((a) => !a);
                  setPage(1);
                }}
                aria-label="Toggle sort direction"
                type="button"
              >
                {sortAsc ? "Asc" : "Desc"}
              </button>
            </div>
          </div>
        )}
      </div>
      <input
        type="text"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
        placeholder="Filter emcees..."
        className="rounded border border-zinc-700 bg-zinc-900 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter emcees"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Emcee
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 min-w-[180px] w-[180px] text-xs border-r border-zinc-600/50">
                    Stage Name
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] text-xs border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] border-r border-zinc-600/50">
                    Real Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[110px] w-[110px] text-xs border-r border-zinc-600/50">
                    Has Avatar
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Gender Identity
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Birthdate
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Death Date
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] border-r border-zinc-600/50">
                    Debut Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Hometown
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 min-w-[120px] w-[120px] border-l border-zinc-600/50">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.08) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex min-w-0 flex-col gap-1">
                          <Skeleton className="h-4 w-28 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-36 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="min-w-[110px] w-[110px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-10 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-16 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !emcees || emcees.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No emcees found yet. Add your first emcee to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 min-w-[180px] w-[180px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("stage_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "stage_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Stage Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("stage_name")}>
                        Stage Name
                      </span>
                      {renderSortIndicator("stage_name")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("slug")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "slug")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Slug"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("slug")}>
                        Slug
                      </span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("real_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "real_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Real Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("real_name")}>
                        Real Name
                      </span>
                      {renderSortIndicator("real_name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[110px] w-[110px] text-xs border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("has_avatar")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "has_avatar")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Has Avatar"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("has_avatar")}>
                        Has Avatar
                      </span>
                      {renderSortIndicator("has_avatar")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("gender_identity")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "gender_identity")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Gender Identity"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("gender_identity")}>Gender Identity</span>
                      {renderSortIndicator("gender_identity")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("birthdate")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "birthdate")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Birthdate"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("birthdate")}>
                        Birthdate
                      </span>
                      {renderSortIndicator("birthdate")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("death_date")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "death_date")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Death Date"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("death_date")}>
                        Death Date
                      </span>
                      {renderSortIndicator("death_date")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("debut_year")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "debut_year")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Debut Year"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("debut_year")}>
                        Debut Year
                      </span>
                      {renderSortIndicator("debut_year")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("hometown")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "hometown")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Hometown"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("hometown")}>
                        Hometown
                      </span>
                      {renderSortIndicator("hometown")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "created_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Created At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("created_at")}>
                        Created At
                      </span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px] "
                    onClick={() => handleHeaderSort("updated_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "updated_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Updated At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("updated_at")}>
                        Updated At
                      </span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-l border-zinc-600/50"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={renderColumnLabelColor("status")}>
                        Status
                      </span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedEmcees.map((emcee) => (
                  <tr
                    key={emcee.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.avatar && emcee.avatar.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={emcee.avatar.public_url}
                              alt={emcee.stage_name || "Avatar"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div
                            className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 text-[11px] font-semibold uppercase text-white"
                            style={{
                              backgroundColor: getFallbackAvatarColor(
                                `${emcee.id}:${emcee.stage_name || "unknown"}`,
                              ),
                            }}
                          >
                            {getStageNameInitial(emcee.stage_name)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(emcee)}
                            aria-label={`Edit ${emcee.stage_name || "emcee"}`}
                            title="Edit emcee"
                          >
                            {emcee.stage_name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {emcee.id}
                          </div>
                        </div>
                        {emcee.slug && emcee.status !== "draft" ? (
                          <Link
                            href={`/emcee/${emcee.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${emcee.stage_name || "emcee"}`}
                            title="Open public emcee page in new tab"
                            target="_blank"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <span
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          >
                            <ExternalLink size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 font-mono whitespace-nowrap font-light group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.slug}
                      </div>
                    </td>
                    <td className="min-w-[220px] w-[220px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.real_name || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.aliases || "—"}
                      </div>
                    </td>
                    <td className="min-w-[110px] w-[110px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.has_avatar ? "Yes" : "No"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.gender_identity
                          ? emcee.gender_identity
                            .split("_")
                            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(" ")
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.birthdate
                          ? new Date(emcee.birthdate).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.death_date
                          ? new Date(emcee.death_date).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.debut_year || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.hometown || "—"}
                      </div>
                    </td>

                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.created_at
                          ? new Date(emcee.created_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 ">
                        {emcee.updated_at
                          ? new Date(emcee.updated_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "—"}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${emcee.status === "published"
                            ? "border border-green-500/30 bg-green-500/20 text-green-400"
                            : emcee.status === "unlisted"
                              ? "border border-yellow-500/30 bg-yellow-500/20 text-yellow-400"
                              : "border border-zinc-600/30 bg-zinc-700/30 text-zinc-400"
                            }`}
                        >
                          {emcee.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination footer always at the bottom of the container */}
          <AdminTableFooter
            page={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            totalItems={emcees.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) {
            setSheetMode("add");
            setActiveTab("details");
            setEditEmcee(null);
            setCreateError(null);
            setEditError(null);
            setCrewsError(null);
            setEditCrewLinks([]);
          }
        }}
      >
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          {sheetMode === "add" ? (
            <>
              <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                  {addAvatarPreview ? (
                    <Image
                      src={addAvatarPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                      style={{
                        backgroundColor: getFallbackAvatarColor(
                          `add:${addStageName || "New Emcee"}`,
                        ),
                      }}
                    >
                      {getStageNameInitial(addStageName || "New Emcee")}
                    </div>
                  )}
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">
                    New Emcee
                  </SheetTitle>
                  <SheetDescription className="text-zinc-400">
                    Create an emcee without leaving the roster table.
                  </SheetDescription>
                </div>
              </SheetHeader>
              <div className="overflow-y-auto">
                {createError ? (
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                    {createError}
                  </p>
                ) : null}
                <EmceeForm
                  action={createEmcee as any}
                  onAvatarChange={setAddAvatarPreview}
                  onStageNameChange={setAddStageName}
                  onClose={() => setSheetOpen(false)}
                />
              </div>
            </>
          ) : (
            <>
              <SheetHeader
                className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-2"
                right={
                  editEmcee?.slug ? (
                    <a
                      href={`/emcees/${editEmcee.slug}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                      title="Open public emcee page"
                    >
                      <ExternalLink size={16} />
                    </a>
                  ) : null
                }
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                  {editAvatarPreview ? (
                    <Image
                      src={editAvatarPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                      style={{
                        backgroundColor: getFallbackAvatarColor(
                          `edit:${editEmcee?.id || "unknown"}:${editStageName || editEmcee?.stage_name || "Emcee"}`,
                        ),
                      }}
                    >
                      {getStageNameInitial(
                        editStageName || editEmcee?.stage_name || "Emcee",
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">
                    {editStageName || editEmcee?.stage_name || "Emcee"}
                  </SheetTitle>
                  <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                    {editEmcee?.id || "—"}
                  </SheetDescription>
                </div>
                <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("details")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "details" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <FileText size={14} />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("crews")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "crews" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <Users size={14} />
                    Crews
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("battles")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "battles" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <Swords size={14} />
                    Battles
                  </button>
                </div>
              </SheetHeader>
              {activeTab === "details" ? (
                <div className="overflow-y-auto">
                  {editError ? (
                    <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                      {editError}
                    </p>
                  ) : null}
                  {editEmcee && (
                    <EmceeForm
                      key={editEmcee.id}
                      action={updateEmcee as any}
                      mode="edit"
                      onAvatarChange={setEditAvatarPreview}
                      onStageNameChange={setEditStageName}
                      onClose={() => setSheetOpen(false)}
                      showCrewsSection={false}
                      initialValues={{
                        id: editEmcee.id,
                        stage_name: editEmcee.stage_name || "",
                        full_name: editEmcee.real_name || "",
                        aliases: editEmcee.aliases || "",
                        hometown: editEmcee.hometown || "",
                        birthdate: editEmcee.birthdate || "",
                        death_date: editEmcee.death_date || "",
                        gender_identity: editEmcee.gender_identity || "",
                        debut_year: editEmcee.debut_year || "",
                        bio: editEmcee.bio_markdown || "",
                        slug: editEmcee.slug || "",
                        avatar: editEmcee.avatar,
                        crews: (editCrewLinks || []).map((crew) => ({
                          crew_id: crew.crew_id,
                          is_active_member: crew.is_active_member,
                        })),
                        socials: editEmcee.socials,
                        status: editEmcee.status,
                        updated_at: editEmcee.updated_at,
                      }}
                    />
                  )}
                </div>
              ) : activeTab === "crews" ? (
                <div className="space-y-4 px-6 py-5">
                  <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      Crew memberships
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditCrewLinks((prev) => [
                          ...(prev || []),
                          {
                            crew_id: "",
                            is_active_member: false,
                          },
                        ]);
                      }}
                      className="h-8 rounded border border-zinc-700 bg-zinc-800 px-3 text-xs font-semibold hover:bg-zinc-700"
                    >
                      Add Crew
                    </button>
                  </div>
                  {crewsError ? (
                    <p className="rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                      {crewsError}
                    </p>
                  ) : null}
                  <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
                    {!editCrewLinks || editCrewLinks.length === 0 ? (
                      <div className="col-span-full py-8 text-center bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-400 text-sm">
                        No crews connected to this emcee yet.
                      </div>
                    ) : (
                      editCrewLinks.map((crew, index) => {
                        return (
                          <div
                            key={`${editEmcee?.id || "emcee"}:${index}:${crew.crew_id || "new"}`}
                            className="flex items-center gap-3 p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <CrewDropdown
                                id={`edit-emcee-crew-${index}`}
                                value={crew.crew_id || ""}
                                onValueChange={(nextCrewId) => {
                                  setEditCrewLinks((prev) =>
                                    (prev || []).map((entry, entryIndex) =>
                                      entryIndex === index
                                        ? {
                                          ...entry,
                                          crew_id: nextCrewId,
                                        }
                                        : entry,
                                    ),
                                  );
                                }}
                                excludeIds={(editCrewLinks || [])
                                  .map((entry, entryIndex) =>
                                    entryIndex === index ? "" : entry.crew_id,
                                  )
                                  .filter(Boolean)}
                              />
                            </div>
                            <div className="shrink-0 flex items-center">
                              <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                                <input
                                  type="checkbox"
                                  checked={!!crew.is_active_member}
                                  onChange={(event) => {
                                    setEditCrewLinks((prev) =>
                                      (prev || []).map((entry, entryIndex) =>
                                        entryIndex === index
                                          ? {
                                            ...entry,
                                            is_active_member:
                                              event.target.checked,
                                          }
                                          : entry,
                                      ),
                                    );
                                  }}
                                />
                                Active
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditCrewLinks((prev) =>
                                  (prev || []).filter(
                                    (_, entryIndex) => entryIndex !== index,
                                  ),
                                );
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                              title="Remove crew"
                              aria-label="Remove crew"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={saveCrewLinks}
                      disabled={isSavingCrews || !editEmcee}
                      className="h-9 rounded bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingCrews ? "Saving..." : "Save Crews"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                    <h3 className="text-lg font-semibold text-zinc-100">
                      {emceeBattles
                        ? `${emceeBattles.length} Battles`
                        : "Battles"}
                    </h3>
                    {emceeBattles && emceeBattles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {Object.entries(
                          emceeBattles.reduce((acc: any, b: any) => {
                            const f = b.battle_format || "Unknown";
                            acc[f] = (acc[f] || 0) + 1;
                            return acc;
                          }, {}),
                        ).map(([f, c]) => (
                          <div
                            key={f as string}
                            className="flex items-center gap-1.5 rounded-sm border border-zinc-800 bg-zinc-900/80 px-1.5 py-[2px] shadow-sm"
                          >
                            <span className="text-[10px] font-bold text-zinc-300">
                              {c as number}
                            </span>
                            <span className="text-[9px] font-mono tracking-widest uppercase text-zinc-500">
                              {f as string}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2">
                    {loadingBattles ? (
                      <div className="space-y-2">
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                      </div>
                    ) : emceeBattles && emceeBattles.length > 0 ? (
                      emceeBattles.map((battle: any) => (
                        <div
                          key={battle.id}
                          className="flex overflow-hidden p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                        >
                          {battle.youtube_id ? (
                            <div className="h-100 w-32 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
                              <Image
                                src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                                alt={battle.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-800 flex items-center justify-center">
                              <Swords size={20} className="text-zinc-600" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
                                {battle.participants?.length > 0 ? (
                                  (() => {
                                    const teams = battle.participants.reduce(
                                      (acc: any, p: any) => {
                                        const side = p.teamSide || "unknown";
                                        if (!acc[side]) acc[side] = [];
                                        acc[side].push(p);
                                        return acc;
                                      },
                                      {},
                                    );
                                    const teamArray = Object.entries(teams);
                                    return (
                                      <>
                                        {teamArray.map(
                                          (
                                            [_, players]: [string, any],
                                            teamIdx: number,
                                          ) => (
                                            <span
                                              key={teamIdx}
                                              className="flex items-center gap-1.5"
                                            >
                                              {teamIdx > 0 && (
                                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                                                  vs
                                                </span>
                                              )}
                                              {(players as any[]).map(
                                                (p: any, playerIdx: number) => (
                                                  <span
                                                    key={`${teamIdx}-${playerIdx}`}
                                                    className="flex items-center gap-1.5"
                                                  >
                                                    {playerIdx > 0 && (
                                                      <span className="text-xs font-bold tracking-widest text-zinc-600">
                                                        /
                                                      </span>
                                                    )}
                                                    <span className="text-sm font-semibold text-zinc-200 hover:text-red-500 hover:underline cursor-pointer transition-colors">
                                                      {p.billedAs || "Unknown"}
                                                    </span>
                                                  </span>
                                                ),
                                              )}
                                            </span>
                                          ),
                                        )}
                                      </>
                                    );
                                  })()
                                ) : (
                                  <span className="text-sm font-semibold text-zinc-400">
                                    No participant labels
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-zinc-600 flex items-center mt-1">
                                {(() => {
                                  const items = [];

                                  if (battle.league_name) {
                                    items.push(
                                      <span 
                                        key="league" 
                                        className="hover:text-red-400 hover:underline cursor-pointer transition-colors font-semibold"
                                        onClick={() => {
                                          if (battle.league_id) {
                                            const params = new URLSearchParams(searchParams.toString());
                                            params.set("edit-organization", battle.league_id);
                                            params.delete("add-organization");
                                            router.push(`${pathname}?${params.toString()}`, { scroll: false });
                                          }
                                        }}
                                      >
                                        {battle.league_name}
                                      </span>
                                    );
                                  }

                                  if (battle.event_name) {
                                    items.push(
                                      <span key="event" className="hover:text-zinc-200 hover:underline cursor-pointer transition-colors">
                                        {battle.event_name}
                                      </span>
                                    );
                                  }

                                  if (battle.tournament_name) {
                                    items.push(
                                      <span key="tournament" className="hover:text-zinc-200 hover:underline cursor-pointer transition-colors">
                                        {battle.tournament_name}
                                      </span>
                                    );
                                  }

                                  if (battle.event_date) {
                                    items.push(
                                      <span key="date">
                                        {format(new Date(battle.event_date), "MMM d, yyyy")}
                                      </span>
                                    );
                                  }

                                  return items.reduce((acc: any[], item, index) => {
                                    if (index > 0) {
                                      acc.push(<span key={`sep-${index}`} className="mx-2 text-zinc-800 font-black text-[10px]">•</span>);
                                    }
                                    acc.push(item);
                                    return acc;
                                  }, []);
                                })()}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {battle.battle_format && (
                                <span className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300">
                                  {battle.battle_format}
                                </span>
                              )}
                              {battle.battle_tags &&
                                Array.isArray(battle.battle_tags) &&
                                battle.battle_tags.map((tag: string) => (
                                  <span
                                    key={tag}
                                    className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </div>
                          </div>
                          <div className="flex flex-col items-end justify-between ml-2">
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${battle.status === "published" ? "bg-green-500/10 text-green-500" : "bg-zinc-800 text-zinc-400"}`}
                            >
                              {battle.status}
                            </span>
                            {battle.is_winner && (
                              <span className="text-[9px] text-yellow-500 font-bold uppercase tracking-widest flex items-center gap-1 bg-yellow-500/10 px-1.5 py-0.5 rounded">
                                <Swords size={10} /> Winner
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-500 mt-4">
                        No battles associated with this emcee yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
