import { Card } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <main className="auth-frame">
      <Card className="form-stack" role="status"><span>Memuat Compound…</span><span className="skeleton" aria-hidden /></Card>
    </main>
  );
}
