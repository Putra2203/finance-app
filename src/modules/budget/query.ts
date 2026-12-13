"use client";

import { useQuery } from "@tanstack/react-query";
import { financialQueryKey } from "@/components/financial-query";
import type { BudgetSummary } from "./summary";

export function useFinancialSummary(initial: BudgetSummary) {
  return useQuery({
    queryKey: [...financialQueryKey, initial.on === initial.today ? "current" : initial.on],
    queryFn: async (): Promise<BudgetSummary> => {
      const url = initial.on === initial.today ? "/api/dashboard" : "/api/dashboard?on=" + initial.on;
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Ringkasan belum bisa dimuat.");
      return (await response.json()).data;
    },
    initialData: initial,
    staleTime: 15_000,
  });
}
