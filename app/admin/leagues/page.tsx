"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import LeagueForm from "@/components/admin/league-form";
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
  ChevronLeft,
  ChevronRight,
  Pencil,
  User,
} from "lucide-react";
import Image from "next/image";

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
  is_active: boolean;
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

type FetchError = {
  message: string;
};

export default function AdminLeaguesPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [addName, setAddName] = useState<string>("");
  const [editName, setEditName] = useState<string>("");
  const [editLeague, setEditLeague] = useState<LeagueRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const sortColumns: Array<{ label: string; value: keyof LeagueRow }> = [
    { label: "Name", value: "name" },
    { label: "Aliases", value: "aliases" },
    { label: "Slug", value: "slug" },
    { label: "Status", value: "status" },
    { label: "Founder", value: "founder" },
    { label: "Country", value: "country" },
    { label: "Year Established", value: "year_established" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof LeagueRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [leagues, setLeagues] = useState<LeagueRow[]>([]);
  const [error, setError] = useState<FetchError | null>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const openEditSheet = (league: LeagueRow) => {
    setEditLeague(league);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const fetchLeagues = async () => {
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("leagues")
        .select(
          `
        id, name, aliases, slug, description, status, founder, country, year_established, is_active, logo_id, created_at, updated_at,
        league_socials (platform_name, url),
        logo_image:logo_id (id, public_url, alt_text, caption, credit, source_url)
      `,
        )
        .order("created_at", { ascending: false });

      if (error) {
        setError(error);
        return;
      }

      const mapped = (data as any[]).map((row) => ({
        ...row,
        aliases: Array.isArray(row.aliases) ? row.aliases.join(", ") : row.aliases || "",
        socials: (row.league_socials || []).map((social: any) => ({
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
      setError(null);
      setLeagues(mapped);
    } finally {
      setIsLoading(false);
    }
  };

  const createLeague = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const supabase = createClient();
      const name = String(formData.get("name") || "").trim();
      const aliasesStr = String(formData.get("aliases") || "").trim();
      const aliases = aliasesStr
        ? aliasesStr.split(",").map((a) => a.trim()).filter(Boolean)
        : null;
      const slug = String(formData.get("slug") || "").trim();
      const description = String(formData.get("description") || "").trim();
      const status = String(formData.get("status") || "published").trim();
      const founder = String(formData.get("founder") || "").trim();
      const country = String(formData.get("country") || "").trim();
      const yearRaw = String(formData.get("year_established") || "").trim();
      const year_established = yearRaw ? Number(yearRaw) : null;
      const is_active = formData.get("is_active") === "true";
      const validStatuses = new Set(["published", "unlisted", "draft"]);

      if (!name || !slug) {
        setCreateError("League name and slug are required.");
        return;
      }

      if (!validStatuses.has(status)) {
        setCreateError("Publishing status must be one of: published, unlisted, or draft.");
        return;
      }

      const imageFile = formData.get("image") as File | null;
      if (imageFile && imageFile.size > 0) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setCreateError("All logo metadata fields are required when uploading a logo.");
          return;
        }
      }

      let socialsToInsert: Array<{ platform: string; url: string }> = [];
      try {
        const socialsList = JSON.parse(String(formData.get("socials_json") || "[]"));
        socialsToInsert = socialsList
          .map((s: any) => ({
            platform_name: String(s.platform || "").trim(),
            url: String(s.url || "").trim(),
          }))
          .filter((s: any) => s.platform_name && s.url);
      } catch (e) {
        console.error("Failed to parse socials JSON for league create", e);
      }

      const { data: createdLeague, error: leagueInsertError } = await supabase
        .from("leagues")
        .insert([
          {
            name,
            aliases,
            slug,
            description: description || null,
            status,
            founder: founder || null,
            country: country || null,
            year_established,
            is_active,
          },
        ])
        .select("id")
        .single();

      if (leagueInsertError || !createdLeague) {
        setCreateError(leagueInsertError?.message || "Unable to create league.");
        return;
      }

      if (imageFile && imageFile.size > 0) {
        const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `leagues/${createdLeague.id}/logo/${slug}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("images")
          .upload(filePath, imageFile, {
            contentType: imageFile.type || "image/jpeg",
            upsert: true,
          });

        if (uploadError) {
          setCreateError(uploadError.message);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("images")
          .getPublicUrl(filePath);

        const { data: imageRecord, error: imageInsertError } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: imageFile.name || `${slug}.${fileExt}`,
                storage_path: filePath,
                public_url: publicUrlData.publicUrl,
                file_size_bytes: imageFile.size || null,
                alt_text: String(formData.get("alt_text") || "").trim() || null,
                caption: String(formData.get("caption") || "").trim() || null,
                credit: String(formData.get("credit") || "").trim() || null,
                source_url: String(formData.get("source_url") || "").trim() || null,
              },
            ],
            { onConflict: "storage_path" },
          )
          .select("id")
          .single();

        if (imageInsertError || !imageRecord) {
          setCreateError(imageInsertError?.message || "Unable to save logo metadata.");
          return;
        }

        const { error: logoUpdateError } = await supabase
          .from("leagues")
          .update({ logo_id: imageRecord.id })
          .eq("id", createdLeague.id);

        if (logoUpdateError) {
          setCreateError(logoUpdateError.message);
          return;
        }
      }

      if (socialsToInsert.length > 0) {
        const { error: socialsInsertError } = await supabase
          .from("league_socials")
          .insert(socialsToInsert.map((social) => ({ ...social, league_id: createdLeague.id })));

        if (socialsInsertError) {
          setCreateError(socialsInsertError.message);
          return;
        }
      }

      await fetchLeagues();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create league.");
    } finally {
      setIsCreating(false);
    }
  };

  const updateLeague = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const supabase = createClient();
      const league_id = editLeague?.id || "";
      const name = String(formData.get("name") || "").trim();
      const aliasesStr = String(formData.get("aliases") || "").trim();
      const aliases = aliasesStr
        ? aliasesStr.split(",").map((a) => a.trim()).filter(Boolean)
        : null;
      const slug = String(formData.get("slug") || "").trim();
      const description = String(formData.get("description") || "").trim();
      const status = String(formData.get("status") || "published").trim();
      const founder = String(formData.get("founder") || "").trim();
      const country = String(formData.get("country") || "").trim();
      const yearRaw = String(formData.get("year_established") || "").trim();
      const year_established = yearRaw ? Number(yearRaw) : null;
      const is_active = formData.get("is_active") === "true";
      const validStatuses = new Set(["published", "unlisted", "draft"]);

      if (!name || !slug) {
        setEditError("League name and slug are required.");
        return;
      }

      if (!validStatuses.has(status)) {
        setEditError("Publishing status must be one of: published, unlisted, or draft.");
        return;
      }

      const imageFile = formData.get("image") as File | null;
      const removeLogo = formData.get("remove_logo") === "true";
      let logoImageId: string | null = null;
      let socialsToInsert: Array<{ league_id: string; platform_name: string; url: string }> = [];

      try {
        const socialsList = JSON.parse(String(formData.get("socials_json") || "[]"));
        socialsToInsert = socialsList
          .map((s: any) => ({
            league_id,
            platform_name: String(s.platform || "").trim(),
            url: String(s.url || "").trim(),
          }))
          .filter((s: any) => s.platform_name && s.url);
      } catch (e) {
        console.error("Failed to parse socials JSON for league update", e);
      }

      if (removeLogo && editLeague?.logo?.id) {
        const { data: oldImage } = await supabase
          .from("images")
          .select("storage_path")
          .eq("id", editLeague.logo.id)
          .single();
        if (oldImage?.storage_path) {
          await supabase.storage.from("images").remove([oldImage.storage_path]);
        }
        await supabase.from("images").delete().eq("id", editLeague.logo.id);
      }

      if (!removeLogo && editLeague?.logo?.id && (!imageFile || imageFile.size === 0)) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setEditError("All logo metadata fields are required.");
          return;
        }

        const { error: metadataUpdateError } = await supabase
          .from("images")
          .update({
            alt_text: altText,
            caption: captionText,
            credit: creditText,
            source_url: sourceUrlText,
          })
          .eq("id", editLeague.logo.id);

        if (metadataUpdateError) {
          setEditError("Unable to update logo metadata.");
          return;
        }
      }

      if (!removeLogo && imageFile && imageFile.size > 0) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setEditError("All logo metadata fields are required when uploading a logo.");
          return;
        }

        let oldStoragePath: string | null = null;
        if (editLeague?.logo?.id) {
          const { data: oldImage } = await supabase
            .from("images")
            .select("storage_path")
            .eq("id", editLeague.logo.id)
            .single();
          oldStoragePath = oldImage?.storage_path || null;
        }

        const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `leagues/${league_id}/logo/${slug}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("images")
          .upload(filePath, imageFile, {
            contentType: imageFile.type || "image/jpeg",
            upsert: true,
          });

        if (uploadError) {
          setEditError(uploadError.message);
          return;
        }

        if (oldStoragePath) {
          await supabase.storage.from("images").remove([oldStoragePath]);
        }

        const { data: publicUrlData } = supabase.storage
          .from("images")
          .getPublicUrl(filePath);

        const { data: imageRecord, error: imageInsertError } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: imageFile.name || `${slug}.${fileExt}`,
                storage_path: filePath,
                public_url: publicUrlData.publicUrl,
                file_size_bytes: imageFile.size || null,
                alt_text: altText || null,
                caption: captionText || null,
                credit: creditText || null,
                source_url: sourceUrlText || null,
              },
            ],
            { onConflict: "storage_path" },
          )
          .select("id")
          .single();

        if (imageInsertError || !imageRecord) {
          setEditError(imageInsertError?.message || "Unable to save logo metadata.");
          return;
        }

        logoImageId = imageRecord.id;
      }

      const leaguePayload: Record<string, unknown> = {};
      if (editLeague?.name !== name) leaguePayload.name = name;
      const currentAliases = editLeague?.aliases || "";
      const newAliases = aliases ? aliases.join(", ") : "";
      if (currentAliases !== newAliases) leaguePayload.aliases = aliases || null;
      if (editLeague?.slug !== (slug || null)) leaguePayload.slug = slug || null;
      if (editLeague?.description !== (description || null)) {
        leaguePayload.description = description || null;
      }
      if ((editLeague?.status || "published") !== status) leaguePayload.status = status;
      if (editLeague?.founder !== (founder || null)) leaguePayload.founder = founder || null;
      if (editLeague?.country !== (country || null)) leaguePayload.country = country || null;
      if (editLeague?.year_established !== year_established) {
        leaguePayload.year_established = year_established;
      }
      if (editLeague?.is_active !== is_active) leaguePayload.is_active = is_active;

      if (removeLogo && editLeague?.logo?.id) {
        leaguePayload.logo_id = null;
      } else if (logoImageId) {
        leaguePayload.logo_id = logoImageId;
      }

      if (Object.keys(leaguePayload).length > 0) {
        const { error: leagueUpdateError } = await supabase
          .from("leagues")
          .update(leaguePayload)
          .eq("id", league_id)
          .single();

        if (leagueUpdateError) {
          setEditError(leagueUpdateError.message || "Unable to update league.");
          return;
        }
      }

      const currentSocials = (editLeague?.socials || []).map((s) => ({
        league_id,
        platform_name: s.platform,
        url: s.url,
      }));
      const socialsChanged =
        JSON.stringify(currentSocials) !== JSON.stringify(socialsToInsert);

      if (socialsChanged) {
        await supabase.from("league_socials").delete().eq("league_id", league_id);
        if (socialsToInsert.length > 0) {
          const { error: socialsInsertError } = await supabase
            .from("league_socials")
            .insert(socialsToInsert);

          if (socialsInsertError) {
            setEditError(socialsInsertError.message);
            return;
          }
        }
      }

      await fetchLeagues();
      setEditSheetOpen(false);
      setEditLeague(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update league.");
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
    fetchLeagues();
  }, []);

  useEffect(() => {
    if (addSheetOpen) {
      setCreateError(null);
    }
  }, [addSheetOpen]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  let filteredLeagues =
    filter.trim() === ""
      ? leagues
      : leagues.filter((league) => {
          const q = filter.toLowerCase();
          return (
            (league.name && league.name.toLowerCase().includes(q)) ||
            (league.id && league.id.toLowerCase().includes(q)) ||
            (league.aliases && league.aliases.toLowerCase().includes(q)) ||
            (league.slug && league.slug.toLowerCase().includes(q)) ||
            (league.description && league.description.toLowerCase().includes(q)) ||
            (league.status && league.status.toLowerCase().includes(q)) ||
            (league.founder && league.founder.toLowerCase().includes(q)) ||
            (league.country && league.country.toLowerCase().includes(q))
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

  const handlePageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    if (val > totalPages) val = totalPages;
    setPage(val);
  };

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading leagues: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative">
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
              className={`px-2 py-0.5 rounded text-xs border ${
                sortAsc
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
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${
                  sortBy === opt.value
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
                className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${
                  sortAsc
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
        placeholder="Filter leagues..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter leagues"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New League
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2340px] text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[120px] w-[120px] border-r border-zinc-700 font-mono text-xs">ID</th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[113px] z-50 bg-zinc-800 text-zinc-200 min-w-[220px] w-[220px] border-r border-zinc-700 font-mono text-xs">Name</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[333px] z-50 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-700">Slug</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px]">Aliases</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px]">Description</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px]">Founder</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">Country</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px]">Year</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[90px] w-[90px]">Active</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">Created At</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">Updated At</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-[70px] z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 min-w-[120px] w-[120px]">Status</th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 min-w-[70px] w-[70px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr key={index} className="group odd:bg-zinc-900/30 even:bg-zinc-900/10" style={{ opacity: Math.max(0.35, 1 - index * 0.04) }}>
                    <td className="px-3 py-2 sticky left-0 z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800 min-w-[140px] w-[140px]"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="px-3 py-2 sticky left-[113px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800 min-w-[220px] w-[220px]"><div className="flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /><Skeleton className="h-4 w-32 bg-zinc-800" /></div></td>
                    <td className="px-2 py-1 sticky left-[333px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-40 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-48 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-28 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-16 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-5 w-20 rounded-full bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-28 bg-zinc-800" /></td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-28 bg-zinc-800" /></td>
                    <td className="px-2 py-1 sticky right-[70px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-800"><Skeleton className="h-5 w-20 rounded-full bg-zinc-800" /></td>
                    <td className="px-2 py-1 sticky right-0 z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-800"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !leagues || leagues.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No leagues found yet. Add your first league to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2340px] text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[120px] w-[120px] border-r border-zinc-700 font-mono text-xs">
                    ID
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[113px] z-50 bg-zinc-800 text-zinc-200 min-w-[220px] w-[220px] border-r border-zinc-700 font-mono text-xs cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("name")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "name")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Name</span>
                      {renderSortIndicator("name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[333px] z-50 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-700">
                    Slug
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("aliases")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "aliases")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Aliases"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Aliases</span>
                      {renderSortIndicator("aliases")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px]">
                    Description
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("founder")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "founder")}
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("country")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "country")}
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("year_established")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "year_established")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Year Established"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Year</span>
                      {renderSortIndicator("year_established")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[90px] w-[90px]">
                    Active
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "created_at")}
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
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "updated_at")}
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
                    className="p-2.5 whitespace-nowrap sticky top-0 right-[70px] z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 min-w-[120px] w-[120px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Publishing Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 min-w-[70px] w-[70px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedLeagues.map((league) => (
                  <tr
                    key={league.id}
                    className="group odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="px-3 py-2 text-xs font-mono whitespace-nowrap sticky left-0 z-30 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[140px] w-[140px] border-r border-zinc-800">
                      {league.id}
                    </td>
                    <td className="px-3 py-2 text-xs font-mono whitespace-nowrap sticky left-[113px] z-30 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[220px] w-[220px] border-r border-zinc-800">
                      <div className="flex items-center gap-2">
                        {league.logo && league.logo.public_url ? (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-800 shrink-0">
                            <Image src={league.logo.public_url} alt={league.name || "Logo"} fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-900 flex items-center justify-center shrink-0">
                            <User size={16} className="text-zinc-500" />
                          </div>
                        )}
                        <span className="truncate">{league.name}</span>
                      </div>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 font-mono text-xs whitespace-nowrap sticky left-[333px] z-30 border-r border-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.slug || "-"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <span className="line-clamp-2">{league.aliases || "-"}</span>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <span className="line-clamp-2">{league.description || "-"}</span>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.founder || "-"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.country || "-"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.year_established || "-"}
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          league.is_active
                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                            : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                        }`}
                      >
                        {league.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.created_at
                        ? new Date(league.created_at).toLocaleDateString("en-US", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "-"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.updated_at
                        ? new Date(league.updated_at).toLocaleDateString("en-US", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "-"}
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap sticky right-[70px] z-30 border-l border-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[120px]">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${league.status === "published"
                          ? "bg-green-500/20 text-green-400 border border-green-500/30"
                          : league.status === "unlisted"
                            ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                            : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                          }`}
                      >
                        {league.status}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap sticky right-0 z-30 border-l border-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[70px]">
                      <button
                        type="button"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                        aria-label={`Edit ${league.name || "league"}`}
                        title="Edit"
                        onClick={() => openEditSheet(league)}
                      >
                        <Pencil size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{ boxShadow: "0 -2px 8px 0 rgba(0,0,0,0.12)" }}
          >
            <div className="flex justify-between items-center px-4 max-w-full">
              <div className="flex items-center gap-2">
                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  aria-label="Previous page"
                  type="button"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="text-xs text-zinc-400">Page</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={handlePageInput}
                  className="w-10 h-7 text-center rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs focus:outline-none focus:ring-1 focus:ring-red-600"
                  style={{ appearance: "textfield" }}
                />
                <span className="text-xs text-zinc-400">of {totalPages}</span>

                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  aria-label="Next page"
                  type="button"
                >
                  <ChevronRight size={18} />
                </button>

                <div className="relative ml-4">
                  <button
                    type="button"
                    className="px-2 h-7 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs flex items-center gap-1 focus:outline-none"
                    onClick={() => setRowsDropdownOpen((o) => !o)}
                    aria-haspopup="listbox"
                    aria-expanded={rowsDropdownOpen}
                  >
                    {pageSize} rows <ChevronDown size={14} />
                  </button>
                  {rowsDropdownOpen && (
                    <div className="absolute left-0 bottom-8 mb-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
                      {pageSizeOptions.map((size) => (
                        <button
                          key={size}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-zinc-800 ${
                            pageSize === size
                              ? "bg-zinc-800 text-red-500 font-semibold"
                              : "text-zinc-200"
                          }`}
                          onClick={() => {
                            setPageSize(size);
                            setPage(1);
                            setRowsDropdownOpen(false);
                          }}
                          type="button"
                        >
                          {size} rows
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <span className="text-xs text-zinc-400">
                {leagues.length} record{leagues.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </div>
      )}

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              {addLogoPreview ? (
                <Image src={addLogoPreview} alt="Preview" fill unoptimized className="object-cover" />
              ) : (
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add {addName ? <span className="text-red-500">{addName}</span> : "New League"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create a league without leaving the roster table.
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
              <p className="mb-4 text-sm text-zinc-400">Creating league...</p>
            ) : null}
            <LeagueForm
              action={createLeague}
              onLogoChange={setAddLogoPreview}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              {editLogoPreview ? (
                <Image src={editLogoPreview} alt="Preview" fill unoptimized className="object-cover" />
              ) : (
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit {editName ? <span className="text-red-500">{editName}</span> : "League"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Edit league details without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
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
                  is_active: editLeague.is_active,
                  socials: editLeague.socials || [],
                  logo: editLeague.logo,
                }}
                onLogoChange={setEditLogoPreview}
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
