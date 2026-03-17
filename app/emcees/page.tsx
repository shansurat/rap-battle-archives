// app/emcees/page.tsx
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";

type EmceeTagRow = {
  tags: Array<{
    name: string;
  }>;
};

// --- 1. THE DATA FETCHER (Async) ---
async function EmceeGrid() {
  const supabase = await createClient();

  // Fetch emcees (removed the .eq filter temporarily!)
  const { data: emcees, error } = await supabase
    .from("emcees")
    .select(
      `
      id,
      stage_name,
      hometown,
      crew_affiliation,
      image_url,
      emcee_tags (
        tags ( name )
      )
    `,
    )
    .order("stage_name", { ascending: true });

  // Let's print the exact result to your VS Code terminal!
  console.log("SUPABASE ERROR:", error);
  console.log("SUPABASE DATA:", emcees);

  if (error) {
    return (
      <div className="text-red-500 text-center mt-10">
        Error: {error.message}
      </div>
    );
  }

  if (!emcees || emcees.length === 0) {
    return (
      <div className="text-yellow-500 text-center mt-10">
        Query successful, but zero emcees were found in the database.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {emcees?.map((emcee) => (
        <div
          key={emcee.id}
          className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden hover:border-red-600 transition-colors group cursor-pointer flex flex-col"
        >
          {/* Profile Image */}
          <div className="h-64 bg-zinc-800 relative overflow-hidden">
            {emcee.image_url ? (
              <Image
                src={emcee.image_url}
                alt={emcee.stage_name}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-zinc-600 font-bold uppercase">
                No Photo
              </div>
            )}
          </div>

          {/* Emcee Details */}
          <div className="p-5 flex flex-col flex-grow">
            <h2 className="text-2xl font-bold text-white mb-1">
              {emcee.stage_name}
            </h2>

            <div className="text-sm text-zinc-400 mb-4">
              {emcee.crew_affiliation && <p>🛡️ {emcee.crew_affiliation}</p>}
              {emcee.hometown && <p>📍 {emcee.hometown}</p>}
            </div>

            {/* Stylistic Tags */}
            <div className="flex flex-wrap gap-2 mt-auto">
              {emcee.emcee_tags?.map((et: EmceeTagRow) =>
                et.tags?.map((tag) => (
                  <span
                    key={tag.name}
                    className="bg-red-950 text-red-400 text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wider"
                  >
                    {tag.name}
                  </span>
                )),
              )}
            </div>
          </div>
        </div>
      ))}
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
