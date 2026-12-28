/** Days and times as a booking picker shows them. Shared by the booking panel and quote accept. */

/** `count` bookable days starting today, as YYYY-MM-DD. */
export function nextDays(count = 7) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    return date.toISOString().slice(0, 10);
  });
}

export const dayLabel = (iso: string) => {
  const date = new Date(`${iso}T00:00:00`);
  const today = new Date().toISOString().slice(0, 10);
  if (iso === today) return "Today";
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};

export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
