"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search, Loader2 } from "lucide-react";
import { searchGlobal } from "@/app/search/actions";
import { useDebounce } from "use-debounce";

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery] = useDebounce(query, 300);
  const [results, setResults] = useState<{
    battles: any[];
    emcees: any[];
    events: any[];
    crews: any[];
  }>({ battles: [], emcees: [], events: [], crews: [] });
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults({ battles: [], emcees: [], events: [], crews: [] });
    }
  }, [open]);

  useEffect(() => {
    async function performSearch() {
      if (debouncedQuery.length < 2) {
        setResults({ battles: [], emcees: [], events: [], crews: [] });
        return;
      }
      setIsLoading(true);
      try {
        const data = await searchGlobal(debouncedQuery);
        setResults(data);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    }
    performSearch();
  }, [debouncedQuery]);

  const onSelect = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  const hasResults =
    results.battles.length > 0 ||
    results.emcees.length > 0 ||
    results.events.length > 0 ||
    results.crews.length > 0;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 text-sm text-neutral-400 bg-neutral-900/50 hover:bg-neutral-800 border border-neutral-800 rounded-none transition-colors"
      >
        <Search className="w-4 h-4" />
        <span className="hidden lg:inline-block">Search...</span>
        <kbd className="hidden lg:inline-flex items-center gap-1 ml-2 font-sans text-[10px] uppercase tracking-widest px-1.5 py-0.5 bg-neutral-800 text-neutral-500">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      {/* For mobile icon only if desired */}
      <button
        onClick={() => setOpen(true)}
        className="md:hidden flex items-center justify-center w-10 h-10 text-neutral-400 hover:text-white transition-colors"
      >
        <Search className="w-5 h-5" />
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Global Command Menu"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-[640px] bg-black border border-neutral-800 shadow-2xl z-[100] rounded-none overflow-hidden"
      >
        <div className="flex items-center border-b border-neutral-800 px-3">
          <Search className="w-5 h-5 text-neutral-500 mr-2 shrink-0" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search battles, emcees, events..."
            className="w-full h-14 bg-transparent text-white placeholder:text-neutral-500 border-none outline-none text-base"
          />
          {isLoading && <Loader2 className="w-5 h-5 text-neutral-500 animate-spin" />}
        </div>

        <Command.List className="max-h-[60vh] overflow-y-auto p-2 custom-scrollbar">
          <Command.Empty className="py-6 text-center text-sm text-neutral-500">
            {query.length < 2 ? "Type at least 2 characters to search." : "No results found."}
          </Command.Empty>

          {results.emcees.length > 0 && (
            <Command.Group heading={<div className="px-2 py-1.5 text-xs font-bold uppercase tracking-widest text-neutral-500">Emcees</div>}>
              {results.emcees.map((emcee) => (
                <Command.Item
                  key={emcee.slug}
                  onSelect={() => onSelect(`/emcee/${emcee.slug}`)}
                  className="px-2 py-2 text-sm text-neutral-200 cursor-pointer hover:bg-neutral-900 aria-selected:bg-neutral-900 transition-colors flex items-center gap-2"
                >
                  {emcee.stage_name}
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {results.battles.length > 0 && (
            <Command.Group heading={<div className="px-2 py-1.5 text-xs font-bold uppercase tracking-widest text-neutral-500 mt-2 border-t border-neutral-900 pt-3">Battles</div>}>
              {results.battles.map((battle) => (
                <Command.Item
                  key={battle.slug}
                  onSelect={() => onSelect(`/battle/${battle.slug}`)}
                  className="px-2 py-2 text-sm text-neutral-200 cursor-pointer hover:bg-neutral-900 aria-selected:bg-neutral-900 transition-colors flex items-center gap-2"
                >
                  {battle.name}
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {results.events.length > 0 && (
            <Command.Group heading={<div className="px-2 py-1.5 text-xs font-bold uppercase tracking-widest text-neutral-500 mt-2 border-t border-neutral-900 pt-3">Events</div>}>
              {results.events.map((event) => (
                <Command.Item
                  key={event.slug}
                  onSelect={() => onSelect(`/event/${event.slug}`)}
                  className="px-2 py-2 text-sm text-neutral-200 cursor-pointer hover:bg-neutral-900 aria-selected:bg-neutral-900 transition-colors flex items-center gap-2"
                >
                  {event.event_name}
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {results.crews.length > 0 && (
            <Command.Group heading={<div className="px-2 py-1.5 text-xs font-bold uppercase tracking-widest text-neutral-500 mt-2 border-t border-neutral-900 pt-3">Crews</div>}>
              {results.crews.map((crew) => (
                <Command.Item
                  key={crew.slug}
                  onSelect={() => onSelect(`/crew/${crew.slug}`)}
                  className="px-2 py-2 text-sm text-neutral-200 cursor-pointer hover:bg-neutral-900 aria-selected:bg-neutral-900 transition-colors flex items-center gap-2"
                >
                  {crew.name}
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
      </Command.Dialog>
      
      <style dangerouslySetInnerHTML={{__html: `
        [cmdk-dialog-overlay] {
          background: rgba(0, 0, 0, 0.8);
          position: fixed;
          inset: 0;
          z-index: 99;
          backdrop-filter: blur(4px);
        }
      `}} />
    </>
  );
}
