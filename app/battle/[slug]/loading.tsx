export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-none animate-spin" />
        <div className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Loading...</div>
      </div>
    </div>
  );
}
