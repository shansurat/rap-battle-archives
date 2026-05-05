"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { createLeagueAction, updateLeagueAction } from "./actions";
import LeagueForm from "@/components/admin/forms/organization-form";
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
  Pencil,
  FileText,
  Calendar,
  Trophy,
  Swords,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type LeagueRow = {
  id: string;
  name: string | null;
  aliases: string | null;
  slug: string | null;
  description: string | null;
  status: string;
  founder: string | null;
  country: string | null;
  year_established: number | null;
  organization_type: string;
  operating_status: string;
  socials?: { platform: string; url: string }[];
  logo: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  created_at?: string;
  updated_at?: string;
};

export default function AdminLeaguesPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"add" | "edit">("add");
  const [activeTab, setActiveTab] = useState<"details" | "events" | "tournaments" | "battles">("details");
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [addName, setAddName] = useState<string>("");
  const [editName, setEditName] = useState<string>("");
  const [editLeague, setEditLeague] = useState<LeagueRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const eventPageSizeOptions = [50, 100, 200];
  const [eventPageSize, setEventPageSize] = useState(50);
  const [eventPage, setEventPage] = useState(1);

  const sortColumns: Array<{ label: string; value: keyof LeagueRow }> = [
    { label: "Name", value: "name" },
    { label: "Aliases", value: "aliases" },
    { label: "Slug", value: "slug" },
    { label: "Status", value: "status" },
    { label: "Founder", value: "founder" },
    { label: "Country", value: "country" },
    { label: "Year Established", value: "year_established" },
    { label: "Type", value: "organization_type" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof LeagueRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const openEditSheet = (organization: LeagueRow) => {
    setEditLeague(organization);
    setSheetMode("edit");
    setSheetOpen(true);
    setActiveTab("details");
    setEditError(null);
    setEditName(organization.name || "");
    setEditLogoPreview(organization.logo?.public_url || null);
  };

  const openAddSheet = () => {
    setSheetMode("add");
    setSheetOpen(true);
    setCreateError(null);
    setAddName("");
    setAddLogoPreview(null);
  };

  const fetchLeagues = async (): Promise<LeagueRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("organizations")
      .select(
        `
      id, name, aliases, slug, description, status, founder, country, year_established, organization_type, operating_status, logo_id, created_at, updated_at,
      organization_socials (platform_name, url),
      logo_image:logo_id (id, public_url, alt_text, caption, credit, source_url)
    `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch organizations.");
    }

    return (data as any[]).map((row) => ({
      ...row,
      aliases: Array.isArray(row.aliases) ? row.aliases.join(", ") : row.aliases || "",
      socials: (row.organization_socials || []).map((social: any) => ({
        platform: social.platform_name,
        url: social.url,
      })),
      logo: row.logo_image
        ? {
          id: row.logo_image.id,
          public_url: row.logo_image.public_url,
          alt_text: row.logo_image.alt_text || undefined,
          caption: row.logo_image.caption || undefined,
          credit: row.logo_image.credit || undefined,
          source_url: row.logo_image.source_url || undefined,
        }
        : null,
    }));
  };

  const {
    data: organizations = [],
    error,
    isLoading,
    mutate,
  } = useSWR<LeagueRow[]>("admin-organizations", fetchLeagues, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const { data: orgEvents, isLoading: loadingEvents } = useSWR(
    editLeague && activeTab === "events"
      ? ["organization_events", editLeague.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      let allEvents: any[] = [];
      let from = 0;
      const step = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("events")
          .select(`
            id,
            event_name,
            slug,
            date,
            status,
            logo_image:images!events_logo_id_fkey(public_url)
          `)
          .eq("organization_id", id)
          .order("date", { ascending: false })
          .range(from, from + step - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allEvents = [...allEvents, ...data];
          if (data.length < step) {
            hasMore = false;
          } else {
            from += step;
          }
        } else {
          hasMore = false;
        }
      }

      return allEvents.map((event: any) => ({
        ...event,
        logo_image: Array.isArray(event.logo_image)
          ? event.logo_image[0]
          : event.logo_image,
      }));
    },
  );

  const totalEventPages = orgEvents?.length
    ? Math.ceil(orgEvents.length / eventPageSize)
    : 1;
  const currentEventPage = Math.min(eventPage, totalEventPages);
  const paginatedOrgEvents = (orgEvents || []).slice(
    (currentEventPage - 1) * eventPageSize,
    currentEventPage * eventPageSize,
  );

  const { data: orgTournaments, isLoading: loadingTournaments } = useSWR(
    editLeague && activeTab === "tournaments"
      ? ["organization_tournaments", editLeague.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      let allTournaments: any[] = [];
      let from = 0;
      const step = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("tournaments")
          .select(`
            id,
            name,
            slug,
            status,
            logo_image:images!tournaments_logo_id_fkey(public_url)
          `)
          .eq("organization_id", id)
          .order("created_at", { ascending: false })
          .range(from, from + step - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allTournaments = [...allTournaments, ...data];
          if (data.length < step) {
            hasMore = false;
          } else {
            from += step;
          }
        } else {
          hasMore = false;
        }
      }

      return allTournaments.map((tournament: any) => ({
        ...tournament,
        logo_image: Array.isArray(tournament.logo_image)
          ? tournament.logo_image[0]
          : tournament.logo_image,
      }));
    },
  );

  const { data: orgBattles, isLoading: loadingBattles } = useSWR(
    editLeague && activeTab === "battles"
      ? ["organization_battles", editLeague.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();

      // 1. Get all events for this organization first
      const { data: eventData, error: eventError } = await supabase
        .from("events")
        .select("id")
        .eq("organization_id", id);

      if (eventError) throw eventError;
      const eventIds = eventData?.map(e => e.id) || [];

      if (eventIds.length === 0) return [];

      let allBattles: any[] = [];
      let from = 0;
      const step = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("battles")
          .select(`
            id,
            slug,
            status,
            battle_format,
            thumbnail_url,
            event:events(
              event_name,
              date
            )
          `)
          .in("event_id", eventIds)
          .order("created_at", { ascending: false })
          .range(from, from + step - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allBattles = [...allBattles, ...data];
          if (data.length < step) {
            hasMore = false;
          } else {
            from += step;
          }
        } else {
          hasMore = false;
        }
      }

      const data = allBattles;

      // Map to a simpler format for display
      return data.map((battle: any) => {
        const eventRow = Array.isArray(battle.event)
          ? battle.event[0]
          : battle.event;

        // Extract YouTube ID from thumbnail_url if available
        let youtubeId = null;
        if (battle.thumbnail_url) {
          const match = battle.thumbnail_url.match(/(?:vi\/|v=|\/v\/|youtu\.be\/|\/embed\/)([^#&?]*).*/);
          youtubeId = match ? match[1] : null;
        }

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
              .split("-")
              .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")
            : "Untitled Battle",
          status: battle.status,
          event_date: eventRow?.date,
          event_name: eventRow?.event_name,
          battle_format: battle.battle_format,
          youtube_id: youtubeId,
        };
      });
    },
  );

  const createLeague = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createLeagueAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create organization.");
        return;
      }

      await mutate();
      setSheetOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create organization.");
    } finally {
      setIsCreating(false);
    }
  };

  const updateLeague = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const organization_id = editLeague?.id || "";
      formData.set("organization_id", organization_id);

      const result = await updateLeagueAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update organization.");
        return;
      }

      await mutate();
      setSheetOpen(false);
      setEditLeague(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update organization.");
    } finally {
      setIsEditing(false);
    }
  };

  const handleHeaderSort = (column: keyof LeagueRow) => {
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
    column: keyof LeagueRow,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const renderSortIndicator = (column: keyof LeagueRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };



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

  let filteredLeagues =
    filter.trim() === ""
      ? organizations
      : organizations.filter((organization) => {
        const q = filter.toLowerCase();
        return (
          (organization.name && organization.name.toLowerCase().includes(q)) ||
          (organization.id && organization.id.toLowerCase().includes(q)) ||
          (organization.aliases && organization.aliases.toLowerCase().includes(q)) ||
          (organization.slug && organization.slug.toLowerCase().includes(q)) ||
          (organization.description && organization.description.toLowerCase().includes(q)) ||
          (organization.status && organization.status.toLowerCase().includes(q)) ||
          (organization.founder && organization.founder.toLowerCase().includes(q)) ||
          (organization.country && organization.country.toLowerCase().includes(q)) ||
          (organization.organization_type && organization.organization_type.toLowerCase().includes(q)) ||
          (organization.operating_status && organization.operating_status.toLowerCase().includes(q))
        );
      });

  filteredLeagues = [...filteredLeagues].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = filteredLeagues.length
    ? Math.ceil(filteredLeagues.length / pageSize)
    : 1;
  const paginatedLeagues = filteredLeagues.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading organizations: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-zinc-800"
          onClick={() => setSortDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-xs border ${sortAsc
                  ? "bg-zinc-800 text-zinc-200 border-zinc-700"
                  : "bg-zinc-900 text-zinc-400 border-zinc-700"
                }`}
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
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${sortBy === opt.value
                    ? "bg-zinc-800 text-red-500 font-semibold"
                    : "text-zinc-200"
                  }`}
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
                className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${sortAsc
                    ? "bg-zinc-800 text-zinc-200"
                    : "bg-zinc-900 text-zinc-400"
                  }`}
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
        placeholder="Filter organizations..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter organizations"
      />

      <button
        type="button"
        onClick={openAddSheet}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Organization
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
            <table className="w-full min-w-[2340px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[300px] w-[300px] border-r border-zinc-600/50 text-xs">
                    Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px] border-r border-zinc-600/50">
                    Description
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Founder
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Country
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] border-r border-zinc-600/50">
                    Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[140px] w-[140px] border-r border-zinc-600/50">
                    Type
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[110px] w-[110px] border-r border-zinc-600/50">
                    Operating Status
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[120px] w-[120px]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.04) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[300px] w-[300px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <Skeleton className="h-4 w-32 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-40 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-48 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-16 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[140px] w-[140px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[110px] w-[110px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !organizations || organizations.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No organizations found yet. Add your first organization to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2340px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[300px] w-[300px] border-r border-zinc-600/50 text-xs cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Name</span>
                      {renderSortIndicator("name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("aliases")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "aliases")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Aliases"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Aliases</span>
                      {renderSortIndicator("aliases")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px] border-r border-zinc-600/50">
                    Description
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("founder")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "founder")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Founder"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Founder</span>
                      {renderSortIndicator("founder")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("country")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "country")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Country"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Country</span>
                      {renderSortIndicator("country")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("year_established")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "year_established")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Year Established"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Year</span>
                      {renderSortIndicator("year_established")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[140px] w-[140px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("organization_type")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "organization_type")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Organization Type"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Type</span>
                      {renderSortIndicator("organization_type")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[110px] w-[110px] border-r border-zinc-600/50">
                    Operating Status
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "created_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Created At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Created At</span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("updated_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "updated_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Updated At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Updated At</span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[120px] w-[120px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Publishing Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedLeagues.map((organization) => (
                  <tr
                    key={organization.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[300px] w-[300px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {organization.logo && organization.logo.public_url ? (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-800 shrink-0">
                            <Image
                              src={organization.logo.public_url}
                              alt={organization.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-zinc-500">
                            {(organization.name || "L").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(organization)}
                            aria-label={`Edit ${organization.name || "organization"}`}
                            title="Edit organization"
                          >
                            {organization.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {organization.id}
                          </div>
                        </div>
                        {organization.slug && organization.status !== "draft" ? (
                          <Link
                            href={`/leagues/${organization.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${organization.name || "organization"}`}
                            title="Open public organization page in new tab"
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
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 font-mono font-light">
                        {organization.slug || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[220px] w-[220px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span className="line-clamp-2">
                          {organization.aliases || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[280px] w-[280px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span className="line-clamp-2">
                          {organization.description || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {organization.founder || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {organization.country || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {organization.year_established || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[140px] w-[140px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 capitalize">
                        {organization.organization_type?.replace(/_/g, " ") || "League"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[110px] w-[110px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${organization.operating_status === "active"
                              ? "bg-green-500/20 text-green-400 border border-green-500/30"
                              : organization.operating_status === "hiatus"
                                ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                                : organization.operating_status === "defunct"
                                  ? "bg-red-500/20 text-red-400 border border-red-500/30"
                                  : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                            }`}
                        >
                          {organization.operating_status || "unknown"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {organization.created_at
                          ? new Date(organization.created_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {organization.updated_at
                          ? new Date(organization.updated_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : "-"}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50 min-w-[120px]">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${organization.status === "published"
                              ? "bg-green-500/20 text-green-400 border border-green-500/30"
                              : organization.status === "unlisted"
                                ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                                : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                            }`}
                        >
                          {organization.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AdminTableFooter
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            totalItems={organizations.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          {sheetMode === "add" ? (
            <>
              <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 text-zinc-500 uppercase font-bold">
                  {addLogoPreview ? (
                    <Image
                      src={addLogoPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    (addName || "L").charAt(0)
                  )}
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">
                    Add{" "}
                    {addName ? (
                      <span className="text-red-500">{addName}</span>
                    ) : (
                      "New Organization"
                    )}
                  </SheetTitle>
                  <SheetDescription className="text-zinc-400">
                    Create a organization without leaving the roster table.
                  </SheetDescription>
                </div>
              </SheetHeader>
              <div className="overflow-y-auto">
                {createError ? (
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                    {createError}
                  </p>
                ) : null}
                {isCreating ? (
                  <p className="mb-4 text-sm text-zinc-400">
                    Creating organization...
                  </p>
                ) : null}
                <LeagueForm
                  action={createLeague}
                  onLogoChange={setAddLogoPreview}
                  onNameChange={setAddName}
                  onClose={() => setSheetOpen(false)}
                />
              </div>
            </>
          ) : (
            <>
              <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-2">
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 text-zinc-500 uppercase font-bold">
                  {editLogoPreview ? (
                    <Image
                      src={editLogoPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    (editName || editLeague?.name || "L").charAt(0)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-zinc-100 mt-0 truncate">
                    {editName || editLeague?.name || "Organization"}
                  </SheetTitle>
                  <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600 truncate">
                    {editLeague?.id || "—"}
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
                    onClick={() => setActiveTab("events")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "events" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <Calendar size={14} />
                    Events
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("tournaments")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "tournaments" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <Trophy size={14} />
                    Tournaments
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

              <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                {activeTab === "details" ? (
                  <div className="overflow-y-auto">
                    {editError ? (
                      <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                        {editError}
                      </p>
                    ) : null}
                    {editLeague && (
                      <LeagueForm
                        key={editLeague.id}
                        mode="edit"
                        action={updateLeague}
                        initialValues={{
                          id: editLeague.id,
                          name: editLeague.name || "",
                          aliases: editLeague.aliases || "",
                          slug: editLeague.slug || "",
                          description: editLeague.description || "",
                          status: editLeague.status || "published",
                          founder: editLeague.founder || "",
                          country: editLeague.country || "",
                          year_established: editLeague.year_established || "",
                          organization_type: editLeague.organization_type || "league",
                          operating_status: editLeague.operating_status || "unknown",
                          socials: editLeague.socials || [],
                          logo: editLeague.logo,
                        }}
                        onLogoChange={setEditLogoPreview}
                        onNameChange={setEditName}
                        onClose={() => setSheetOpen(false)}
                      />
                    )}
                  </div>
                ) : activeTab === "events" ? (
                  <div className="flex flex-col h-full overflow-hidden">
                    <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-2 shrink-0">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {orgEvents ? `${orgEvents.length} Events` : "Events"}
                      </h3>
                    </div>
                    <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                        {loadingEvents ? (
                          <div className="space-y-3">
                            <Skeleton className="h-16 w-full bg-zinc-900" />
                            <Skeleton className="h-16 w-full bg-zinc-900" />
                            <Skeleton className="h-16 w-full bg-zinc-900" />
                          </div>
                        ) : orgEvents && orgEvents.length > 0 ? (
                          paginatedOrgEvents.map((event: any) => (
                            <div
                              key={event.id}
                              className="flex items-center p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-colors"
                            >
                              <div className="relative w-10 h-10 rounded border border-zinc-700 bg-zinc-950 overflow-hidden shrink-0 mr-3">
                                {event.logo_image?.public_url ? (
                                  <Image
                                    src={event.logo_image.public_url}
                                    alt={event.event_name}
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-600">
                                    EV
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-sm font-semibold text-zinc-100 truncate">
                                  {event.event_name}
                                </h4>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                                    {event.date
                                      ? new Date(event.date).toLocaleDateString(
                                        undefined,
                                        {
                                          year: "numeric",
                                          month: "short",
                                          day: "numeric",
                                        },
                                      )
                                      : "No Date"}
                                  </span>
                                  <span
                                    className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest ${event.status === "published"
                                        ? "bg-green-950/30 text-green-500 border border-green-900/50"
                                        : event.status === "unlisted"
                                          ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                                          : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                                      }`}
                                  >
                                    {event.status}
                                  </span>
                                </div>
                              </div>
                              <Link
                                href={`/admin/events?id=${event.id}`}
                                className="ml-3 p-2 text-zinc-500 hover:text-white transition-colors"
                              >
                                <ExternalLink size={14} />
                              </Link>
                            </div>
                          ))
                        ) : (
                          <div className="py-12 text-center text-zinc-500">
                            No events found for this organization.
                          </div>
                        )}
                      </div>

                      {orgEvents && orgEvents.length > 0 ? (
                        <AdminTableFooter
                          page={currentEventPage}
                          totalPages={totalEventPages}
                          pageSize={eventPageSize}
                          pageSizeOptions={eventPageSizeOptions}
                          totalItems={orgEvents.length}
                          onPageChange={setEventPage}
                          onPageSizeChange={(nextSize) => {
                            setEventPageSize(nextSize);
                            setEventPage(1);
                          }}
                        />
                      ) : null}
                    </div>
                  </div>
                ) : activeTab === "tournaments" ? (
                  <div className="flex flex-col h-full overflow-hidden">
                    <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-2 shrink-0">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {orgTournaments
                          ? `${orgTournaments.length} Tournaments`
                          : "Tournaments"}
                      </h3>
                    </div>
                    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                      {loadingTournaments ? (
                        <div className="space-y-3">
                          <Skeleton className="h-16 w-full bg-zinc-900" />
                          <Skeleton className="h-16 w-full bg-zinc-900" />
                          <Skeleton className="h-16 w-full bg-zinc-900" />
                        </div>
                      ) : orgTournaments && orgTournaments.length > 0 ? (
                        orgTournaments.map((tournament: any) => (
                          <div
                            key={tournament.id}
                            className="flex items-center p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-colors"
                          >
                            <div className="relative w-10 h-10 rounded border border-zinc-700 bg-zinc-950 overflow-hidden shrink-0 mr-3">
                              {tournament.logo_image?.public_url ? (
                                <Image
                                  src={tournament.logo_image.public_url}
                                  alt={tournament.name}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-600">
                                  TR
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-semibold text-zinc-100 truncate">
                                {tournament.name}
                              </h4>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span
                                  className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest ${tournament.status === "published"
                                      ? "bg-green-950/30 text-green-500 border border-green-900/50"
                                      : tournament.status === "unlisted"
                                        ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                                        : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                                    }`}
                                >
                                  {tournament.status}
                                </span>
                              </div>
                            </div>
                            <Link
                              href={`/admin/tournaments?id=${tournament.id}`}
                              className="ml-3 p-2 text-zinc-500 hover:text-white transition-colors"
                            >
                              <ExternalLink size={14} />
                            </Link>
                          </div>
                        ))
                      ) : (
                        <div className="py-12 text-center text-zinc-500">
                          No tournaments found for this organization.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col h-full overflow-hidden">
                    <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {orgBattles ? `${orgBattles.length} Battles` : "Battles"}
                      </h3>
                      {orgBattles && orgBattles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Object.entries(
                            orgBattles.reduce((acc: any, b: any) => {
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
                    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                      {loadingBattles ? (
                        <div className="space-y-3">
                          <Skeleton className="h-20 w-full bg-zinc-900" />
                          <Skeleton className="h-20 w-full bg-zinc-900" />
                          <Skeleton className="h-20 w-full bg-zinc-900" />
                        </div>
                      ) : orgBattles && orgBattles.length > 0 ? (
                        orgBattles.map((battle: any) => (
                          <div
                            key={battle.id}
                            className="flex overflow-hidden p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-colors"
                          >
                            {battle.youtube_id ? (
                              <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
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
                              <div className="flex items-center justify-between gap-3">
                                <h4 className="text-sm font-semibold text-zinc-100 truncate">
                                  {battle.title}
                                </h4>
                                <Link
                                  href={`/admin/battles?id=${battle.id}`}
                                  className="p-1 text-zinc-500 hover:text-white transition-colors"
                                >
                                  <ExternalLink size={14} />
                                </Link>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-auto">
                                <span className="text-[10px] font-mono text-zinc-400">
                                  {battle.event_name}
                                </span>
                                <span className="text-zinc-700 text-[10px]">
                                  •
                                </span>
                                <span className="text-[10px] text-zinc-500">
                                  {battle.event_date
                                    ? new Date(battle.event_date).toLocaleDateString(
                                      undefined,
                                      {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                      },
                                    )
                                    : ""}
                                </span>
                                {battle.battle_format && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono uppercase">
                                    {battle.battle_format}
                                  </span>
                                )}
                                <span
                                  className={`ml-auto text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest ${battle.status === "published"
                                      ? "bg-green-950/30 text-green-500 border border-green-900/50"
                                      : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                                    }`}
                                >
                                  {battle.status}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-12 text-center text-zinc-500">
                          No battles found for this organization.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
