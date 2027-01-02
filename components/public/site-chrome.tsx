"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, Menu, X } from "lucide-react";

type PublicUserSummary = {
  isAdmin?: boolean;
} | null;

export function PublicHeader({
  user,
  active,
}: {
  user?: PublicUserSummary;
  active?: "home" | "opportunities" | "pricing" | "privacy" | "terms";
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dashboardHref = user?.isAdmin ? "/admin" : "/dashboard";

  return (
    <header className="site-header">
      <div className="site-container site-header-inner">
        <Link href="/" className="site-brand" aria-label="ScholarMatch home" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark site-brand-mark">
            <GraduationCap size={18} strokeWidth={2.4} />
          </span>
          <span className="site-brand-text">
            Scholar<span>Match</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="site-nav-desktop" aria-label="Primary">
          <Link
            href="/opportunities"
            className={`site-nav-link ${active === "opportunities" ? "is-active" : ""}`}
          >
            Opportunities
          </Link>
          <Link href="/pricing" className={`site-nav-link ${active === "pricing" ? "is-active" : ""}`}>
            Pricing
          </Link>
          {user ? (
            <Link href={dashboardHref} className="btn btn-primary btn-small">
              Dashboard <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link href="/sign-in" className="btn btn-light btn-small">
                Sign in
              </Link>
              <Link href="/sign-up" className="btn btn-primary btn-small">
                Get started
              </Link>
            </>
          )}
        </nav>

        {/* Mobile single-row actions + menu toggle */}
        <div className="site-nav-mobile-bar">
          {user ? (
            <Link href={dashboardHref} className="btn btn-primary btn-small">
              Dashboard
            </Link>
          ) : (
            <Link href="/sign-in" className="btn btn-light btn-small">
              Sign in
            </Link>
          )}
          <button
            type="button"
            className="site-menu-toggle"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="site-mobile-drawer" aria-label="Mobile menu">
          <Link
            href="/opportunities"
            className={`site-drawer-link ${active === "opportunities" ? "is-active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            Opportunities
          </Link>
          <Link
            href="/pricing"
            className={`site-drawer-link ${active === "pricing" ? "is-active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            Pricing
          </Link>
          <Link
            href="/privacy"
            className={`site-drawer-link ${active === "privacy" ? "is-active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            Privacy Policy
          </Link>
          <Link
            href="/terms"
            className={`site-drawer-link ${active === "terms" ? "is-active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            Terms of Service
          </Link>
          {user ? (
            <Link
              href={dashboardHref}
              className="btn btn-primary"
              style={{ width: "100%", marginTop: 6 }}
              onClick={() => setMenuOpen(false)}
            >
              Open Dashboard <ArrowRight size={15} />
            </Link>
          ) : (
            <Link
              href="/sign-up"
              className="btn btn-primary"
              style={{ width: "100%", marginTop: 6 }}
              onClick={() => setMenuOpen(false)}
            >
              Get started <ArrowRight size={15} />
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

export function PublicFooter({ user }: { user?: PublicUserSummary }) {
  return (
    <footer className="site-footer">
      <div className="site-container site-footer-inner">
        <div className="site-footer-credit">
          <span className="site-footer-brand-row">
            <span className="site-footer-brand">
              Scholar<span>Match</span>
            </span>
            <span className="site-footer-dot" aria-hidden="true">·</span>
            <span>© 2026</span>
          </span>
          <span className="site-footer-dev">Developed by Sumaiya Fatiha Mim</span>
        </div>
        <nav className="site-footer-links" aria-label="Footer links">
          <Link href="/opportunities">Opportunities</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href={user ? (user.isAdmin ? "/admin" : "/dashboard") : "/sign-in"}>
            {user ? "Dashboard" : "Sign in"}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
