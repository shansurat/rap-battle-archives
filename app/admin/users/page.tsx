import { createClient } from "@/lib/supabase/server";

const formatHumanReadableDate = (value: string | null | undefined) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export default async function UserManagement() {
  const supabase = await createClient();

  // Fetch all profiles so you can manage them
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return <div>Error loading users.</div>;

  return (
    <div className="max-w-4xl">
      <p className="text-zinc-400 mb-8">
        Promote users to staff roles to allow them access to admin tools.
      </p>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden relative">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="p-4 border-r border-zinc-600/50">Username</th>
              <th className="p-4 border-r border-zinc-600/50">Current Role</th>
              <th className="p-4 border-r border-zinc-600/50">Joined</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {profiles?.map((profile) => (
              <tr
                key={profile.id}
                className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50 transition-colors"
              >
                <td className="p-4 font-medium text-white group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                  {profile.username || "Anonymous"}
                </td>
                <td className="p-4 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                  <span
                    className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                      profile.role === "superadmin"
                        ? "bg-red-900 text-red-200"
                        : profile.role === "admin"
                          ? "bg-orange-900 text-orange-200"
                          : "bg-zinc-700 text-zinc-300"
                    }`}
                  >
                    {profile.role}
                  </span>
                </td>
                <td className="p-4 text-zinc-500 text-sm group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                  {formatHumanReadableDate(profile.created_at)}
                </td>
                <td className="p-4 text-right group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                  {/* We will add a Server Action here later to change roles */}
                  <button className="text-red-500 text-sm hover:underline">
                    Edit Role
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
