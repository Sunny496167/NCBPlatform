import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, symbol = "₹"): string {
  if (!Number.isFinite(amount)) return `${symbol}0`;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 10_000_000) return `${sign}${symbol}${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}${symbol}${(abs / 100_000).toFixed(2)} L`;
  if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)} K`;
  return `${sign}${symbol}${abs.toLocaleString("en-IN")}`;
}

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const overs = Math.floor(safeBalls / ballsPerOver);
  const rem = safeBalls % ballsPerOver;
  return `${overs}.${rem}`;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
