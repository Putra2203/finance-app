import Link from "next/link";
import { Card } from "@/components/ui/primitives";

export const metadata = { title: "Penggunaan data Gmail" };

export default function GmailPrivacy() {
  return <main className="auth-frame">
    <Card className="view max-w-xl">
      <h1>Penggunaan data Gmail</h1>
      <p>Compound meminta akses baca Gmail terpisah dari login untuk menemukan notifikasi transaksi yang cocok dengan filter pilihan Anda. Informasi transaksi dipakai untuk peninjauan, pencocokan, dan pembukuan pribadi.</p>
      <p>Compound menyimpan identitas sambungan, kredensial terenkripsi, penanda sinkronisasi, dan informasi transaksi minimum. Isi email, lampiran, dan tautan email tidak disimpan atau diteruskan ke penyedia AI. Log sinkronisasi disimpan hingga 30 hari selama sinkronisasi berjalan.</p>
      <p>Putuskan Gmail dari Aktivitas → Sinkronisasi untuk menghentikan akses dan menghapus kredensial lokal. Anda juga dapat mencabut akses melalui pengaturan akun Google. Transaksi dan sumber yang telah dicatat dipertahankan untuk riwayat buku besar. Hubungi pengelola instalasi untuk meminta penghapusan data impor.</p>
      <p>Penggunaan dan transfer informasi dari API Google mematuhi Google API Services User Data Policy, termasuk persyaratan Limited Use.
        <a className="underline block" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a></p>
      <div className="ledger-actions">
        <Link href="/tentang" className="button" data-variant="outline">Tentang Compound</Link>
        <Link href="/activity?tab=sync" prefetch={false} className="button" data-variant="outline">Buka sinkronisasi</Link>
      </div>
    </Card>
  </main>;
}
