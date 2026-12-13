import { describe, expect, it } from "vitest";
import { signedIdr, transactionCreate, walletCreate } from "@/modules/ledger/domain/contracts";
import { localToInstant, money } from "@/modules/ledger/domain/presentation";

const wallet = "b3216488-0ea3-48f9-b759-7388d461dda4";
const dest = "b3216488-0ea3-48f9-b759-7388d461dda5";
const transfer = {
  type: "TRANSFER", walletId: wallet, toWalletId: dest, amountIdr: "9007199254740993",
  effectiveAt: "2026-11-03T14:12:59.123456+07:00",
};

describe("M1 ledger contracts", () => {
  it("preserves signed IDR, full-width display and microsecond UTC normalization", () => {
    const result = transactionCreate.parse({ transaction: transfer, fee: { amountIdr: "1000" } });
    expect(result.transaction.amountIdr).toBe("9007199254740993");
    expect(result.transaction.effectiveAt).toBe("2026-11-03T07:12:59.123456Z");
    expect(money("-9232379236109516800", "id-ID")).toBe("−Rp9.232.379.236.109.516.800");
    expect(signedIdr.safeParse("-9223372036854775807").success).toBe(true);
  });

  it("rejects malformed numbers, invalid protection, self transfer and fee on a non-transfer", () => {
    for (const value of ["1e6", "1.22", "001", "-0", "9223372036854775808", "-9223372036854775808", 1]) {
      expect(signedIdr.safeParse(value).success).toBe(false);
    }
    expect(walletCreate.safeParse({ name: "Debt", type: "LIABILITY", protected: true }).success).toBe(false);
    expect(transactionCreate.safeParse({ transaction: { ...transfer, toWalletId: wallet } }).success).toBe(false);
    expect(transactionCreate.safeParse({
      transaction: { ...transfer, type: "EXPENSE", toWalletId: undefined }, fee: { amountIdr: "100" },
    }).success).toBe(false);
  });

  it("resolves account timezone independent of the device and rejects ambiguous times", () => {
    expect(localToInstant("2026-11-03T14:12", "Asia/Jakarta")).toBe("2026-11-03T07:12:00.000Z");
    expect(localToInstant("2026-03-08T02:30", "America/New_York")).toBeNull();
    expect(localToInstant("2026-11-01T01:30", "America/New_York")).toBeNull();
    expect(localToInstant("2026-02-31T12:30", "Asia/Jakarta")).toBeNull();
  });
});
