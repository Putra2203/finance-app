import Link from "next/link";
import { Surface } from "@/components/ui/wallet-primitives";

export default function NotFound() {
  return (
    <main className="auth-frame">
      <Surface className="grid gap-3">
        <h1 className="serif text-3xl text-[var(--ink)]">Page not found</h1>
        <p className="sub">The page you requested doesn’t exist or has moved.</p>
        <Link className="b-btn justify-self-start" data-variant="primary" href="/home">
          Go to Home
        </Link>
      </Surface>
    </main>
  );
}
