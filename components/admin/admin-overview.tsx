"use client";

import Link from "next/link";
import {
  Activity,
  BriefcaseBusiness,
  ChevronRight,
  Download,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  Shield,
  Users,
} from "lucide-react";
import { formatBytes, type AdminPlatformStats, type AdminStatBucket, type AdminUserSummary } from "@/lib/admin-types";
import { formatAdminDate, userInitials } from "./admin-chrome";

function HorizontalBars({
  items,
  tone = "blue",
  emptyText = "No data yet.",
}: {
  items: AdminStatBucket[];
  tone?: "blue" | "teal" | "purple" | "orange";
  emptyText?: string;
}) {
  if (!items.length) return <p className="admin-empty-left">{emptyText}</p>;
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div className="admin-hbar-list">
      {items.map((item) => (
        <div className="admin-hbar-row" key={item.label}>
          <span className="admin-hbar-label" title={item.label}>
            {item.label}
          </span>
          <span className="admin-hbar-track">
            <span
              className={`admin-hbar-fill tone-${tone}`}
              style={{ width: `${Math.max(item.count > 0 ? 4 : 0, Math.round((item.count / max) * 100))}%` }}
            />
          </span>
          <strong className="admin-hbar-value">{item.count}</strong>
        </div>
      ))}
    </div>
  );
}

