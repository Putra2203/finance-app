"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export const financialQueryKey = ["financial-summary"] as const;
export const walletsQueryKey = ["wallets"] as const;
export const transactionsQueryKey = ["transactions"] as const;
export const notificationsQueryKey = ["notifications"] as const;

export function FinancialQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
