export function formatDate(dateString: string) {
  if (!dateString) return "Unknown";
  const safeDateString = typeof dateString === 'string' ? dateString.replace(" ", "T") : dateString;
  return new Date(safeDateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M Plays';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K Plays';
  }
  return count.toLocaleString() + ' Plays';
}

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
