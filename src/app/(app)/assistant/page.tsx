import { Sparkles } from "lucide-react";
import { EmptyState } from "@/components/ui/primitives";
import { requireAccount } from "@/modules/account/auth/session";

export const metadata = { title: "Asisten" };

export default async function Assistant() {
  await requireAccount();
  return <EmptyState icon={Sparkles} title="Asisten belum tersedia" description="Ringkasan keuangan akan tersedia setelah fitur ini diaktifkan." />;
}
