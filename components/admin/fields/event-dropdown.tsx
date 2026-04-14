"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type EventOption = {
  id: string;
  event_name: string;
  date: string | null;
  venue_name: string | null;
};

type EventDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (eventId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  excludeEventId?: string;
  onDisabledChange?: (disabled: boolean) => void;
};

export default function EventDropdown({
  id = "event_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select event",
  triggerClassName,
  excludeEventId,
  onDisabledChange,
}: EventDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [eventOptions, setEventOptions] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);

  const isDisabled = loading || eventOptions.length === 0;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredEventOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    
    if (!query) {
      return eventOptions;
    }

    return eventOptions.filter((event) => 
      event.event_name.toLowerCase().includes(query) || 
      (event.venue_name && event.venue_name.toLowerCase().includes(query))
    );
  }, [eventOptions, search]);

  const visibleEventOptions = useMemo(
    () => filteredEventOptions.slice(0, 10),
    [filteredEventOptions],
  );

  const selectedEvent = eventOptions.find((event) => event.id === value) || null;

  useEffect(() => {
    const supabase = createClient();

    const loadEvents = async () => {
      setLoading(true);
      let query = supabase
        .from("events")
        .select("id, event_name, date, venue_name")
        .order("date", { ascending: false, nullsFirst: false })
        .limit(1000);

      if (excludeEventId) {
        query = query.neq("id", excludeEventId);
      }

      const { data, error } = await query;

      if (!error && data) {
        setEventOptions(data);
      }
      setLoading(false);
    };

    loadEvents();
  }, [excludeEventId]);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSearch("");
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          data-slot="input-group-control"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={loading || eventOptions.length === 0}
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed",
            triggerClassName,
          )}
        >
          {selectedEvent ? (
            <span className="truncate text-left">{selectedEvent.event_name}</span>
          ) : (
            <span className="truncate text-zinc-400">
              {loading ? "Loading events..." : eventOptions.length === 0 ? "No available events" : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected event"
                className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-zinc-500 opacity-70 transition-colors hover:text-zinc-400"
                onClick={(e) => {
                  e.stopPropagation();
                  onValueChange("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    onValueChange("");
                  }
                }}
              >
                <X className="h-4 w-4" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 opacity-70" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] min-w-[var(--radix-popper-anchor-width)] p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search event..."
            value={search}
            onValueChange={setSearch}
            className="focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>No event found.</CommandEmpty>
            <CommandGroup>
              {visibleEventOptions.map((event) => (
                <CommandItem
                  key={event.id}
                  value={event.id}
                  className={
                    value === event.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white"
                  }
                  onSelect={() => {
                    onValueChange(event.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {event.event_name}
                      </span>
                      <span className="truncate text-xs text-zinc-500">
                        {event.date ? new Date(event.date).toLocaleDateString() : "Date TBD"}
                        {event.venue_name ? ` • ${event.venue_name}` : ""}
                      </span>
                    </span>
                    {value === event.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
