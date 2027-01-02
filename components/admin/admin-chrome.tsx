"use client";

import Link from "next/link";
import {
  Activity,
  BriefcaseBusiness,
  Crown,
  Download,
  FileText,
  Globe,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

export type AdminSection =
  | "overview"
  | "users"
  | "cvs"
  | "opportunities"
  | "professors"
  | "plans"
  | "website"
  | "exports";

export const adminSections = [
  { id: "overview" as const, label: "Overview", icon: Activity, href: "/admin" },
  { id: "users" as const, label: "Users", icon: Users, href: "/admin/users" },
  { id: "cvs" as const, label: "CVs", icon: FileText, href: "/admin/cvs" },
  { id: "opportunities" as const, label: "Opportunities", icon: BriefcaseBusiness, href: "/admin/opportunities" },
  { id: "professors" as const, label: "Professors", icon: GraduationCap, href: "/admin/professors" },
  { id: "plans" as const, label: "Plans", icon: Crown, href: "/admin/plans" },
  { id: "website" as const, label: "Website", icon: Globe, href: "/admin/website" },
  { id: "exports" as const, label: "Exports", icon: Download, href: "/admin/exports" },
];

const sectionDescriptions: Record<AdminSection, string> = {
  overview: "Platform totals, user growth statistics, CV uploads, catalog health, and recent accounts.",
  users: "Search, filter, inspect, edit profiles, view student CVs, clear profile data, or delete accounts.",
  cvs: "Inspect saved academic profiles and preview or download student CV files from private storage.",
  opportunities: "Add, edit, sync live EURAXESS listings, and remove research opportunities shown to all users.",
  professors: "Manage the shared curated professor and researcher directory.",
  plans: "Edit the three subscription plans, approve requests, and change a student's plan.",
  website: "Review application routes, access boundaries, and shared platform catalog status.",
  exports: "Download CSV or JSON datasets for users, CVs/academics, opportunities, researchers, and platform totals.",
};

export async function readAdminJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The request could not be completed.");
  return data;
}

export function slug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function formatAdminDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function listValue(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

export function userInitials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "U";
}

export function AdminHeader({
  section,
  onRefresh,
  loading = false,
  busy = false,
  action,
  error = "",
  message = "",
  onDismiss,
}: {
  section: AdminSection;
  onRefresh?: () => void;
  loading?: boolean;
  busy?: boolean;
  action?: React.ReactNode;
  error?: string;
  message?: string;
  onDismiss?: () => void;
}) {
  const current = adminSections.find((item) => item.id === section);
  return (
    <>
      <header className="admin-heading">
        <div>
          <div className="admin-kicker">
            <span />
            <ShieldCheck size={14} /> ADMINISTRATION
          </div>
          <h1>{current?.label || "Overview"}</h1>
          <p>{sectionDescriptions[section]}</p>
        </div>
        <div className="header-actions">
          {action}
          {onRefresh && (
            <button className="btn btn-light" onClick={onRefresh} disabled={loading || busy}>
              <RefreshCw size={16} className={loading ? "spin" : undefined} /> Refresh data
            </button>
          )}
        </div>
      </header>

      <div className="admin-safety">
        <ShieldCheck size={18} />
        <span>
          Restricted administrator console. All actions are verified server-side; administrator accounts cannot be self-registered.
        </span>
      </div>

      {(error || message) && (
        <div className={`admin-feedback ${error ? "is-error" : "is-success"}`} role={error ? "alert" : "status"}>
          <span>{error || message}</span>
          {onDismiss && (
            <button aria-label="Dismiss message" onClick={onDismiss}>
              <X size={15} />
            </button>
          )}
        </div>
      )}

      <nav className="admin-tabs" aria-label="Admin sections">
        {adminSections.map((item) => (
          <Link key={item.id} href={item.href} className={section === item.id ? "active" : ""}>
            <item.icon size={15} />
            {item.label}
          </Link>
        ))}
      </nav>
      <nav className="admin-mobile-nav" aria-label="Admin navigation">
        {adminSections.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={section === item.id ? "active" : ""}
            aria-current={section === item.id ? "page" : undefined}
          >
            <item.icon size={19} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
