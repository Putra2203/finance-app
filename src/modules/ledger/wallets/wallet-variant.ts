import type { Wallet } from "../domain/contracts";

export type WalletVisualVariant =
  | "blue"
  | "gold"
  | "platinum"
  | "shopeepay"
  | "cash"
  | "savings"
  | "invest"
  | "liability"
  | "default";

/**
 * Deterministically maps real ledger wallet metadata to a Direction B card variant.
 * Never fabricates wallets or requires schema changes (DEC-E02).
 */
export function resolveWalletVariant(
  wallet: Pick<Wallet, "name" | "type" | "protected">,
): WalletVisualVariant {
  const n = wallet.name.toLowerCase();
  if (wallet.type === "LIABILITY") return "liability";
  if (wallet.type === "INVESTMENT") return "invest";
  if (wallet.type === "SAVINGS" || wallet.protected) return "savings";
  if (wallet.type === "CASH") return "cash";
  if (wallet.type === "E_WALLET") {
    if (n.includes("shopee")) return "shopeepay";
    return "default";
  }
  if (wallet.type === "BANK") {
    if (n.includes("platinum") || n.includes("plat")) return "platinum";
    if (n.includes("gold")) return "gold";
    return "blue";
  }
  return "default";
}

export function walletSwatchColor(variant: WalletVisualVariant): string {
  switch (variant) {
    case "blue":
      return "#0b4297";
    case "gold":
      return "#cfa550";
    case "platinum":
      return "#c9cdd8";
    case "shopeepay":
      return "#ee4d2d";
    case "cash":
      return "#d3c096";
    case "savings":
      return "#3b3e4b";
    case "invest":
      return "#1a1652";
    case "liability":
      return "#6b3a32";
    default:
      return "#3a332d";
  }
}

export function walletRoleLabel(
  wallet: Pick<Wallet, "type" | "protected" | "archivedAt">,
): string {
  if (wallet.archivedAt) return "Archived";
  if (wallet.type === "LIABILITY") return "Liability";
  if (wallet.protected || wallet.type === "SAVINGS") return "Protected savings";
  if (wallet.type === "INVESTMENT") return "Investment";
  if (wallet.type === "CASH") return "Cash";
  if (wallet.type === "E_WALLET") return "Digital wallet";
  return "Spendable bank";
}
