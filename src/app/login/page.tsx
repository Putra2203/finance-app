import { redirect } from "next/navigation";
import { BrandMark, Card } from "@/components/ui/primitives";
import { accountDestination } from "@/modules/account/auth/redirect";
import { getSession } from "@/modules/account/auth/session";
import { LoginForm } from "@/modules/account/auth/login-form";

export const metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; access?: string }> }) {
  const query = await searchParams;
  const session = await getSession();
  if (session.status === "active") {
    redirect(accountDestination(query.next, session.account.onboarding.completedAt ? "/home" : "/onboarding"));
  }
  const error = {
    configuration: "Layanan akun belum dikonfigurasi.",
    unavailable: "Layanan akun belum tersedia. Coba lagi nanti.",
    forbidden: "Akun ini tidak memiliki akses ke Compound.",
    unauthenticated: query.access === "denied" ? "Akun ini tidak memiliki akses ke Compound." : null,
  }[session.status];

  return (
    <main className="auth-frame">
      <div className="hero welcome-hero">
        <BrandMark />
        <h1>Compound</h1>
        <p className="subtle">Bangun kekayaan, selangkah demi selangkah.</p>
      </div>
      <Card className="form-stack">
        <div><h2>Masuk</h2><p className="subtle">Gunakan akun pemilik untuk membuka Compound.</p></div>
        {error && <p className="form-note" role="status">{error}</p>}
        {session.status !== "configuration" && <LoginForm next={accountDestination(query.next, "") || undefined} />}
      </Card>
    </main>
  );
}
