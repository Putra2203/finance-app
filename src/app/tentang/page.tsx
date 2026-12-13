import Link from "next/link";
import { BrandMark, Card } from "@/components/ui/primitives";

export const metadata = {
  title: "Tentang",
  description: "Compound membantu pemilik akun mencatat transaksi, mengelola anggaran, dan melacak tujuan keuangan.",
};

export default function AboutPage() {
  return (
    <main className="auth-frame">
      <header className="hero welcome-hero">
        <BrandMark />
        <h1>Compound</h1>
        <p>Catat transaksi, kelola anggaran, dan lacak tujuan keuangan pribadi.</p>
      </header>
      <Card className="form-stack">
        <h2>Sinkronisasi Gmail</h2>
        <p>Jika pemilik akun menghubungkan Gmail, Compound meminta akses baca untuk menemukan email notifikasi transaksi yang cocok dengan filter pilihannya. Informasi yang ditemukan digunakan untuk pencocokan dan pencatatan transaksi.</p>
        <p>Pemilik akun juga bisa mencatat transaksi secara manual tanpa menghubungkan Gmail.</p>
        <Link href="/gmail/privacy" className="button" data-variant="outline">Kebijakan privasi Gmail</Link>
        <Link href="/login" className="button">Masuk ke Compound</Link>
      </Card>
    </main>
  );
}
