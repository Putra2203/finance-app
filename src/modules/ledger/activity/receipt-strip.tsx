"use client";

import { ArrowLeftRight, Mail, PenLine, RotateCcw } from "lucide-react";
import type { Transaction } from "../domain/contracts";
import { formatDate, formatTime24 } from "@/modules/account/settings/format";
import { money, transactionAmount, transactionLabel } from "../domain/presentation";
import { providerName } from "@/modules/gmail/contracts";

export function transactionTitle(item: Transaction): string {
  return (
    item.description ||
    (item.purpose === "OPENING" ? "Opening balance" : transactionLabel[item.type])
  );
}

export function transactionSourceText(item: Transaction): string {
  const parts = [
    item.origin === "MANUAL" ? "Manual" : "Gmail",
    ...(item.providers.length && item.origin === "MANUAL" ? ["Gmail"] : []),
    ...item.providers.map((p) => providerName[p]),
  ];
  return parts.join(" · ");
}

export function ReceiptStrip({
  transactions,
  timeZone,
  walletId,
  liability,
  masked = false,
  animate = true,
  emptyMessage = "No transactions match this filter.",
  onSelect,
  footer,
}: {
  transactions: Transaction[];
  timeZone: string;
  walletId?: string;
  liability?: boolean;
  masked?: boolean;
  animate?: boolean;
  emptyMessage?: string;
  onSelect: (transaction: Transaction) => void;
  footer?: React.ReactNode;
}) {
  // Group transactions by local date in account timezone
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const item of transactions) {
    const day = formatDate(item.effectiveAt, timeZone);
    const last = groups[groups.length - 1];
    if (last && last.date === day) {
      last.items.push(item);
    } else {
      groups.push({ date: day, items: [item] });
    }
  }

  return (
    <div className="b-hist">
      <div className="b-slit" aria-hidden="true" />
      <div className="b-strip-wrap">
        <div key={walletId ?? "all"} className={`b-strip b-paper ${animate ? "is-out" : ""}`}>
          {groups.length === 0 ? (
            <div className="relative z-10 px-4 py-6 text-center text-sm text-[#5a5046]">
              {emptyMessage}
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.date} className="b-day relative z-10" aria-label={group.date}>
                <h3 className="b-stamp-d">{group.date}</h3>
                <ol>
                  {group.items.map((item) => {
                    const signedAmount = transactionAmount(item, walletId, liability);
                    const isPositive = item.type !== "TRANSFER" && BigInt(signedAmount) > 0n;
                    const isTransfer = item.type === "TRANSFER";
                    const route = item.toWalletName
                      ? `${item.walletName} → ${item.toWalletName}`
                      : item.walletName;
                    const meta = [
                      item.categoryName || transactionLabel[item.type],
                      !walletId || isTransfer ? route : null,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    const amountDisplay = masked
                      ? "Rp••••"
                      : money(signedAmount, "en-GB", !isTransfer || Boolean(walletId));

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="b-tx"
                          onClick={() => onSelect(item)}
                        >
                          <time dateTime={item.effectiveAt}>
                            {formatTime24(item.effectiveAt, timeZone)}
                          </time>
                          <span className="b-tx-m">
                            <b className="flex items-center gap-1.5">
                              {isTransfer && (
                                <ArrowLeftRight size={13} className="shrink-0 text-[#6d6558]" aria-hidden="true" />
                              )}
                              {item.reversesId && (
                                <RotateCcw size={13} className="shrink-0 text-[#8a5a0c]" aria-hidden="true" />
                              )}
                              <span className="truncate">{transactionTitle(item)}</span>
                            </b>
                            <small className="flex items-center gap-1.5">
                              <span className="truncate">{meta}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                {item.origin === "GMAIL" ? (
                                  <Mail size={11} aria-hidden="true" />
                                ) : (
                                  <PenLine size={11} aria-hidden="true" />
                                )}
                                {item.reversesId
                                  ? "Reversal"
                                  : item.reversedById
                                    ? "Reversed"
                                    : transactionSourceText(item)}
                              </span>
                            </small>
                          </span>
                          <b className={`b-tx-a num ${isPositive ? "pos" : ""}`}>
                            {amountDisplay}
                          </b>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))
          )}
          {footer && <div className="relative z-10 px-4 pb-5 pt-2">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
