export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-32 opacity-50 w-full">
      <span className="font-mono text-xs uppercase tracking-widest text-neutral-500 animate-pulse">
        {message}
      </span>
    </div>
  );
}
