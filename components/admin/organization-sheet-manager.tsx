"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import useSWR, { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import LeagueForm from "@/components/admin/forms/organization-form";
import { createLeagueAction, updateLeagueAction } from "@/app/admin/organizations/actions";
import { Mic2, Loader2, Calendar, Trophy, FileText, ExternalLink } from "@/components/ui/icons";
import Image from "next/image";
import Link from "next/link";
import { LoadingState } from "@/components/ui/loading-state";
import AdminTableFooter from "@/components/admin/admin-table-footer";

export function OrganizationSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("org-") ? viewId : (pathname.startsWith("/admin/organizations") ? viewId : null)) || searchParams.get("edit-organization");
  const isAdding = searchParams.get("add-organization") === "true";
  const providedName = searchParams.get("name");
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "events" | "tournaments">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Pagination for events
  const [eventPage, setEventPage] = useState(1);
  const [eventPageSize, setEventPageSize] = useState(50);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    const currentView = params.get("view");
    if (currentView?.startsWith("org-") || pathname === "/admin/organizations") {
      params.delete("view");
    }
    params.delete("edit-organization");
    params.delete("add-organization");
    params.delete("name");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditName("");
      setEditSlug("");
      setEditLogoPreview(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchOrg = async () => {
        setIsLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("organizations")
          .select(`
            *,
            logo_image:logo_id (
              id,
              public_url,
              alt_text,
              caption,
              credit,
              source_url
            ),
            socials
          `)
          .eq("id", editId)
          .single();

        if (data && !error) {
          setInitialData({
            ...data,
            aliases: Array.isArray(data.aliases) ? data.aliases.join(", ") : data.aliases || "",
            socials: Object.entries(data.socials || {}).map(([platform, url]) => ({
              platform,
              url,
            })),
            logo: data.logo_image
              ? {
                id: data.logo_image.id,
                public_url: data.logo_image.public_url,
                alt_text: data.logo_image.alt_text || undefined,
                caption: data.logo_image.caption || undefined,
                credit: data.logo_image.credit || undefined,
                source_url: data.logo_image.source_url || undefined,
              }
              : null,
          });
          setEditName(data.name || "");
          setEditSlug(data.slug || "");
          setEditLogoPreview(data.logo_image?.public_url || null);
        }
        setIsLoading(false);
      };
      fetchOrg();
    }
  }, [editId]);

  const { data: orgEvents, isLoading: loadingEvents } = useSWR(
    editId && activeTab === "events"
      ? ["organization_events", editId]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const [directRes, junctionRes] = await Promise.all([
        supabase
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
          .order("date", { ascending: false }),
        supabase
          .from("event_organizations")
          .select(`
            event:events(
              id,
              event_name,
              slug,
              date,
              status,
              logo_image:images!events_logo_id_fkey(public_url)
            )
          `)
          .eq("organization_id", id),
      ]);

      if (directRes.error) throw directRes.error;

      const byId = new Map<string, any>();
      for (const row of directRes.data || []) {
        byId.set(row.id, row);
      }
      if (!junctionRes.error && junctionRes.data) {
        for (const item of junctionRes.data as Array<{ event?: any }>) {
          const ev = Array.isArray(item.event) ? item.event[0] : item.event;
          if (ev?.id && !byId.has(ev.id)) {
            byId.set(ev.id, ev);
          }
        }
      }

      return Array.from(byId.values()).sort((a, b) => {
        if (!a.date && !b.date) return 0;
        if (!a.date) return 1;
        if (!b.date) return -1;
        return b.date.localeCompare(a.date);
      });
    }
  );

  const { data: orgTournaments, isLoading: loadingTournaments } = useSWR(
    editId && activeTab === "tournaments"
      ? ["organization_tournaments", editId]
      : null,
    async ([, id]) => {
      const supabase = createClient();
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
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    }
  );

  const paginatedEvents = useMemo(() => {
    if (!orgEvents) return [];
    const start = (eventPage - 1) * eventPageSize;
    return orgEvents.slice(start, start + eventPageSize);
  }, [orgEvents, eventPage, eventPageSize]);

  const totalEventPages = orgEvents ? Math.ceil(orgEvents.length / eventPageSize) : 1;

  const handleAction = async (formData: FormData) => {
    if (editId) {
      formData.set("organization_id", editId);
    }

    const result = editId
      ? await updateLeagueAction(formData)
      : await createLeagueAction(formData);

    if (result.ok) {
      mutate("admin-organizations");
      mutate("dropdown-league-options");
      closeSheet();
    }
    return result;
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col"
      >
        <div className="flex flex-col border-b border-neutral-800 shrink-0">
          <SheetHeader
            className="px-6 py-4 border-none items-center"
            right={
              !isAdding && initialData?.slug && (
                <Link
                  href={`/leagues/${initialData.slug}`}
                  target="_blank"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                    title="View public profile"
                >
                  <ExternalLink size={18} />
                </Link>
              )
            }
          >
            <div className="flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt={editName || providedName || "Logo"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  (() => {
                    const headerName = editName || providedName;
                    return (
                      <div
                        className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                        style={{
                          backgroundColor: headerName
                            ? `hsl(${Math.abs(headerName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                            : "#27272a",
                        }}
                      >
                        {(headerName || "O").charAt(0)}
                      </div>
                    );
                  })()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Organization" : (
                    <>
                      {editName || providedName || "Edit Organization"}
                      {initialData?.abbreviation && (
                        <span className="ml-2 text-neutral-500 font-mono text-xs font-normal uppercase tracking-widest opacity-70">
                          [{initialData.abbreviation}]
                        </span>
                      )}
                    </>
                  )}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new organization record." : (
                      <span className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </span>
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
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 border-l border-neutral-800 transition-all ${activeTab === "events" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Calendar size={14} className={activeTab === "events" ? "text-neutral-300" : "text-neutral-600"} />
                Events
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tournaments")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 border-l border-neutral-800 transition-all ${activeTab === "tournaments" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Trophy size={14} className={activeTab === "tournaments" ? "text-neutral-300" : "text-neutral-600"} />
                Tournaments
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {activeTab === "details" && (
            <div className="h-full overflow-y-auto">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">Loading league...</p>
                  </div>
                </div>
              ) : (
                <LeagueForm
                  key={editId || "add"}
                  mode={isAdding ? "add" : "edit"}
                  initialValues={initialData || {}}
                  action={handleAction}
                  onNameChange={setEditName}
                  onSlugChange={setEditSlug}
                  onLogoChange={setEditLogoPreview}
                  onClose={closeSheet}
                />
              )}
            </div>
          )}

          {activeTab === "events" && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                {loadingEvents ? (
                  <div className="space-y-3">
                    <LoadingState message="Loading Data..." />
</div>
                ) : orgEvents && orgEvents.length > 0 ? (
                  paginatedEvents.map((event: any) => (
                    <div
                      key={event.id}
                      className="flex items-center p-3 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800 transition-colors"
                    >
                      <div className="relative w-10 h-10 rounded-none border border-neutral-700 bg-black overflow-hidden shrink-0 mr-3">
                        {event.logo_image?.public_url ? (
                          <Image
                            src={event.logo_image.public_url}
                            alt={event.event_name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-neutral-600">
                            EV
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-neutral-100 truncate">
                          {event.event_name}
                        </h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider">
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
                            className={`text-[9px] px-1.5 py-0.5 rounded-none font-bold uppercase tracking-widest ${event.status === "published"
                              ? "bg-green-950/30 text-green-500 border border-green-900/50"
                              : event.status === "unlisted"
                                ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                                : "bg-neutral-800 text-neutral-500 border border-neutral-700"
                              }`}
                          >
                            {event.status}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/admin/events?id=${event.id}`}
                        className="ml-3 p-2 text-neutral-500 hover:text-white"
                      >
                        <ExternalLink size={14} />
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center text-neutral-500">No events found.</div>
                )}
              </div>
              {orgEvents && orgEvents.length > 0 && (
                <div className="shrink-0 border-t border-neutral-800 bg-black/50">
                  <AdminTableFooter
                    page={eventPage}
                    totalPages={totalEventPages}
                    pageSize={eventPageSize}
                    pageSizeOptions={[50, 100, 200]}
                    totalItems={orgEvents.length}
                    onPageChange={setEventPage}
                    onPageSizeChange={(nextSize) => {
                      setEventPageSize(nextSize);
                      setEventPage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === "tournaments" && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                {loadingTournaments ? (
                  <div className="space-y-3">
                    <LoadingState message="Loading Data..." />
</div>
                ) : orgTournaments && orgTournaments.length > 0 ? (
                  orgTournaments.map((tournament: any) => (
                    <div
                      key={tournament.id}
                      className="flex items-center p-3 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800 transition-colors"
                    >
                      <div className="relative w-10 h-10 rounded-none border border-neutral-700 bg-black overflow-hidden shrink-0 mr-3">
                        {tournament.logo_image?.public_url ? (
                          <Image
                            src={tournament.logo_image.public_url}
                            alt={tournament.name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-neutral-600">
                            TR
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-neutral-100 truncate">
                          {tournament.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-none font-bold uppercase tracking-widest ${tournament.status === "published"
                              ? "bg-green-950/30 text-green-500 border border-green-900/50"
                              : tournament.status === "unlisted"
                                ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                                : "bg-neutral-800 text-neutral-500 border border-neutral-700"
                              }`}
                          >
                            {tournament.status}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/admin/tournaments?id=${tournament.id}`}
                        className="ml-3 p-2 text-neutral-500 hover:text-white"
                      >
                        <ExternalLink size={14} />
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center text-neutral-500">No tournaments found.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
