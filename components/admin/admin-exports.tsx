"use client";

import {
  Activity,
  BriefcaseBusiness,
  Database,
  Download,
  FileJson,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdminPlatformStats } from "@/lib/admin-types";

export default function AdminExports({
  userCount,
  stats,
  opportunitiesCount,
  professorsCount,
}: {
  userCount: number;
  stats: AdminPlatformStats | null;
  opportunitiesCount: number;
  professorsCount: number;
}) {
  const cvCount = stats?.totals.cvFiles ?? 0;

  return (
    <section className="admin-section admin-export-grid">
      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon personal"><Users size={20} /></span>
        <h2>Personal user directory</h2>
        <p>Account identity, contact details, role, tracker/draft counts, and registration date.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=personal&format=csv">
            <Download size={15} /> CSV
          </a>
          <a className="btn btn-light btn-small" href="/api/admin/export?type=personal&format=json">
            <FileJson size={15} /> JSON
          </a>
        </div>
        <small>{userCount} user records</small>
      </article>

      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon academic"><GraduationCap size={20} /></span>
        <h2>Academic &amp; CV profiles</h2>
        <p>University, degrees, GPA, IELTS, h-index, Scholar URL, skills, interests, projects, and statement.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=academic&format=csv">
            <Download size={15} /> CSV
          </a>
          <a className="btn btn-light btn-small" href="/api/admin/export?type=academic&format=json">
            <FileJson size={15} /> JSON
          </a>
        </div>
        <small>{userCount} profiles · {cvCount} CV files stored</small>
      </article>

      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon blue"><BriefcaseBusiness size={20} /></span>
        <h2>Opportunities catalog</h2>
        <p>Full shared opportunities list including source, country, type, deadline, URL, funding, and criteria.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=opportunities&format=csv">
            <Download size={15} /> CSV
          </a>
          <a className="btn btn-light btn-small" href="/api/admin/export?type=opportunities&format=json">
            <FileJson size={15} /> JSON
          </a>
        </div>
        <small>{opportunitiesCount} opportunities</small>
      </article>

      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon purple"><GraduationCap size={20} /></span>
        <h2>Curated researchers</h2>
        <p>Shared faculty directory with institution, country, topics, verified domain, email, and h-index.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=professors&format=csv">
            <Download size={15} /> CSV
          </a>
          <a className="btn btn-light btn-small" href="/api/admin/export?type=professors&format=json">
            <FileJson size={15} /> JSON
          </a>
        </div>
        <small>{professorsCount} researchers</small>
      </article>

      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon orange"><Activity size={20} /></span>
        <h2>Platform totals &amp; statistics</h2>
        <p>Aggregated snapshot of users, active sessions, CVs, catalog counts, outreach activity, and compliance.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=summary&format=csv">
            <Download size={15} /> CSV
          </a>
          <a className="btn btn-light btn-small" href="/api/admin/export?type=summary&format=json">
            <FileJson size={15} /> JSON
          </a>
        </div>
        <small>Timestamped analytics snapshot</small>
      </article>

      <article className="panel admin-panel admin-export-card">
        <span className="admin-export-icon dark"><Database size={20} /></span>
        <h2>Complete platform backup</h2>
        <p>Structured JSON bundle containing totals, funnel metrics, monthly signups, users, opportunities, and researchers.</p>
        <div className="admin-export-actions">
          <a className="btn btn-primary btn-small" href="/api/admin/export?type=all">
            <FileJson size={15} /> Download JSON backup
          </a>
        </div>
        <small>Excludes secrets, hashes, and tokens</small>
      </article>

      <p className="admin-export-note">
        <ShieldCheck size={16} />
        Exports are administrator-only, uncached downloads with formula-injection neutralization on all CSV cells. Password hashes, session tokens, and encrypted OAuth credentials are never exported.
      </p>
    </section>
  );
}
