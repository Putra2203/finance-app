import Link from "next/link";
import { Card } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <main className="auth-frame">
      <Card className="form-stack">
        <h1>Halaman tidak ditemukan</h1>
        <Link className="button" data-variant="primary" href="/home">Ke Beranda</Link>
      </Card>
    </main>
  );
}
