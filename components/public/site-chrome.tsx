import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";

type PublicUserSummary = {
  isAdmin?: boolean;
} | null;

export function PublicHeader({
  user,
  active,
}: {
  user?: PublicUserSummary;
  active?: "home" | "opportunities" | "privacy" | "terms";
}) {
  const dashboardHref = user?.isAdmin ? "/admin" : "/dashboard";

  return (
    <header className="pub-header">
      <div className="pub-container pub-header-inner">
        <Link href="/" className="pub-brand" aria-label="ScholarMatch home">
          <span className="brand-mark pub-brand-mark">
            <GraduationCap size={19} strokeWidth={2.4} />
          </span>
          <span className="pub-brand-text">
            Scholar<span>Match</span>
          </span>
        </Link>

        <nav className="pub-nav" aria-label="Primary">
          <Link
            href="/opportunities"
            className={`pub-nav-link ${active === "opportunities" ? "is-active" : ""}`}
          >
            Opportunities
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
      </div>
    </header>
  );
}

export function PublicFooter({ user }: { user?: PublicUserSummary }) {
  return (
    <footer className="pub-footer">
      <div className="pub-container pub-footer-inner">
        <div className="pub-footer-brand">
          <strong>
            Scholar<span>Match</span>
          </strong>
          <span className="pub-footer-dot">·</span>
          <span>© 2026</span>
          <span className="pub-footer-dot">·</span>
          <a href="mailto:sumaiyafatihamim@gmail.com">sumaiyafatihamim@gmail.com</a>
        </div>
        <nav className="pub-footer-links" aria-label="Legal and quick links">
          <Link href="/opportunities">Opportunities</Link>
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
