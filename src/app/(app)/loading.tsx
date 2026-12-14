import { SkeletonBoundary, SkeletonSlot } from "@/lib/loading/skeleton";
import { MONEY_PLACEHOLDERS } from "@/lib/loading/types";

export default function ProtectedLoading() {
  return (
    <SkeletonBoundary componentKey="route" status="pending" className="grid gap-4">
      <div className="grid gap-2">
        <p className="eyebrow">Net worth</p>
        <p className="serif text-[44px] leading-none">
          <SkeletonSlot pending placeholder={MONEY_PLACEHOLDERS.netWorth}>
            {null}
          </SkeletonSlot>
        </p>
      </div>
      <div className="b-card-s grid gap-3">
        <p className="eyebrow">Overview</p>
        <div className="b-tray">
          <span className="b-tray-fill w-full" data-sk-shape="" />
        </div>
        <p className="sub">
          <SkeletonSlot pending placeholder="Loading financial details for this cycle">
            {null}
          </SkeletonSlot>
        </p>
      </div>
    </SkeletonBoundary>
  );
}
