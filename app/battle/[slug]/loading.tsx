export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-zinc-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-red-600/20 border-t-red-600 rounded-full animate-spin" />
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">Accessing Intel...</div>
      </div>
    </div>
  );
}
