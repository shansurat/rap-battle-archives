"use client";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import EmceeForm from "@/components/admin/emcee-form";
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
  Eye,
  Pencil,
  User,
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
  sex: string | null;
  birthdate: string | null;
  death_date: string | null;
  debut_year: number | null;
  bio_markdown: string | null;
  hometown: string | null;
  crews?: { crew_id: string; is_active_member: boolean }[];
  socials?: { platform_name: string; url: string }[];
  status: string;
  created_at?: string;
  updated_at?: string;
};

type FetchError = {
  message: string;
};

export default function EmceesManagementPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addAvatarPreview, setAddAvatarPreview] = useState<string | null>(null);
  const [editAvatarPreview, setEditAvatarPreview] = useState<string | null>(
    null,
  );
  const [addStageName, setAddStageName] = useState<string>("");
  const [editStageName, setEditStageName] = useState<string>("");
  const [editEmcee, setEditEmcee] = useState<EmceeRow | null>(null);
  const [newEmceeId, setNewEmceeId] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const openEditSheet = (emcee: EmceeRow) => {
    setEditEmcee(emcee);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const updateEmcee = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const supabase = createClient();
      const emcee_id = String(
        formData.get("emcee_id") || editEmcee?.id || "",
      ).trim();
      const slug = String(formData.get("slug") || "").trim();
      const stage_name = String(formData.get("stage_name") || "").trim();
      const real_name = String(formData.get("full_name") || "").trim();
      const aliasesStr = String(formData.get("aliases") || "").trim();
      const aliases = aliasesStr
        ? aliasesStr
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean)
        : null;
      const hometown = String(formData.get("hometown") || "").trim();
      const bio = String(formData.get("bio") || "").trim();
      const birthdate = String(formData.get("birthdate") || "").trim();
      const death_date = String(formData.get("death_date") || "").trim();
      const sex = String(formData.get("sex") || "").trim() || "male";
      const status = String(formData.get("status") || "")
        .trim()
        .toLowerCase();
      const validStatuses = new Set(["published", "unlisted", "draft"]);
      const debutYearRaw = String(formData.get("debut_year") || "").trim();
      const debut_year = debutYearRaw ? Number(debutYearRaw) : null;
      if (!stage_name || !slug) {
        setEditError("Stage name and slug are required.");
        return;
      }
      if (!validStatuses.has(status)) {
        setEditError(
          "Roster status must be one of: published, unlisted, or draft.",
        );
        return;
      }
      const imageFile = formData.get("image") as File | null;
      const removeAvatar = formData.get("remove_avatar") === "true";
      let avatarImageId: string | null = null;

      // Handle avatar removal
      if (removeAvatar && editEmcee?.avatar?.id) {
        // Delete the storage file
        const { data: oldImage } = await supabase
          .from("images")
          .select("storage_path")
          .eq("id", editEmcee.avatar.id)
          .single();
        if (oldImage?.storage_path) {
          await supabase.storage.from("images").remove([oldImage.storage_path]);
        }
        // Delete the images record
        await supabase.from("images").delete().eq("id", editEmcee.avatar.id);
      }

      if (
        !removeAvatar &&
        editEmcee?.avatar?.id &&
        (!imageFile || imageFile.size === 0)
      ) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setEditError("All avatar metadata fields are required.");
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
          .eq("id", editEmcee.avatar.id);

        if (metadataUpdateError) {
          setEditError("Unable to update image metadata.");
          return;
        }
      }

      if (!removeAvatar && imageFile && imageFile.size > 0) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setEditError(
            "All avatar metadata fields are required when uploading an avatar.",
          );
          return;
        }
        let oldStoragePath: string | null = null;
        if (editEmcee?.avatar?.id) {
          const { data: oldImage } = await supabase
            .from("images")
            .select("storage_path")
            .eq("id", editEmcee.avatar.id)
            .single();
          oldStoragePath = oldImage?.storage_path || null;
        }

        const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `emcees/${emcee_id}/avatar/${slug}.${fileExt}`;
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

        // In edit mode, explicitly replace the original first by actively deleting the old file from the bucket
        if (oldStoragePath) {
          await supabase.storage.from("images").remove([oldStoragePath]);
        }

        const { data: publicUrlData } = supabase.storage
          .from("images")
          .getPublicUrl(filePath);
        const publicUrl = publicUrlData.publicUrl;

        let imageRecord;
        let imageInsertError;

        if (editEmcee?.avatar?.id) {
          // Explicitly update its data on the images table
          const { data, error } = await supabase
            .from("images")
            .update({
              file_name: imageFile.name || `${slug}.${fileExt}`,
              storage_path: filePath,
              public_url: publicUrl,
              file_size_bytes: imageFile.size || null,
              alt_text: String(formData.get("alt_text") || "").trim() || null,
              caption: String(formData.get("caption") || "").trim() || null,
              credit: String(formData.get("credit") || "").trim() || null,
              source_url:
                String(formData.get("source_url") || "").trim() || null,
            })
            .eq("id", editEmcee.avatar.id)
            .select("id")
            .single();
          imageRecord = data;
          imageInsertError = error;
        } else {
          const { data, error } = await supabase
            .from("images")
            .upsert(
              [
                {
                  file_name: imageFile.name || `${slug}.${fileExt}`,
                  storage_path: filePath,
                  public_url: publicUrl,
                  file_size_bytes: imageFile.size || null,
                  alt_text:
                    String(formData.get("alt_text") || "").trim() || null,
                  caption: String(formData.get("caption") || "").trim() || null,
                  credit: String(formData.get("credit") || "").trim() || null,
                  source_url:
                    String(formData.get("source_url") || "").trim() || null,
                },
              ],
              { onConflict: "storage_path" },
            )
            .select("id")
            .single();
          imageRecord = data;
          imageInsertError = error;
        }

        if (imageInsertError || !imageRecord) {
          setEditError(
            imageInsertError?.message || "Unable to save image metadata.",
          );
          return;
        }
        avatarImageId = imageRecord.id;
      }
      const emceePayload: Record<string, unknown> = {};

      if (editEmcee?.slug !== slug) emceePayload.slug = slug;
      if (editEmcee?.stage_name !== stage_name)
        emceePayload.stage_name = stage_name;
      if (editEmcee?.real_name !== (real_name || null))
        emceePayload.real_name = real_name || null;

      const currentAliases = editEmcee?.aliases || "";
      const newAliases = aliases ? aliases.join(", ") : "";
      if (currentAliases !== newAliases) emceePayload.aliases = aliases || null;

      if (editEmcee?.hometown !== (hometown || null))
        emceePayload.hometown = hometown || null;
      if (editEmcee?.bio_markdown !== (bio || null))
        emceePayload.bio_markdown = bio || null;
      if (editEmcee?.birthdate !== (birthdate || null))
        emceePayload.birthdate = birthdate || null;
      if (editEmcee?.death_date !== (death_date || null))
        emceePayload.death_date = death_date || null;
      if (editEmcee?.sex !== (sex || null)) emceePayload.sex = sex || null;
      if (editEmcee?.status !== status) emceePayload.status = status;
      if (editEmcee?.debut_year !== debut_year)
        emceePayload.debut_year = debut_year;

      if (removeAvatar && editEmcee?.avatar?.id) {
        emceePayload.avatar_id = null;
      } else if (avatarImageId) {
        emceePayload.avatar_id = avatarImageId;
      }

      if (Object.keys(emceePayload).length > 0) {
        const { error: emceeUpdateError } = await supabase
          .from("emcees")
          .update(emceePayload)
          .eq("id", emcee_id)
          .single();
        if (emceeUpdateError) {
          setEditError(emceeUpdateError.message || "Unable to update emcee.");
          return;
        }
      }

      let socialsToInsert: any[] = [];
      try {
        const socialsList = JSON.parse(
          String(formData.get("socials_json") || "[]"),
        );
        socialsToInsert = socialsList
          .map((s: any) => ({
            emcee_id,
            platform_name: String(s.platform_name || "").trim(),
            url: String(s.url || "").trim(),
          }))
          .filter((s: any) => s.platform_name && s.url);
      } catch (e) {
        console.error("Failed to parse socials JSON for update", e);
      }

      const currentSocials = (editEmcee?.socials || []).map((s) => ({
        emcee_id,
        platform_name: s.platform_name,
        url: s.url,
      }));

      const socialsChanged =
        JSON.stringify(currentSocials) !== JSON.stringify(socialsToInsert);

      if (socialsChanged) {
        await supabase.from("emcee_socials").delete().eq("emcee_id", emcee_id);
        if (socialsToInsert.length > 0) {
          const { error: socialsInsertError } = await supabase
            .from("emcee_socials")
            .insert(socialsToInsert);

          if (socialsInsertError) {
            setEditError(socialsInsertError.message);
            return;
          }
        }
      }

      let crewLinksToInsert: any[] = [];
      try {
        const crewsList = JSON.parse(
          String(formData.get("crews_json") || "[]"),
        );
        crewLinksToInsert = crewsList
          .map((c: any) => ({
            emcee_id,
            crew_id: String(c.crew_id || "").trim(),
            is_active_member: !!c.is_active_member,
          }))
          .filter((c: any) => c.crew_id);
      } catch (e) {
        console.error("Failed to parse crews JSON for update", e);
      }

      const currentCrews = (editEmcee?.crews || []).map((c) => ({
        emcee_id,
        crew_id: c.crew_id,
        is_active_member: c.is_active_member,
      }));

      const crewsChanged =
        JSON.stringify(currentCrews) !== JSON.stringify(crewLinksToInsert);

      if (crewsChanged) {
        await supabase.from("emcee_crews").delete().eq("emcee_id", emcee_id);
        if (crewLinksToInsert.length > 0) {
          const { error: crewsInsertError } = await supabase
            .from("emcee_crews")
            .insert(crewLinksToInsert);

          if (crewsInsertError) {
            setEditError(crewsInsertError.message);
            return;
          }
        }
      }

      await fetchEmcees();
      setEditSheetOpen(false);
      setEditEmcee(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update emcee.",
      );
    } finally {
      setIsEditing(false);
    }
  };
  const sortColumns: Array<{ label: string; value: keyof EmceeRow }> = [
    { label: "Stage Name", value: "stage_name" },
    { label: "Slug", value: "slug" },
    { label: "Real Name", value: "real_name" },
    { label: "Birthdate", value: "birthdate" },
    { label: "Death Date", value: "death_date" },
    { label: "Debut Year", value: "debut_year" },
    { label: "Sex", value: "sex" },
    { label: "Hometown", value: "hometown" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof EmceeRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [emcees, setEmcees] = useState<EmceeRow[]>([]);
  const [error, setError] = useState<FetchError | null>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchEmcees = async () => {
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("emcees")
        .select(
          `
        id, slug, avatar_id, stage_name, real_name, aliases, sex, birthdate, death_date, debut_year, bio_markdown, hometown, status, created_at, updated_at,
        avatar_image:avatar_id (id, public_url, alt_text, caption, credit, source_url),
        emcee_crews (crew_id, is_active_member),
        emcee_socials (platform_name, url)
      `,
        )
        .order("created_at", { ascending: false });

      if (error) {
        setError(error);
        return;
      }

      const mapped = (data as any[]).map((row) => ({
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
        crews: row.emcee_crews || [],
        socials: row.emcee_socials || [],
      }));
      setError(null);
      setEmcees(mapped);
    } finally {
      setIsLoading(false);
    }
  };

  const createEmcee = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const supabase = createClient();

      const emcee_id = String(
        formData.get("emcee_id") || newEmceeId || "",
      ).trim();
      const slug = String(formData.get("slug") || "").trim();
      const stage_name = String(formData.get("stage_name") || "").trim();
      const real_name = String(formData.get("full_name") || "").trim();
      const aliasesStr = String(formData.get("aliases") || "").trim();
      const aliases = aliasesStr
        ? aliasesStr
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean)
        : null;
      const hometown = String(formData.get("hometown") || "").trim();
      const bio = String(formData.get("bio") || "").trim();
      const birthdate = String(formData.get("birthdate") || "").trim();
      const death_date = String(formData.get("death_date") || "").trim();
      const sex = String(formData.get("sex") || "").trim() || "male";
      const status = String(formData.get("status") || "")
        .trim()
        .toLowerCase();
      const validStatuses = new Set(["published", "unlisted", "draft"]);
      const debutYearRaw = String(formData.get("debut_year") || "").trim();
      const debut_year = debutYearRaw ? Number(debutYearRaw) : null;

      if (!stage_name || !slug) {
        setCreateError("Stage name and slug are required.");
        return;
      }

      if (!validStatuses.has(status)) {
        setCreateError(
          "Roster status must be one of: published, unlisted, or draft.",
        );
        return;
      }

      const imageFile = formData.get("image") as File | null;
      let avatarImageId: string | null = null;

      if (imageFile && imageFile.size > 0) {
        const altText = String(formData.get("alt_text") || "").trim();
        const captionText = String(formData.get("caption") || "").trim();
        const creditText = String(formData.get("credit") || "").trim();
        const sourceUrlText = String(formData.get("source_url") || "").trim();

        if (!altText || !captionText || !creditText || !sourceUrlText) {
          setCreateError(
            "All avatar metadata fields are required when uploading an avatar.",
          );
          return;
        }
        const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `emcees/${emcee_id}/avatar/${slug}.${fileExt}`;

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

        const publicUrl = publicUrlData.publicUrl;

        const { data: imageRecord, error: imageInsertError } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: imageFile.name || `${slug}.${fileExt}`,
                storage_path: filePath,
                public_url: publicUrl,
                file_size_bytes: imageFile.size || null,
                alt_text: String(formData.get("alt_text") || "").trim() || null,
                caption: String(formData.get("caption") || "").trim() || null,
                credit: String(formData.get("credit") || "").trim() || null,
                source_url:
                  String(formData.get("source_url") || "").trim() || null,
              },
            ],
            { onConflict: "storage_path" },
          )
          .select("id")
          .single();

        if (imageInsertError || !imageRecord) {
          setCreateError(
            imageInsertError?.message || "Unable to save image metadata.",
          );
          return;
        }

        avatarImageId = imageRecord.id;
      }

      const emceePayload: Record<string, unknown> = {
        slug,
        stage_name,
        real_name: real_name || null,
        aliases: aliases || null,
        hometown: hometown || null,
        bio_markdown: bio || null,
        birthdate: birthdate || null,
        death_date: death_date || null,
        sex: sex || null,
        status,
        debut_year,
      };

      if (avatarImageId) {
        emceePayload.avatar_id = avatarImageId;
      }

      const { data: createdEmcee, error: emceeInsertError } = await supabase
        .from("emcees")
        .insert([emceePayload])
        .select("id")
        .single();

      if (emceeInsertError || !createdEmcee) {
        setCreateError(emceeInsertError?.message || "Unable to create emcee.");
        return;
      }

      let socialsToInsert: any[] = [];
      try {
        const socialsList = JSON.parse(
          String(formData.get("socials_json") || "[]"),
        );
        socialsToInsert = socialsList
          .map((s: any) => ({
            emcee_id: createdEmcee.id,
            platform_name: String(s.platform_name || "").trim(),
            url: String(s.url || "").trim(),
          }))
          .filter((s: any) => s.platform_name && s.url);
      } catch (e) {
        console.error("Failed to parse socials JSON", e);
      }

      if (socialsToInsert.length > 0) {
        const { error: socialsInsertError } = await supabase
          .from("emcee_socials")
          .insert(socialsToInsert);

        if (socialsInsertError) {
          setCreateError(socialsInsertError.message);
          return;
        }
      }

      let crewLinksToInsert: any[] = [];
      try {
        const crewsList = JSON.parse(
          String(formData.get("crews_json") || "[]"),
        );
        crewLinksToInsert = crewsList
          .map((c: any) => ({
            emcee_id: createdEmcee.id,
            crew_id: String(c.crew_id || "").trim(),
            is_active_member: !!c.is_active_member,
          }))
          .filter((c: any) => c.crew_id);
      } catch (e) {
        console.error("Failed to parse crews JSON", e);
      }

      if (crewLinksToInsert.length > 0) {
        const { error: crewsInsertError } = await supabase
          .from("emcee_crews")
          .insert(crewLinksToInsert);

        if (crewsInsertError) {
          setCreateError(crewsInsertError.message);
          return;
        }
      }

      await fetchEmcees();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create emcee.",
      );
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
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  useEffect(() => {
    fetchEmcees();
  }, []);

  useEffect(() => {
    if (addSheetOpen && !newEmceeId) {
    }

    if (addSheetOpen) {
      setCreateError(null);
    }
  }, [addSheetOpen, newEmceeId]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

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
  const paginatedEmcees = filteredEmcees.slice(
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
        <p className="text-red-400">Error loading emcees: {error.message}</p>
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
              className={`px-2 py-0.5 rounded text-xs border ${sortAsc ? "bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-zinc-900 text-zinc-400 border-zinc-700"}`}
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
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter emcees"
      />
      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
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
            <table className="w-full min-w-[2400px] text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-700 font-mono text-xs">
                    ID
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[113px] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] border-r border-zinc-700 font-mono text-xs">
                    Stage Name
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[313px] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] border-r border-zinc-700 font-mono text-xs">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px]">
                    Real Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px]">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[80px] w-[80px]">
                    Sex
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px]">
                    Birthdate
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px]">
                    Death Date
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px]">
                    Debut Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px]">
                    Hometown
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-[90px] z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 min-w-[120px] w-[120px]">
                    Status
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 w-20 min-w-[90px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.08) }}
                  >
                    <td className="px-3 py-2 sticky left-0 z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800 min-w-[140px] w-[140px]">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="px-3 py-2 sticky left-[113px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800 min-w-[180px] w-[180px]">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="px-3 py-2 sticky left-[313px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-800 min-w-[180px] w-[180px]">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-36 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-28 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-16 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-32 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-32 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-20 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-28 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-28 bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 sticky right-[90px] z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-800">
                      <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                    </td>
                    <td className="px-2 py-1 sticky right-0 z-30 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-800">
                      <Skeleton className="h-8 w-16 rounded-full bg-zinc-800" />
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
            <table className="w-full min-w-[2400px] text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-700 font-mono text-xs">
                    ID
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[113px] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] border-r border-zinc-700 font-mono text-xs cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("stage_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "stage_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Stage Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Stage Name</span>
                      {renderSortIndicator("stage_name")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[313px] z-50 bg-zinc-800 text-zinc-200 border-r border-zinc-700 cursor-pointer hover:text-white min-w-[180px] w-[180px]"
                    onClick={() => handleHeaderSort("slug")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "slug")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Slug"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Slug</span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("real_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "real_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Real Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Real Name</span>
                      {renderSortIndicator("real_name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px]">
                    Aliases
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[80px] w-[80px]"
                    onClick={() => handleHeaderSort("sex")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "sex")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Sex"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Sex</span>
                      {renderSortIndicator("sex")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px]"
                    onClick={() => handleHeaderSort("birthdate")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "birthdate")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Birthdate"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Birthdate</span>
                      {renderSortIndicator("birthdate")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px]"
                    onClick={() => handleHeaderSort("death_date")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "death_date")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Death Date"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Death Date</span>
                      {renderSortIndicator("death_date")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px]"
                    onClick={() => handleHeaderSort("debut_year")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "debut_year")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Debut Year"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Debut Year</span>
                      {renderSortIndicator("debut_year")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px]"
                    onClick={() => handleHeaderSort("hometown")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "hometown")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Hometown"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Hometown</span>
                      {renderSortIndicator("hometown")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px]"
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px]"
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
                    className="p-2.5 whitespace-nowrap sticky top-0 right-[90px] z-50 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-l border-zinc-700"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-700 w-20 min-w-[90px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedEmcees.map((emcee) => (
                  <tr
                    key={emcee.id}
                    className="group odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="px-3 py-2 text-xs font-mono whitespace-nowrap sticky left-0 z-30 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[140px] w-[140px] border-r border-zinc-800">
                      {emcee.id}
                    </td>
                    <td className="px-3 py-2 text-xs font-mono whitespace-nowrap sticky left-[113px] z-30 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-800">
                      <div className="flex items-center gap-2">
                        {emcee.avatar && emcee.avatar.public_url ? (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-800 shrink-0">
                            <Image
                              src={emcee.avatar.public_url}
                              alt={emcee.stage_name || "Avatar"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-900 flex items-center justify-center shrink-0">
                            <User size={16} className="text-zinc-500" />
                          </div>
                        )}
                        <span className="truncate">{emcee.stage_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 font-semibold text-zinc-200 whitespace-nowrap sticky left-[313px] z-30 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-800 min-w-[180px] w-[180px]">
                      {emcee.slug}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 min-w-[220px] w-[220px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.real_name || "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.aliases || "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.sex
                        ? emcee.sex.charAt(0).toUpperCase() + emcee.sex.slice(1)
                        : "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.birthdate
                        ? new Date(emcee.birthdate).toLocaleDateString(
                            "en-US",
                            { month: "long", day: "numeric", year: "numeric" },
                          )
                        : "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.death_date
                        ? new Date(emcee.death_date).toLocaleDateString(
                            "en-US",
                            { month: "long", day: "numeric", year: "numeric" },
                          )
                        : "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.debut_year || "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.hometown || "—"}
                    </td>

                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.created_at
                        ? new Date(emcee.created_at).toLocaleDateString(
                            "en-US",
                            { month: "long", day: "numeric", year: "numeric" },
                          )
                        : "—"}
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {emcee.updated_at
                        ? new Date(emcee.updated_at).toLocaleDateString(
                            "en-US",
                            { month: "long", day: "numeric", year: "numeric" },
                          )
                        : "—"}
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap sticky right-[90px] z-30 border-l border-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          emcee.status === "published"
                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                            : emcee.status === "unlisted"
                              ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                              : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                        }`}
                      >
                        {emcee.status}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-zinc-300 whitespace-nowrap sticky right-0 z-30 border-l border-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 min-w-[90px]">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={
                            emcee.slug ? `/emcees#${emcee.slug}` : "/emcees"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                          aria-label={`View ${emcee.stage_name || "emcee"}`}
                          title="View"
                        >
                          <Eye size={14} />
                        </Link>
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                          aria-label={`Edit ${emcee.stage_name || "emcee"}`}
                          title="Edit"
                          onClick={() => openEditSheet(emcee)}
                        >
                          <Pencil size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination footer always at the bottom of the container */}
          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{
              // Not sticky, just at the bottom of flex column
              boxShadow: "0 -2px 8px 0 rgba(0,0,0,0.12)",
            }}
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
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-zinc-800 ${pageSize === size ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-200"}`}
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
                {emcees.length} record{emcees.length === 1 ? "" : "s"}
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
              {addAvatarPreview ? (
                <Image
                  src={addAvatarPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add{" "}
                {addStageName ? (
                  <span className="text-red-500">{addStageName}</span>
                ) : (
                  "New Emcee"
                )}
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
              action={createEmcee}
              onAvatarChange={setAddAvatarPreview}
              onStageNameChange={setAddStageName}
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
              {editAvatarPreview ? (
                <Image
                  src={editAvatarPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit{" "}
                {editStageName ? (
                  <span className="text-red-500">{editStageName}</span>
                ) : (
                  "Emcee"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                {editEmcee?.id}
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {/* {isEditing ? (
              <p className="mb-4 text-sm text-zinc-400">Updating emcee...</p>
            ) : null} */}
            {editEmcee && (
              <EmceeForm
                key={editEmcee.id}
                action={updateEmcee}
                mode="edit"
                onAvatarChange={setEditAvatarPreview}
                onStageNameChange={setEditStageName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editEmcee.id,
                  stage_name: editEmcee.stage_name || "",
                  full_name: editEmcee.real_name || "",
                  aliases: editEmcee.aliases || "",
                  hometown: editEmcee.hometown || "",
                  birthdate: editEmcee.birthdate || "",
                  death_date: editEmcee.death_date || "",
                  sex: editEmcee.sex || "",
                  debut_year: editEmcee.debut_year || "",
                  bio: editEmcee.bio_markdown || "",
                  slug: editEmcee.slug || "",
                  avatar: editEmcee.avatar,
                  crews: editEmcee.crews,
                  socials: editEmcee.socials,
                  status: editEmcee.status,
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
