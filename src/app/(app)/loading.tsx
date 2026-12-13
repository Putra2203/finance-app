import { Card } from "@/components/ui/primitives";

export default function Loading() {
  return <Card className="form-stack" role="status"><span>Memuat halaman…</span><span className="skeleton" aria-hidden /></Card>;
}