export default function AdminOverview({
  users,
  stats,
}: {
  users: AdminUserSummary[];
  stats: AdminPlatformStats;
}) {
  const t = stats.totals;
  const maxSignup = Math.max(1, ...stats.signupsByMonth.map((b) => b.count));
  const funnelBase = Math.max(1, t.users);
  const fundedPct = t.opportunities > 0 ? Math.round((t.opportunitiesFunded / t.opportunities) * 100) : 0;

  return (
    <section className="admin-section">
      {/* Platform Totals KPI Grid */}
      <div className="admin-kpi-grid">
        <article className="admin-stat">
          <span className="admin-stat-icon blue"><Users size={18} /></span>
          <strong>{t.users}</strong>
          <small>Total registered users</small>
          <span className="admin-stat-meta">{t.students} students · {t.admins} admins · +{t.newLast7Days} this week</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon green"><Activity size={18} /></span>
          <strong>{t.activeSessions}</strong>
          <small>Active login sessions</small>
          <span className="admin-stat-meta">+{t.newLast30Days} joined in last 30 days</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon purple"><GraduationCap size={18} /></span>
          <strong>{t.profilesSaved}</strong>
          <small>Academic profiles saved</small>
          <span className="admin-stat-meta">{t.profilesWithProjects} with projects · {t.profilesWithIelts} with IELTS</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon orange"><FileText size={18} /></span>
          <strong>{t.cvFiles}</strong>
          <small>Uploaded student CVs</small>
          <span className="admin-stat-meta">{formatBytes(t.cvTotalBytes)} stored privately</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon blue"><BriefcaseBusiness size={18} /></span>
          <strong>{t.opportunities}</strong>
          <small>Platform opportunities</small>
          <span className="admin-stat-meta">{t.opportunitiesFunded} funded ({fundedPct}%) · {t.opportunityCountries} countries</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon green"><Shield size={18} /></span>
          <strong>{t.professors}</strong>
          <small>Curated researchers</small>
          <span className="admin-stat-meta">{t.opportunitiesEuraxess} EURAXESS · {t.opportunitiesCurated} curated opps</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon purple"><Globe size={18} /></span>
          <strong>{t.trackedItems}</strong>
          <small>Tracked applications</small>
          <span className="admin-stat-meta">{t.outreachDrafts} outreach drafts queued</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon orange"><Mail size={18} /></span>
          <strong>{t.emailsSent}</strong>
          <small>Outreach emails sent</small>
          <span className="admin-stat-meta">{t.emailsReplied} replies · {t.connectedMailboxes} Gmail linked</span>
        </article>
      </div>

      {/* Charts & Distributions */}
      <div className="admin-charts-grid">
        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>User signups (last 6 months)</h2>
              <p>Monthly account registrations across the platform.</p>
            </div>
            <span className="count-pill">{t.users} total</span>
          </div>
          <div className="admin-vchart" role="img" aria-label="Monthly user signups chart">
            {stats.signupsByMonth.map((bucket) => {
              const heightPct = bucket.count > 0 ? Math.max(12, Math.round((bucket.count / maxSignup) * 100)) : 3;
              return (
                <div className="admin-vchart-col" key={bucket.label}>
                  <span className="admin-vchart-val">{bucket.count}</span>
                  <div className="admin-vchart-track">
                    <span
                      className={`admin-vchart-bar ${bucket.count === 0 ? "is-zero" : ""}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <small>{bucket.label}</small>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Student activation funnel</h2>
              <p>How far registered users progress through the platform.</p>
            </div>
          </div>
          <div className="admin-funnel-list">
            {stats.funnel.map((step) => {
              const pct = Math.round((step.count / funnelBase) * 100);
              return (
                <div className="admin-funnel-row" key={step.label}>
                  <div className="admin-funnel-top">
                    <span>{step.label}</span>
                    <strong>{step.count} <small>({pct}%)</small></strong>
                  </div>
                  <div className="admin-hbar-track">
                    <span className="admin-hbar-fill tone-blue" style={{ width: `${Math.max(step.count > 0 ? 3 : 0, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Application pipeline totals</h2>
              <p>All student tracked items grouped by current stage.</p>
            </div>
            <span className="count-pill">{t.trackedItems}</span>
          </div>
          <HorizontalBars
            items={stats.stageBreakdown.map(({ label, count }) => ({ label, count }))}
            tone="purple"
          />
        </section>

        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Opportunities by type</h2>
              <p>{t.opportunitiesFunded} funded · {t.opportunities - t.opportunitiesFunded} unfunded across {t.opportunityCountries} countries.</p>
            </div>
            <Link className="text-link" href="/admin/opportunities">
              Manage <ChevronRight size={14} />
            </Link>
          </div>
          <HorizontalBars items={stats.opportunityTypes} tone="teal" emptyText="No opportunities in catalog yet." />
        </section>

        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Top opportunity countries</h2>
              <p>Where live and admin-curated listings are located.</p>
            </div>
          </div>
          <HorizontalBars items={stats.topOpportunityCountries} tone="blue" emptyText="No country data yet." />
        </section>

        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Top student interests &amp; targets</h2>
              <p>Aggregated from saved student profiles ({t.consentAccepted} consent accepted · {t.dncEntries} DNC entries).</p>
            </div>
          </div>
          <div className="admin-dual-chips">
            <div>
              <small className="admin-sublabel">Target countries</small>
              <div className="summary-tags">
                {stats.topStudentCountries.length ? (
                  stats.topStudentCountries.map((c) => (
                    <span className="chip" key={c.label}>{c.label} · {c.count}</span>
                  ))
                ) : (
                  <span className="admin-muted-inline">No target countries saved yet.</span>
                )}
              </div>
            </div>
            <div>
              <small className="admin-sublabel">Academic fields</small>
              <div className="summary-tags">
                {stats.topStudentFields.length ? (
                  stats.topStudentFields.map((f) => (
                    <span className="chip" key={f.label}>{f.label} · {f.count}</span>
                  ))
                ) : (
                  <span className="admin-muted-inline">No fields saved yet.</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Latest accounts + Quick management */}
      <div className="admin-overview-grid" style={{ marginTop: 18 }}>
        <section className="panel admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2>Latest accounts</h2>
              <p>Click any user to inspect their profile, CV file, or manage access.</p>
            </div>
            <Link className="text-link" href="/admin/users">
              Manage users <ChevronRight size={15} />
            </Link>
          </div>
          {users.length === 0 ? (
            <p className="admin-empty">No registered users yet.</p>
          ) : (
            users.slice(0, 6).map((user) => (
              <Link key={user.id} className="admin-user-row" href={`/admin/users?userId=${user.id}`}>
                <span className="admin-user-avatar">{userInitials(user.name)}</span>
                <span className="admin-user-main">
                  <strong>{user.name}</strong>
                  <small>{user.email} · Joined {formatAdminDate(user.createdAt)}</small>
                </span>
                <span className="admin-row-badges">
                  {user.cvFile && <span className="admin-mini-badge is-cv">CV</span>}
                  {user.hasProfile && <span className="admin-mini-badge is-profile">Profile</span>}
                  <span className={`admin-role ${user.isAdmin ? "role-admin" : ""}`}>
                    {user.isAdmin ? "Admin" : "Student"}
                  </span>
                </span>
                <ChevronRight size={16} />
              </Link>
            ))
          )}
        </section>

        <section className="panel admin-panel admin-quick-actions">
          <div className="admin-panel-head">
            <div>
              <h2>Quick management</h2>
              <p>Common administrator workflows.</p>
            </div>
            <Shield size={18} />
          </div>
          <div className="admin-catalog-count"><span>Opportunities</span><strong>{t.opportunities}</strong></div>
          <div className="admin-catalog-count"><span>Curated researchers</span><strong>{t.professors}</strong></div>
          <div className="admin-catalog-count"><span>Student CV files</span><strong>{t.cvFiles}</strong></div>
          <Link className="btn btn-primary full" href="/admin/opportunities">
            <BriefcaseBusiness size={15} /> Add / remove opportunities
          </Link>
          <Link className="btn btn-light full" href="/admin/cvs">
            <FileText size={15} /> View student CVs
          </Link>
          <Link className="btn btn-light full" href="/admin/users">
            <Users size={15} /> User management
          </Link>
          <Link className="btn btn-light full" href="/admin/exports">
            <Download size={15} /> Export platform data
          </Link>
        </section>
      </div>
    </section>
  );
}
