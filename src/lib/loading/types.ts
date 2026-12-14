/**
 * Experience 2.0 Async Presentation-State Contract.
 * Skeleton ≠ Empty ≠ Error ≠ Offline.
 */
export type ContentState = "pending" | "ready" | "empty" | "error";

export interface AsyncOverlayState {
  isRefreshing: boolean;
  isOffline: boolean;
}

export type ComponentKey =
  | "netWorth"
  | "spendable"
  | "allowance"
  | "target"
  | "insights"
  | "cards"
  | "walletDetail"
  | "gmail"
  | "review"
  | "history"
  | "txDetail"
  | "budget"
  | "categories"
  | "spendChart"
  | "projection"
  | "milestones"
  | "emergency"
  | "goals"
  | "notifications"
  | "settings"
  | "form"
  | "route";

export const COMPONENT_LABELS: Record<ComponentKey, string> = {
  netWorth: "Net worth",
  spendable: "Spendable balance",
  allowance: "Daily allowance",
  target: "Primary target",
  insights: "Financial insights",
  cards: "Wallet cards",
  walletDetail: "Wallet detail",
  gmail: "Gmail sync status",
  review: "Review queue",
  history: "Transaction history",
  txDetail: "Transaction detail",
  budget: "Monthly budget",
  categories: "Category spending",
  spendChart: "Spending chart",
  projection: "Wealth projection",
  milestones: "Milestone journey",
  emergency: "Emergency fund",
  goals: "Financial goals",
  notifications: "Notifications",
  settings: "Settings data",
  form: "Form submission",
  route: "Page content",
};

export const EMPTY_COPY: Partial<Record<ComponentKey, readonly [title: string, description: string]>> = {
  gmail: ["Gmail isn’t connected", "Connect Gmail in Settings to import transactions automatically."],
  review: ["Nothing to review", "Imports that need your decision will wait here."],
  cards: ["No wallets yet", "Add a wallet and it will appear here as a card."],
  history: ["No transactions yet", "Add one yourself, or connect Gmail to import them."],
  categories: ["No categories yet", "Set a monthly budget to split it into categories."],
  budget: ["No budget this cycle", "Set a monthly budget to see what’s left."],
  spendChart: ["Nothing to chart yet", "Daily spending appears here after your first transactions."],
  projection: ["No journey yet", "Add a wallet balance to start plotting your net worth."],
  milestones: ["Your first milestone is Rp10M", "The journey map fills in as your net worth grows."],
  goals: ["No goals yet", "Create a goal to track its progress here."],
  notifications: ["All caught up", "Review items, budget warnings, and milestones will appear here."],
  insights: ["No insights yet", "Compound needs a few days of activity to spot patterns."],
  emergency: ["No emergency fund yet", "Mark a savings wallet as protected or create an emergency goal to track coverage."],
};

/** Width-matched transparent placeholders used strictly while pending (never visible). */
export const MONEY_PLACEHOLDERS = {
  allowance: "Rp000.000",
  wallet: "Rp0.000.000",
  monthly: "Rp0.000.000",
  netWorth: "Rp00.000.000",
  compact: "Rp00.0M",
} as const;
