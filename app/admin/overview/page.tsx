import Link from "next/link";

const sections = [
  {
    href: "/admin/organizations",
    title: "Organizations",
    description: "Maintain organization records, leagues, and coverage.",
  },
  {
    href: "/admin/divisions",
    title: "Divisions",
    description: "Manage division records and publishing state.",
  },
  {
    href: "/admin/events",
    title: "Events",
    description: "Manage event entries and scheduling details.",
  },
  {
    href: "/admin/tournaments",
    title: "Tournaments",
    description: "Manage tournament entities and structure.",
  },
  {
    href: "/admin/battles",
    title: "Battles",
    description: "Track battle entries, formats, and related details.",
  },
  {
    href: "/admin/youtube-videos",
    title: "Videos",
    description: "Manage linked YouTube video metadata and battles.",
  },
  {
    href: "/admin/youtube-channels",
    title: "Channels",
    description: "Manage YouTube channels and video synchronization.",
  },
  {
    href: "/admin/emcees",
    title: "Emcees",
    description: "Manage roster entries, profile data, and activity status.",
  },
  {
    href: "/admin/crews",
    title: "Crews",
    description: "View, edit, and organize crew affiliations.",
  },
  {
    href: "/admin/judges",
    title: "Judges",
    description: "Manage judge records and metadata.",
  },
  {
    href: "/admin/users",
    title: "Users",
    description: "Review users and role assignments.",
  },
  {
    href: "/admin/storage/images",
    title: "Storage: Images",
    description: "Browse and manage uploaded image assets.",
  },
];

export default function AdminOverviewPage() {
  return (
    <div className="w-full p-4 md:p-6 space-y-6">
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="rounded-none border border-neutral-800 bg-neutral-900 p-4 hover:bg-neutral-800 hover:border-neutral-700 transition-colors"
          >
            <h2 className="text-base font-semibold text-white">{section.title}</h2>
            <p className="text-sm text-neutral-400 mt-1">{section.description}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
