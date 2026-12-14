/**
 * Canonical Compound Experience 2.0 formatting utilities.
 * - Currency: IDR, dot thousand grouping, no space after Rp (`Rp6.500.000`).
 * - Compact: `Rp2.8M`, `Rp300K`, `Rp100M` (always pair with full value for a11y).
 * - Dates: `14 Dec 2026` (`en-GB`, `Asia/Jakarta` default).
 * - Percentages: `76.9%` (dot decimal).
 */

export function formatIdr(value: string, _locale?: string): string {
  void _locale;
  const amount = BigInt(value);
  const sign = amount < 0n ? "−" : "";
  const abs = amount < 0n ? -amount : amount;
  return `${sign}Rp${new Intl.NumberFormat("id-ID").format(abs)}`;
}

export function formatCompactIdr(value: string): string {
  const amount = BigInt(value);
  const sign = amount < 0n ? "−" : "";
  const abs = amount < 0n ? -amount : amount;

  if (abs >= 1_000_000_000_000n) {
    const scaled = Number((abs * 10n) / 1_000_000_000_000n) / 10;
    return `${sign}Rp${scaled.toFixed(1).replace(/\.0$/, "")}T`;
  }
  if (abs >= 1_000_000_000n) {
    const scaled = Number((abs * 10n) / 1_000_000_000n) / 10;
    return `${sign}Rp${scaled.toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (abs >= 1_000_000n) {
    const scaled = Number((abs * 10n) / 1_000_000n) / 10;
    return `${sign}Rp${scaled.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000n) {
    const rounded = Math.round(Number(abs) / 1_000);
    return `${sign}Rp${rounded}K`;
  }
  return `${sign}Rp${abs.toString()}`;
}

export function formatDate(
  value: string | Date,
  timeZone = "Asia/Jakarta",
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
    ...options,
  }).format(date);
}

export function formatTime24(value: string | Date, timeZone = "Asia/Jakarta"): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

export function formatPercent(value: number | string, decimals = 1): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "—";
  return `${num.toFixed(decimals)}%`;
}
