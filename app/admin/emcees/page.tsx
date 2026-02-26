import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";

export default async function EmceesManagementPage() {
  const supabase = await createClient();

  const { data: emcees, error } = await supabase
    .from("emcees")
    .select(
      "id, image_url, stage_name, real_name, aliases, sex, birthdate, debut_year, bio_markdown, is_active, is_official_roster",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="w-full">
        <h1 className="text-3xl font-bold mb-3">Emcees</h1>
        <p className="text-red-400">Error loading emcees: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Emcees</h1>
          <p className="text-zinc-400 mt-1 text-sm">
            View and manage the official roster entries.
          </p>
        </div>

        <Link
          href="/admin/emcees/add"
          className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
        >
          Add New Emcee
        </Link>
      </div>

      {!emcees || emcees.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 text-zinc-400">
          No emcees found yet. Add your first emcee to populate the roster.
        </div>
      ) : (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-auto max-h-[calc(100vh-220px)]">
          <table className="w-full min-w-[1450px] text-left text-sm">
            <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
              <tr>
                <th className="p-2.5 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 min-w-[140px]">
                  ID
                </th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 left-[140px] z-50 bg-zinc-800 min-w-[72px]">
                  Avatar
                </th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 left-[212px] z-50 bg-zinc-800 min-w-[170px]">
                  Stage Name
                </th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Real Name</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Aliases</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Sex</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Birthdate</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Debut Year</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Bio</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Is Active</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800">Is Official Roster</th>
                <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 min-w-[100px] border-l border-zinc-700">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {emcees.map((emcee) => (
                <tr
                  key={emcee.id}
                  className="group hover:bg-zinc-800/50 transition-colors"
                >
                  <td className="p-2.5 text-zinc-400 text-xs font-mono whitespace-nowrap sticky left-0 z-30 bg-zinc-900 group-hover:bg-zinc-800/50 min-w-[140px]">
                    {emcee.id}
                  </td>
                  <td className="p-2.5 sticky left-[140px] z-30 bg-zinc-900 group-hover:bg-zinc-800/50 min-w-[72px]">
                    <div className="h-9 w-9 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 relative">
                      {emcee.image_url ? (
                        <Image
                          src={emcee.image_url}
                          alt={emcee.stage_name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-zinc-400">
                          N/A
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="p-2.5 font-semibold text-white whitespace-nowrap sticky left-[212px] z-30 bg-zinc-900 group-hover:bg-zinc-800/50 min-w-[170px]">
                    {emcee.stage_name}
                  </td>
                  <td className="p-2.5 text-zinc-300 whitespace-nowrap">{emcee.real_name || "—"}</td>
                  <td className="p-2.5 text-zinc-300 whitespace-nowrap">{emcee.aliases || "—"}</td>
                  <td className="p-2.5 text-zinc-300 whitespace-nowrap">{emcee.sex || "—"}</td>
                  <td className="p-2.5 text-zinc-300 whitespace-nowrap">{emcee.birthdate || "—"}</td>
                  <td className="p-2.5 text-zinc-300 whitespace-nowrap">{emcee.debut_year || "—"}</td>
                  <td className="p-2.5 text-zinc-300 max-w-xs truncate" title={emcee.bio_markdown || ""}>
                    {emcee.bio_markdown || "—"}
                  </td>
                  <td className="p-2.5 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                        emcee.is_active
                          ? "bg-emerald-900 text-emerald-200"
                          : "bg-zinc-700 text-zinc-300"
                      }`}
                    >
                      {emcee.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="p-2.5 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                        emcee.is_official_roster
                          ? "bg-red-900 text-red-200"
                          : "bg-zinc-700 text-zinc-300"
                      }`}
                    >
                      {emcee.is_official_roster ? "Official" : "Hidden"}
                    </span>
                  </td>
                  <td className="p-2.5 whitespace-nowrap sticky right-0 z-30 bg-zinc-900 group-hover:bg-zinc-800/50 border-l border-zinc-800 min-w-[100px]">
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-zinc-800 text-zinc-200 border border-zinc-700 hover:bg-zinc-700 transition-colors"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
