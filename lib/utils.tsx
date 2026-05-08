import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { toast } from "sonner";
import { Copy } from "lucide-react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function showErrorToast(message: string) {
  toast.custom((t) => (
    <div className="flex w-full max-w-md items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl animate-in fade-in slide-in-from-top-2">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-500">
        <Copy className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-zinc-100 uppercase tracking-wider mb-1">Error Occurred</p>
        <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{message}</p>
      </div>
      <div className="flex flex-col gap-2">
        <button
          onClick={() => {
            navigator.clipboard.writeText(message);
            toast.success("Copied to clipboard", { id: "copy-success" });
            toast.dismiss(t);
          }}
          className="rounded-lg bg-zinc-900 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white border border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700 transition-all active:scale-95 shadow-lg"
        >
          Copy
        </button>
        <button
          onClick={() => toast.dismiss(t)}
          className="text-[10px] font-bold text-zinc-600 hover:text-zinc-400 uppercase tracking-widest transition-colors"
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
