import { ANALYTICS_TIME_ZONE } from "@cmp3/shared";

const numberFormatter = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en").format(value);
}

export function formatDays(hours: number | null): string {
  if (hours === null) return "—";
  const days = hours / 24;
  if (days > 0 && days < 0.1) return "<0.1";
  return numberFormatter.format(days);
}

export function formatSnapshot(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ANALYTICS_TIME_ZONE, day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date(value));
}
