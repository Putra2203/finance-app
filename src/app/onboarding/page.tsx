import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandMark, Card } from "@/components/ui/primitives";
import { requireAccount } from "@/modules/account/auth/session";
import { AccountForm } from "@/modules/account/settings/account-form";
import { formatIdr } from "@/modules/account/settings/format";
import { lastOnboardingStep } from "@/modules/account/settings/schema";
import { SetupAction } from "@/modules/account/settings/setup-action";

export const metadata = { title: "Penyiapan awal" };

const steps = [
  { group: "income", title: "Pendapatan Anda", description: "Catat gaji, bonus dan perkiraan tanggal gajian." },
  { group: "budget", title: "Anggaran hidup", description: "Simpan rencana pengeluaran bulanan dan transportasi." },
  { group: "opening", title: "Dana awal", description: "Catat draf dana dan tabungan. Saldo dompet dan kaitan kedua nominal ini akan dikonfirmasi pada tahap berikutnya." },
  { group: "goals", title: "Tujuan keuangan", description: "Tentukan target dana darurat dan target kekayaan utama." },
] as const;

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { account } = await requireAccount();
  if (account.onboarding.completedAt) redirect("/home");

  const query = await searchParams;
  const requested = Number(query.step);
  const step = Number.isInteger(requested) && requested >= 0 && requested <= account.onboarding.step
    ? requested : account.onboarding.step;
  const totalSteps = lastOnboardingStep + 1;
  const { settings } = account;
  const section = steps[step - 1];

  return (
    <main className="auth-frame">
      <div className="setup-top">
        {step > 0 ? (
          <Link href={`/onboarding?step=${step - 1}`} className="icon-button" aria-label="Kembali"><ArrowLeft size={22} /></Link>
        ) : <span className="setup-spacer" />}
        <div className="setup-progress" role="progressbar" aria-label="Kemajuan penyiapan" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={totalSteps}>
          {Array.from({ length: totalSteps }, (_, index) => <span key={index} data-current={index <= step} />)}
        </div>
        <span className="label">{step + 1}/{totalSteps}</span>
      </div>

      {step === 0 && <>
        <section className="hero welcome-hero"><BrandMark /><h1>Compound</h1><p className="subtle">Bangun kekayaan, selangkah demi selangkah.</p></section>
        <div className="setup-content"><h2>Penyiapan awal</h2><p className="subtle">Siapkan draf pendapatan, anggaran dan tujuan keuangan Anda.</p></div>
        <div className="setup-actions"><SetupAction nextStep={1} /><Link className="button" data-variant="outline" href="/home">Lanjutkan nanti</Link></div>
      </>}

      {section && (
        <div className="setup-content">
          <div><h1>{section.title}</h1><p className="subtle mt-2">{section.description}</p></div>
          {section.group === "opening" && (
            <p className="form-note">Dompet yang disarankan meliputi BCA, ShopeePay, Tunai, Dana Darurat, dan Investasi.</p>
          )}
          <Card><AccountForm account={account} group={section.group} nextStep={step + 1} /></Card>
          <Link className="button" data-variant="outline" href="/home">Lanjutkan nanti</Link>
        </div>
      )}

      {step === lastOnboardingStep && (
        <div className="setup-content">
          <section className="hero welcome-hero"><BrandMark /><h1>Tinjau draf Anda</h1><p className="subtle">Anda dapat mengubahnya di Pengaturan.</p></section>
          <div className="tile-grid">
            {[
              ["Pendapatan maksimal", settings.maximumMonthlyIncomeIdr],
              ["Anggaran hidup", settings.livingBudgetIdr],
              ["Rencana tabungan", settings.proposedSavingsIdr],
              ["Target utama", settings.wealthTargetIdr],
            ].map(([label, amount]) => <div className="tile" key={label}><small className="label">{label}</small><strong>{formatIdr(amount, settings.locale)}</strong></div>)}
          </div>
          <p className="form-note">Perkiraan tanggal gajian {settings.payday ?? "belum ditentukan"}. Saldo dompet akan dikonfirmasi pada tahap berikutnya.</p>
          <SetupAction nextStep={lastOnboardingStep} complete />
          <Link className="button" data-variant="outline" href="/activity?tab=wallets">Buka dompet untuk konfirmasi saldo aktual</Link>
          <Link className="button" data-variant="outline" href="/activity?tab=sync">Atur sinkronisasi Gmail (opsional)</Link>
          <Link className="button" data-variant="outline" href="/notifications?view=settings">Atur notifikasi (opsional)</Link>
        </div>
      )}
    </main>
  );
}
