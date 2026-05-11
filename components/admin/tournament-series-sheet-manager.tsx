"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import TournamentSeriesForm from "@/components/admin/forms/tournament-series-form";
import { createTournamentSeriesAction, updateTournamentSeriesAction } from "@/app/admin/tournament-series/actions";
import { Loader2, FileText, Trophy, ExternalLink } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import TournamentSeriesTournamentsTab from "@/components/admin/sections/tournament-series-tournaments-tab";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";

const seriesSelectQuery = `
      id,
      organization_id,
      name,
      slug,
      status,
      description,
      logo_id,
      created_at,
      updated_at,
      organization:organizations!tournament_series_organization_id_fkey(
        id,
        name,
        slug,
        logo_image:logo_id(public_url, alt_text)
      ),
      logo_image:images!tournament_series_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url)
    `;

function mapSeriesRow(row: any) {
  return {
    ...row,
    organization: (() => {
      const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
      if (!leagueRow) return null;
      return {
        id: leagueRow.id,
        name: leagueRow.name,
        slug: leagueRow.slug,
        logo: leagueRow.logo_image ? { public_url: leagueRow.logo_image.public_url, alt_text: leagueRow.logo_image.alt_text || undefined } : null,
      };
    })(),
    logo: row.logo_image ? {
      id: row.logo_image.id,
      public_url: row.logo_image.public_url,
      alt_text: row.logo_image.alt_text || undefined,
      caption: row.logo_image.caption || undefined,
      credit: row.logo_image.credit || undefined,
      source_url: row.logo_image.source_url || undefined,
    } : null,
  };
}

export function TournamentSeriesSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("tns-") ? viewId : null) || searchParams.get("edit-tournament-series");
  const isAdding = searchParams.get("add-series") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "tournaments">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isSeriesLoading, setIsSeriesLoading] = useState(false);
  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const isLoading = isSeriesLoading || isLoadingOrgs;
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-tournament-series");
    params.delete("add-series");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditLogoPreview(null);
      setEditName("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchSeries = async () => {
        setIsSeriesLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("tournament_series")
          .select(seriesSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          const mapped = mapSeriesRow(data);
          setInitialData(mapped);
          setEditLogoPreview(mapped.logo?.public_url || null);
          setEditName(mapped.name || "");
        }
        setIsSeriesLoading(false);
      };
      fetchSeries();
    }
  }, [editId]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none gap-0"
      >
        {isAdding ? (
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                <Trophy className="h-6 w-6 text-zinc-600" />
              </div>
              <div>
                <SheetTitle className="text-zinc-100 mt-0">New Tournament Series</SheetTitle>
                <SheetDescription className="text-zinc-400">
                  Create a series without leaving the list.
                </SheetDescription>
              </div>
            </SheetHeader>
            <div className="overflow-y-auto flex-1">
              <TournamentSeriesForm
                action={async (formData) => {
                  const res = await createTournamentSeriesAction(formData);
                  if (res.ok) {
                    mutate("admin-tournament-series");
                    closeSheet();
                  }
                  return res;
                }}
                onClose={closeSheet}
              />
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader
              className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-2"
              right={
                initialData?.slug ? (
                  <Link
                    href={`/tournament-series/${initialData.slug}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                    title="Open public series page"
                  >
                    <ExternalLink size={16} />
                  </Link>
                ) : null
              }
            >
              <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt="Preview"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <Trophy className="h-5 w-5 text-zinc-600" />
                )}
              </div>
              <div>
                <SheetTitle className="text-zinc-100 mt-0">
                  {editName || initialData?.name || "Tournament Series"}
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                  {editId || "—"}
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
                  onClick={() => setActiveTab("tournaments")}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "tournaments" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                >
                  <Trophy size={14} />
                  Tournaments
                </button>
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto">
              {isLoading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-zinc-800" />
                </div>
              ) : activeTab === "details" ? (
                initialData && (
                  <TournamentSeriesForm
                    key={initialData.id}
                    action={async (formData) => {
                      const res = await updateTournamentSeriesAction(formData);
                      if (res.ok) mutate("admin-tournament-series");
                      return res;
                    }}
                    mode="edit"
                    onLogoChange={setEditLogoPreview}
                    onNameChange={setEditName}
                    onClose={closeSheet}
                    initialValues={{
                      id: initialData.id,
                      organization_id: initialData.organization_id || "",
                      name: initialData.name || "",
                      slug: initialData.slug || "",
                      status: initialData.status || "draft",
                      description: initialData.description || "",
                      logo: initialData.logo || null,
                    }}
                  />
                )
              ) : (
                initialData && (
                  <TournamentSeriesTournamentsTab seriesId={initialData.id} />
                )
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
