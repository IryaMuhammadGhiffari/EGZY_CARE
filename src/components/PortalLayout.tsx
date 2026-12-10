"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/knowledge", label: "Panduan" },
  { href: "/track", label: "Cek Status" },
];

function Brand() {
  return (
    <span className="flex items-center gap-2.5" aria-label="EGZY Support Center">
      <img src="/images/logo-egzy.png" alt="EGZY" className="h-9 w-auto object-contain" />
      <span className="hidden text-[8px] leading-none text-primary sm:inline" aria-hidden="true">●</span>
      <span className="hidden font-mono text-[10px] tracking-[0.18em] text-muted-foreground sm:inline">
        SUPPORT CENTER
      </span>
    </span>
  );
}

export function PortalLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/forgot-password" || pathname === "/reset-password";

  useEffect(() => {
    const saved = window.localStorage.getItem("egzy-theme");
    const next = saved === "light" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("egzy-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
  }

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const userLabel = session?.user?.name || session?.user?.email || "Akun";
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";

  return (
    <div className="relative isolate flex min-h-screen flex-col text-foreground">
      <div className="egzy-ambient" aria-hidden="true">
        <div className="egzy-ambient__glow egzy-ambient__glow--a" />
        <div className="egzy-ambient__glow egzy-ambient__glow--b" />
        <div className="egzy-ambient__glow egzy-ambient__glow--c" />
        <div className="egzy-ambient__grid" />
      </div>
      <header className="sticky top-0 z-50 h-[72px] border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-5">
          <Link href={session ? "/" : "/login"} aria-label="EGZY Care">
            <Brand />
          </Link>

          {!isAuthPage ? (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {link.label}
                </Link>
              ))}
              {isAdmin ? (
                <Link
                  href="/dashboard"
                  className="rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  Dashboard
                </Link>
              ) : null}
            </nav>
          ) : null}

          <div className="hidden items-center gap-3 md:flex">
            <button type="button" onClick={toggleTheme} className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}>
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            {isPending ? null : session ? (
              <>
                <Link
                  href="/submit"
                  className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  + Buat Tiket
                </Link>
                <span className="max-w-[180px] truncate text-sm text-muted-foreground" title={userLabel}>{userLabel}</span>
                <button
                  type="button"
                  onClick={signOut}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <a href="https://management-ticketing-gsd6.vercel.app/login" className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary">Login Admin</a>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button type="button" onClick={toggleTheme} className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground" aria-label={theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"}>
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm"
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
              Menu
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div id="menu-mobile" className="border-b border-border bg-popover px-5 pb-5 pt-2 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Navigasi mobile">
              {!isAuthPage ? NAV_LINKS.map((link) => (
                <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
                  {link.label}
                </Link>
              )) : null}
              {!isAuthPage && isAdmin ? (
                <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">Dashboard</Link>
              ) : null}
              <div className="mt-3 flex items-center gap-3">
                {session ? (
                  <>
                    <Link href="/submit" onClick={() => setMenuOpen(false)} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">+ Buat Tiket</Link>
                    <button type="button" onClick={() => { setMenuOpen(false); void signOut(); }} className="text-sm text-muted-foreground">Keluar</button>
                  </>
                ) : (
                  <>
                    <a href="https://management-ticketing-gsd6.vercel.app/login" onClick={() => setMenuOpen(false)} className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground">Login Admin</a>
                  </>
                )}
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <img src="/images/logo-egzy.png" alt="EGZY" className="h-9 w-auto object-contain" />
            </div>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Pusat dukungan teknis kiosk layanan publik: perangkat keras, perangkat lunak, integrasi pembayaran, dan jaringan.
            </p>
          </div>

          <FooterColumn title="Navigasi" links={[{ href: "/", label: "Beranda" }, { href: "/knowledge", label: "Basis Pengetahuan" }, { href: "/track", label: "Cek Status Tiket" }, { href: "/submit", label: "Pengajuan Tiket" }]} />
          <FooterColumn title="Layanan" links={[{ href: "/submit?service=Kiosk%20Hardware", label: "Kiosk Hardware" }, { href: "/submit?service=Kiosk%20Software%20%2F%20Aplikasi", label: "Kiosk Software / Aplikasi" }, { href: "/submit?service=Integrasi%20%26%20Payment%20Gateway", label: "Integrasi & Payment Gateway" }, { href: "/submit?service=Jaringan%20%26%20Konektivitas", label: "Jaringan & Konektivitas" }]} />

          <div>
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Kontak Support</h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li><a className="hover:text-foreground" href="mailto:support@egzy.id">support@egzy.id</a></li>
              <li><a className="hover:text-foreground" href="tel:+622150001234">021 5000 1234</a></li>
              <li>Jakarta, Indonesia</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto max-w-6xl px-5 py-6 text-xs text-muted-foreground">© {new Date().getFullYear()} EGZY Ticketing Management System. Seluruh hak dilindungi.</p>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{title}</h2>
      <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <li key={link.href}><Link className="hover:text-foreground" href={link.href}>{link.label}</Link></li>
        ))}
      </ul>
    </div>
  );
}



