"use client";

import { Surface, ToggleSwitch } from "@/components/ui/wallet-primitives";
import { usePrivacy } from "@/components/shell/experience-context";

export function PrivacyCard() {
  const { masked, setMasked } = usePrivacy();
  return (
    <Surface className="grid gap-2">
      <h2 className="serif text-2xl text-[var(--ink)]">Privacy</h2>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <b className="block text-[14.5px] font-semibold text-[var(--ink)]">Privacy mode</b>
          <small className="block text-xs text-[var(--mute)]">
            Masks balances and amounts everywhere without leaking values in the DOM.
          </small>
        </div>
        <ToggleSwitch label="Privacy mode" checked={masked} onChange={setMasked} />
      </div>
    </Surface>
  );
}
