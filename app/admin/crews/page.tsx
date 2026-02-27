import { createClient } from "@/lib/supabase/server";
import Link from "next/link";

export default async function AdminCrewsPage() {
  const supabase = await createClient();

  const { data: crews, error } = await supabase
    .from("crews")
    .select("id, name, aliases, description, founded_year, region, country")
    .order("name", { ascending: true });

  return (
    <div className="w-full space-y-8">
      <section className="space-y-4">
        <div className="border-b border-zinc-800 pb-3 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Crews</h1>
            <p className="text-sm text-zinc-400 mt-1">
              View and add crews for emcee affiliations.
            </p>
          </div>
          <Link
            href="/admin/crews/add"
            className="bg-red-600 text-white text-sm font-semibold px-4 py-2 rounded hover:bg-red-500 transition-colors"
          >
            Add New Crew
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        {error ? (
          <p className="text-sm text-red-400">Failed to load crews.</p>
        ) : !crews || crews.length === 0 ? (
          <p className="text-sm text-zinc-400">
            No crews yet. Add your first crew above.
          </p>
        ) : (
          <div className="overflow-x-auto border border-zinc-800 rounded-lg">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400 uppercase text-xs">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Aliases</th>
                  <th className="p-3">Region</th>
                  <th className="p-3">Country</th>
                  <th className="p-3">Founded Year</th>
                  <th className="p-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {crews.map((crew) => (
                  <tr key={crew.id} className="hover:bg-zinc-900/50">
                    <td className="p-3 font-medium text-white">{crew.name}</td>
                    <td className="p-3 text-zinc-300">
                      {crew.aliases?.join(", ") || "—"}
                    </td>
                    <td className="p-3 text-zinc-300">{crew.region || "—"}</td>
                    <td className="p-3 text-zinc-300">{crew.country || "—"}</td>
                    <td className="p-3 text-zinc-300">
                      {crew.founded_year || "—"}
                    </td>
                    <td className="p-3 text-zinc-300">
                      {crew.description || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
