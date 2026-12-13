"use client";

import { Button, Card } from "@/components/ui/primitives";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="auth-frame">
      <Card className="form-stack" role="alert">
        <h1>Halaman belum bisa dimuat</h1>
        <p className="subtle">Periksa koneksi Anda dan coba lagi.</p>
        <Button onClick={reset}>Coba lagi</Button>
      </Card>
    </main>
  );
}
