// app/emcees/page.tsx
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";

type EmceeTagLink = {
  tags: Array<{
    name: string;
  }> | null;
};

type EmceeCrewLink = {
  crews: Array<{
    name: string;
  }> | null;
};

type EmceeImage = {
  public_url: string;
  alt_text: string | null;
};

type EmceeRow = {
  id: string;
  stage_name: string;
  hometown: string | null;
  aliases: string[] | null;
  status: string;
  avatar?: {
    public_url: string;
    alt_text?: string;
  } | null;
  emcee_tags: EmceeTagLink[] | null;
  emcee_crews: EmceeCrewLink[] | null;
};

// --- 1. THE DATA FETCHER (Async) ---
async function EmceeGrid() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("emcees")
    .select(
      `
        id,
        stage_name,
        hometown,
        aliases,
        status,
        avatar: images (
          public_url,
          alt_text
        ),
        emcee_crews (
          crews ( name )
        ),
        emcee_tags (
          tags ( name )
        )
      `,
    )
    .eq("status", "published")
    .order("stage_name", { ascending: true });

  if (error) {
    return (
      <div className="text-red-500 text-center mt-10">
        Error: {error.message}
      </div>
    );
  }

  const emcees: EmceeRow[] = data?.map((emcee) => ({
    ...emcee,
    // Take the first item from the array, or null if empty
    avatar: Array.isArray(emcee.avatar) ? emcee.avatar[0] : emcee.avatar,
  })) as EmceeRow[];

  if (!emcees || emcees.length === 0) {
    return (
      <div className="text-yellow-500 text-center mt-10">
        Query successful, but zero emcees were found in the database.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {(emcees as EmceeRow[]).map((emcee) => {
        const crewNames =
          emcee.emcee_crews
            ?.flatMap((entry) => entry.crews?.map((crew) => crew.name) || [])
            .filter((name): name is string => Boolean(name)) || [];

        const tagNames =
          emcee.emcee_tags
            ?.flatMap((entry) => entry.tags?.map((tag) => tag.name) || [])
            .filter((name): name is string => Boolean(name)) || [];

        const avatar = emcee.avatar ?? null;

        return (
          <div
            key={emcee.id}
            className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden hover:border-red-600 transition-colors group cursor-pointer flex flex-col"
          >
            <div className="h-64 bg-zinc-800 relative overflow-hidden">
              {avatar?.public_url ? (
                <Image
                  src={avatar.public_url}
                  alt={avatar.alt_text || emcee.stage_name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-zinc-600 font-bold uppercase">
                  No Photo
                </div>
              )}
            </div>

            <div className="p-5 flex flex-col flex-grow">
              <h2 className="text-2xl font-bold text-white mb-1">
                {emcee.stage_name}
              </h2>

              <div className="text-sm text-zinc-400 mb-4 space-y-1">
                {crewNames.length > 0 && <p>Teams: {crewNames.join(", ")}</p>}
                {emcee.aliases && emcee.aliases.length > 0 && (
                  <p>Also known as: {emcee.aliases.join(", ")}</p>
                )}
                {emcee.hometown && <p>From: {emcee.hometown}</p>}
              </div>

              <div className="flex flex-wrap gap-2 mt-auto">
                {tagNames.map((tagName) => (
                  <span
                    key={`${emcee.id}-${tagName}`}
                    className="bg-red-950 text-red-400 text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wider"
                  >
                    {tagName}
                  </span>
                ))}
                {/* is_active removed: no inactive badge */}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- 2. THE PAGE SHELL (Loads Instantly) ---
export default function EmceesRosterPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <header className="mb-12">
          <h1 className="text-5xl font-black uppercase tracking-tighter text-white">
            Official Roster
          </h1>
          <p className="text-zinc-400 mt-2 text-lg">
            The legends, the heavyweights, and the rookies.
          </p>
        </header>

        {/* Here is the magic! The header loads instantly, 
          while the Suspense boundary waits for Supabase to finish 
        */}
        <Suspense
          fallback={
            <div className="text-zinc-500 font-bold animate-pulse text-center mt-20 text-xl">
              Loading Legends...
            </div>
          }
        >
          <EmceeGrid />
        </Suspense>
      </div>
    </main>
  );
}
