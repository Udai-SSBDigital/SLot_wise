export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
export const timeLabel = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
export const future = (value: string) => new Date(value).getTime() > Date.now();
export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// Converts a Date to the local value expected by a datetime-local input, which has no
// timezone information of its own.
export function localInput(date: Date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}
