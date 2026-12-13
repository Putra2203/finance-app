"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, House, List, Settings, Sparkles, TrendingUp, X } from "lucide-react";
import { NotificationBell } from "@/modules/notifications/client/badge";
import { BrandMark } from "./ui/primitives";

const destinations = [
  { href: "/home", label: "Beranda", icon: House },
  { href: "/activity", label: "Aktivitas", icon: List },
  { href: "/plan", label: "Rencana", icon: CalendarDays },
  { href: "/wealth", label: "Kekayaan", icon: TrendingUp },
  { href: "/assistant", label: "Asisten", icon: Sparkles },
] as const;

const detail = { "/profile": "Profil", "/settings": "Pengaturan", "/notifications": "Notifikasi" };

export function AppShell({ displayName, email, date, greeting, children }:
  { displayName: string; email: string; date: string; greeting: string; children: ReactNode }) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = path === "/home"
    ? greeting + ", " + displayName.split(/\s+/)[0]
    : destinations.find(({ href }) => href === path)?.label;
  const walletDetail = path.startsWith("/activity/wallets/");
  const goalDetail = path.startsWith("/wealth/goals/");
  const transactionDetail = path.startsWith("/activity/transactions/");
  const noticeDetail = path.startsWith("/notifications/open/");
  const detailTitle = walletDetail ? "Detail dompet" : goalDetail ? "Rincian tujuan" : transactionDetail ? "Detail transaksi" : noticeDetail ? "Notifikasi" : detail[path as keyof typeof detail];
  const detailBack = walletDetail ? { href: "/activity?tab=wallets", label: "Kembali ke Dompet" }
    : goalDetail ? { href: "/wealth?tab=goals", label: "Kembali ke Tujuan" }
      : transactionDetail ? { href: "/activity", label: "Kembali ke Aktivitas" }
        : noticeDetail ? { href: "/notifications", label: "Kembali ke Notifikasi" }
          : { href: "/home", label: "Kembali ke Beranda" };
  const initials = displayName.split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toLocaleUpperCase("id");

  return (
    <div className="app-frame">
      <a className="sr-only focus:not-sr-only" href="#main">Langsung ke konten</a>
      <header className="app-header">
        {detailTitle ? (
          <div className="header-row secondary-header"><Link href={detailBack.href} className="icon-button" aria-label={detailBack.label}><ArrowLeft size={21} /></Link><h1>{detailTitle}</h1></div>
        ) : (
          <div className="header-row">
            <div className="min-w-0 wrap-anywhere"><p className="label">{date}</p><h1>{title ?? "Compound"}</h1></div>
            <div className="header-actions">
              <NotificationBell />
              <button type="button" className="icon-button" aria-label="Profil" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><span className="avatar">{initials}</span></button>
              <Link className="icon-button" href="/settings" aria-label="Pengaturan"><Settings size={20} /></Link>
            </div>
          </div>
        )}
      </header>
      <main id="main" className={`app-main ${detailTitle ? "detail-main" : ""}`}>{children}</main>
      <nav className="primary-nav" aria-label="Navigasi utama">
        <Link className="nav-brand" href="/home"><BrandMark />Compound</Link>
        {destinations.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="nav-link" aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
            <Icon size={23} aria-hidden /><span>{label}</span><span className="nav-pip" aria-hidden />
          </Link>
        ))}
      </nav>
      <dialog ref={dialog} className="profile-sheet" aria-labelledby="profile-sheet-title" onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
        <div>
          <div className="sheet-handle" aria-hidden />
          <div className="sheet-heading">
            <h2 id="profile-sheet-title">Profil</h2>
            <button type="button" className="icon-button" aria-label="Tutup profil" onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          <div className="sheet-body">
            <span className="avatar large" aria-hidden>{initials}</span>
            <h3>{displayName}</h3>
            <p className="subtle">{email}</p>
          </div>
          <div className="sheet-footer">
            <Link className="button" href="/profile" onClick={() => dialog.current?.close()}>Edit profil</Link>
            <Link className="button" href="/settings" onClick={() => dialog.current?.close()}>Pengaturan</Link>
          </div>
        </div>
      </dialog>
    </div>
  );
}
