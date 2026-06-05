"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import TournamentSeriesForm from "@/components/admin/forms/tournament-series-form";
import { createTournamentSeriesAction, updateTournamentSeriesAction } from "@/app/admin/tournament-series/actions";
import { Loader2, FileText, Trophy, ExternalLink } from "@/components/ui/icons";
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
  const [isSeriesLoading, setIsSeriesLoading] = useState(!!editId);
  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const isLoading = isSeriesLoading || isLoadingOrgs;
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editSlug, setEditSlug] = useState<string>("");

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
      setEditSlug("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId && isOpen) {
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
          setEditName(mapped.name || "");
          setEditSlug(mapped.slug || "");
          if (mapped.logo?.public_url) {
            setEditLogoPreview(mapped.logo.public_url);
          }
        }
        setIsSeriesLoading(false);
      };
      fetchSeries();
    }
  }, [editId, isOpen]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col"
      >
        <div className="flex h-full flex-col overflow-hidden">
          <SheetHeader
            className="px-6 py-4 border-b border-neutral-800 items-center shrink-0"
            right={!isAdding && initialData?.slug && (
              <Link
                href={`/tournament-series/${initialData.slug}`}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                title="Open public series page"
              >
                <ExternalLink size={16} />
              </Link>
            )}
          >
            <div className="flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt={editName || "Logo"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                    style={{
                      backgroundColor: editName
                        ? `hsl(${Math.abs(editName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                        : "#27272a",
                    }}
                  >
                    {(editName || "S").charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 text-left">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Tournament Series" : (editName || "Edit Tournament Series")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new tournament series record." : (
                      <div className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </div>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          {!isAdding && editId && (
            <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tournaments")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "tournaments" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Trophy size={14} className={activeTab === "tournaments" ? "text-neutral-300" : "text-neutral-600"} />
                Tournaments
              </button>
            </div>
          )}

          <div className="flex-1 overflow-hidden">
            {activeTab === "details" && (
              <div className="h-full overflow-y-auto">
                {isLoading ? (
                  <div className="p-8 flex items-center justify-center h-full">
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                      <p className="text-sm text-neutral-500">Loading tournament series...</p>
                    </div>
                  </div>
                ) : (
                  <TournamentSeriesForm
                    key={initialData?.id || editId || "add"}
                    action={async (formData) => {
                      const res = isAdding ? await createTournamentSeriesAction(formData) : await updateTournamentSeriesAction(formData);
                      if (res.ok) {
                        mutate("admin-tournament-series");
                        closeSheet();
                      }
                      return res;
                    }}
                    mode={isAdding ? "add" : "edit"}
                    onLogoChange={setEditLogoPreview}
                    onNameChange={setEditName}
                    onSlugChange={setEditSlug}
                    onClose={closeSheet}
                    initialValues={initialData || {}}
                  />
                )}
              </div>
            )}

            {activeTab === "tournaments" && !isAdding && initialData && (
              <div className="flex flex-col h-full overflow-hidden">
                <TournamentSeriesTournamentsTab seriesId={initialData.id} />
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
