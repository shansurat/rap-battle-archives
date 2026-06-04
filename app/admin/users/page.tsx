import { createClient } from "@/lib/supabase/server";

const formatHumanReadableDate = (value: string | null | undefined) => {
  if (!value) return <span className="text-neutral-500">—</span>;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return <span className="text-neutral-500">—</span>;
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
      <p className="text-neutral-400 mb-8">
        Promote users to staff roles to allow them access to admin tools.
      </p>

      <div className="bg-neutral-900 border border-neutral-800 rounded-none overflow-hidden relative">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold sticky top-0 z-40">
            <tr>
              <th className="p-3 border-r border-neutral-600/50 text-left">Username</th>
              <th className="p-3 border-r border-neutral-600/50 text-left">Current Role</th>
              <th className="p-3 border-r border-neutral-600/50 text-left">Joined</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {profiles?.map((profile) => (
              <tr
                key={profile.id}
                className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50 transition-colors"
              >
                <td className="p-3 font-medium text-sm text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                  {profile.username || <span className="text-neutral-500 font-sans">—</span>}
                </td>
                <td className="p-3 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                  <span
                    className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider ${
                      profile.role === "superadmin"
                        ? "bg-white text-black/20 text-neutral-400 border border-purple-500/30"
                        : profile.role === "admin"
                          ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                          : "bg-neutral-700/30 text-neutral-400 border border-neutral-600/30"
                    }`}
                  >
                    {profile.role}
                  </span>
                </td>
                <td className="p-3 text-neutral-300 text-xs group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                  {formatHumanReadableDate(profile.created_at)}
                </td>
                <td className="p-3 text-right group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                  {/* We will add a Server Action here later to change roles */}
                  <button className="text-neutral-300 text-xs font-medium hover:underline">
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
