import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { toast } from "sonner";
import { Copy } from "@/components/ui/icons";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function showErrorToast(message: string) {
  toast.custom((t) => (
    <div className="flex w-full max-w-md items-center gap-4 rounded-none border border-neutral-800 bg-black p-4 animate-in fade-in slide-in-from-top-2">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none bg-white text-black/10 text-neutral-300">
        <Copy className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-neutral-100 uppercase tracking-wider mb-1">Error Occurred</p>
        <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">{message}</p>
      </div>
      <div className="flex flex-col gap-2">
        <button
          onClick={() => {
            navigator.clipboard.writeText(message);
            toast.success("Copied to clipboard", { id: "copy-success" });
            toast.dismiss(t);
          }}
          className="rounded-none bg-neutral-900 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white border border-neutral-800 hover:bg-neutral-800 hover:border-neutral-700 transition-all"
        >
          Copy
        </button>
        <button
          onClick={() => toast.dismiss(t)}
          className="text-[10px] font-bold text-neutral-600 hover:text-neutral-400 uppercase tracking-widest transition-colors"
        >
          Dismiss
        </button>
      </div>
    </div>
  ), {
    duration: 15000,
    position: "top-right",
  });
}

// This check can be removed, it is just for tutorial purposes
export const hasEnvVars =
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function getBaseUrl() {
  // Check explicit custom domain first
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  // Check Vercel production domain
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  // Fallback to Vercel deployment URL
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function formatMatchFormat(value: string | null) {
  if (!value) return "—";
  if (value === "1v1_noshow") return "1v1 (No-Show)";
  if (/^\d+v\d+$/i.test(value)) return value.toLowerCase();
  return value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
}

export function getAvatarColor(username: string | null | undefined): string {
  if (!username) return "bg-neutral-800";
  const colors = [
    "bg-red-600",
    "bg-orange-600",
    "bg-amber-600",
    "bg-green-600",
    "bg-emerald-600",
    "bg-teal-600",
    "bg-cyan-600",
    "bg-blue-600",
    "bg-indigo-600",
    "bg-violet-600",
    "bg-purple-600",
    "bg-fuchsia-600",
    "bg-pink-600",
    "bg-rose-600"
  ];
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);
  return colors[hash % colors.length];
}

export function formatDate(dateString: string, options?: { timeZone?: string; month?: "numeric" | "2-digit" | "long" | "short" | "narrow" }) {
  if (!dateString) return "Unknown";
  const safeDateString = typeof dateString === 'string' ? dateString.replace(" ", "T") : dateString;
  return new Date(safeDateString).toLocaleDateString("en-US", {
    month: options?.month || "short",
    day: "numeric",
    year: "numeric",
    timeZone: options?.timeZone || "UTC",
  });
}

export function formatViews(count: number) {
  if (count >= 1_000_000_000) return (count / 1_000_000_000).toFixed(1).replace(/\.0$/, "") + "B";
  if (count >= 1000000) return (count / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (count >= 1000) return (count / 1000).toFixed(0) + "K";
  return count.toLocaleString();
}

export function formatDurationISO(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `PT${m}M${s}S`;
}

export function getStorageUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/images/${path}`;
}
