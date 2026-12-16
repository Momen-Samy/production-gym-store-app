const CAIRO = "Africa/Cairo";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: CAIRO,
});

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: CAIRO,
});

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const cairoDay = new Intl.DateTimeFormat("en-CA", { timeZone: CAIRO });

export const formatDate = (iso: string) => date.format(new Date(iso));

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(",", "");

export const formatDay = (value: string) => day.format(new Date(`${value}T00:00:00Z`));

export const todayCairo = () => cairoDay.format(new Date());

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

export function joinAddress(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(", ");
}
