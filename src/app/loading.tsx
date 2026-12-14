import { SkeletonBoundary, SkeletonSlot } from "@/lib/loading/skeleton";

export default function Loading() {
  return (
    <main className="auth-frame">
      <SkeletonBoundary componentKey="route" status="pending">
        <div className="b-card-s grid gap-3">
          <p className="eyebrow">Compound</p>
          <p className="serif text-3xl">
            <SkeletonSlot pending placeholder="Opening your wallet">
              {null}
            </SkeletonSlot>
          </p>
          <div className="b-tray">
            <span className="b-tray-fill w-full" data-sk-shape="" />
          </div>
        </div>
      </SkeletonBoundary>
    </main>
  );
}
