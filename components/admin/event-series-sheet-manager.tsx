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
import EventSeriesForm from "@/components/admin/forms/event-series-form";
import { createEventSeriesAction, updateEventSeriesAction, deleteEventSeriesAction } from "@/app/admin/event-series/actions";
import { Loader2, FileText, Calendar, ExternalLink, Trash2 } from "@/components/ui/icons";
import { toast } from "sonner";
import Link from "next/link";
import Image from "next/image";
import EventSeriesEventsTab from "@/components/admin/sections/event-series-events-tab";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";

const seriesSelectQuery = `
      id,
      organization_id,
      name,
      slug,
      status,
      description,
      created_at,
      updated_at,
      organization:organizations!event_series_organization_id_fkey(
        id,
        name,
        slug,
        logo_image:logo_id(public_url, alt_text)
      )
    `;

function mapSeriesRow(row: any) {
  const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
  const organization = leagueRow ? {
    id: leagueRow.id,
    name: leagueRow.name,
    slug: leagueRow.slug,
    logo: leagueRow.logo_image ? { public_url: leagueRow.logo_image.public_url, alt_text: leagueRow.logo_image.alt_text || undefined } : null,
  } : null;
  return {
    ...row,
    organization,
    logo: organization?.logo || null,
  };
}

export function EventSeriesSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = ((viewId?.startsWith("esr-") || viewId?.startsWith("es-")) ? viewId : null) || searchParams.get("edit-series");
  const isAdding = searchParams.get("add-event-series") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "events">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isSeriesLoading, setIsSeriesLoading] = useState(false);
  const { isLoading: loadingLeagues } = useLeagueOptions();
  const isLoading = isSeriesLoading || loadingLeagues;
  const [editName, setEditName] = useState<string>("");
  const [editSlug, setEditSlug] = useState<string>("");

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-series");
    params.delete("add-event-series");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditName("");
      setEditSlug("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchSeries = async () => {
        setIsSeriesLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("event_series")
          .select(seriesSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          const mapped = mapSeriesRow(data);
          setInitialData(mapped);
          setEditName(mapped.name || "");
          setEditSlug(mapped.slug || "");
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
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 flex flex-col gap-0"
      >
        <div className="flex flex-col border-b border-neutral-800 shrink-0">
          <SheetHeader 
            className="px-6 py-4 border-none items-center"
            right={
              <div className="flex items-center gap-2">
                {!isAdding && initialData?.slug && (
                  <Link
                    href={`/event-series/${initialData.slug}`}
                    target="_blank"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-400"
                    title="View public series page"
                  >
                    <ExternalLink size={18} />
                  </Link>
                )}
                {!isAdding && editId && (
                  <button
                    onClick={async () => {
                      if (window.confirm("Are you sure you want to delete this event series? This action cannot be undone.")) {
                        const res = await deleteEventSeriesAction(editId);
                        if (res.ok) {
                          toast.success("Event series deleted");
                          mutate("admin-event-series");
                          closeSheet();
                        } else {
                          toast.error(res.error || "Failed to delete event series");
                        }
                      }
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300"
                    title="Delete event series"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            }
          >
            <div className="flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : initialData?.logo?.public_url ? (
                  <Image
                    src={initialData.logo.public_url}
                    alt={editName || "Event Series"}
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
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Event Series" : (editName || "Edit Event Series")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new series record." : (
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
            <div className="flex border-t border-neutral-800 bg-black overflow-hidden relative">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                onMouseDown={(e) => e.preventDefault()}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                onMouseDown={(e) => e.preventDefault()}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 transition-all ${activeTab === "events" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Calendar size={14} className={activeTab === "events" ? "text-neutral-300" : "text-neutral-600"} />
                Events
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-neutral-300" />
                <p className="text-sm text-neutral-500">Loading series details...</p>
              </div>
            </div>
          ) : activeTab === "details" ? (
            <div className="h-full">
              {isAdding ? (
                <EventSeriesForm
                  action={async (formData) => {
                    const res = await createEventSeriesAction(formData);
                    if (res.ok) {
                      mutate("admin-event-series");
                      closeSheet();
                    }
                    return res;
                  }}
                  onClose={closeSheet}
                  onNameChange={setEditName}
                  onSlugChange={setEditSlug}
                />
              ) : initialData ? (
                <EventSeriesForm
                  key={initialData.id}
                  action={async (formData) => {
                    const res = await updateEventSeriesAction(formData);
                    if (res.ok) mutate("admin-event-series");
                    return res;
                  }}
                  mode="edit"
                  onNameChange={setEditName}
                  onSlugChange={setEditSlug}
                  onClose={closeSheet}
                  initialValues={{
                    id: initialData.id,
                    organization_id: initialData.organization_id || "",
                    name: initialData.name || "",
                    slug: initialData.slug || "",
                    status: initialData.status || "draft",
                    description: initialData.description || "",
                  }}
                />
              ) : null}
            </div>
          ) : (
            <div className="h-full">
              {initialData && (
                <EventSeriesEventsTab seriesId={initialData.id} />
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
