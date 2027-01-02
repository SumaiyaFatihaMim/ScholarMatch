"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, Eye, FileText, LoaderCircle, Search, Users } from "lucide-react";
import { formatBytes, type StoredCvMeta } from "@/lib/admin-types";
import { cvContentType } from "@/lib/cv-file";
import type { Profile } from "@/lib/data";
import CvViewer from "../scholarmatch/cv-viewer";
import { AdminHeader, formatAdminDate, userInitials } from "./admin-chrome";

type CvRecord = {
  id: string;
  accountName: string;
  accountEmail: string;
  isAdmin: boolean;
  createdAt: string;
  hasProfile: boolean;
  trackedCount: number;
  outreachCount: number;
  profile?: Profile;
  cvFile: StoredCvMeta | null;
};

type CvFilter = "all" | "with-cv" | "with-profile" | "missing";

function profileDetails(profile: Profile): Array<[string, string]> {
  return [
    ["Profile name", profile.name],
    ["Profile email", profile.email],
    ["University", profile.university],
    ["Graduation year", profile.graduationYear],
    ["Current degree", profile.currentDegree || ""],
    ["Degree sought", profile.degree],
    ["Main field", profile.field],
    ["GPA", profile.gpa ? `${profile.gpa} / ${profile.gpaScale}` : "Not entered"],
    ["IELTS", profile.ielts ? String(profile.ielts) : "Not entered"],
    ["Google Scholar", profile.scholarUrl || ""],
    ["h-index", profile.hIndex ? String(profile.hIndex) : ""],
    ["Skills", profile.skills],
    ["Research interests", profile.interests],
    ["Projects / research work", profile.projects],
    ["Target countries", profile.targetCountries],
    ["Funding required", profile.fundingRequired ? "Yes" : "No"],
    ["Research statement", profile.statement],
  ].map(([label, value]) => [label, value.trim() || "Not provided"] as [string, string]);
}

export default function CvProfiles() {
  const [profiles, setProfiles] = useState<CvRecord[]>([]);
  const [cvStorageConfigured, setCvStorageConfigured] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CvFilter>("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [viewer, setViewer] = useState<{ name: string; url: string; downloadUrl: string } | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/cvs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load saved CV profiles.");
      if (!Array.isArray(data.profiles)) throw new Error("The CV profile response was invalid.");
      setProfiles(data.profiles);
      setCvStorageConfigured(data.cvStorageConfigured !== false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load saved CV profiles.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const counts = useMemo(
    () => ({
      total: profiles.length,
      withCv: profiles.filter((r) => Boolean(r.cvFile)).length,
      withProfile: profiles.filter((r) => r.hasProfile).length,
      withProjects: profiles.filter((r) => Boolean(r.profile?.projects?.trim())).length,
      missing: profiles.filter((r) => !r.hasProfile && !r.cvFile).length,
    }),
    [profiles],
  );

  const filteredProfiles = useMemo(() => {
    const term = query.trim().toLowerCase();
    return profiles.filter((record) => {
      if (filter === "with-cv" && !record.cvFile) return false;
      if (filter === "with-profile" && !record.hasProfile) return false;
      if (filter === "missing" && (record.hasProfile || record.cvFile)) return false;
      if (!term) return true;
      const p = record.profile;
      return [
        record.accountName,
        record.accountEmail,
        record.cvFile?.name,
        p?.name,
        p?.email,
        p?.university,
        p?.graduationYear,
        p?.degree,
        p?.currentDegree,
        p?.field,
        p?.skills,
        p?.interests,
        p?.projects,
        p?.targetCountries,
        p?.statement,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [profiles, query, filter]);

  async function viewCv(record: CvRecord) {
    if (!record.cvFile) return;
    setBusyId(record.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/cvs/${encodeURIComponent(record.id)}/file`, { cache: "no-store" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not open student CV.");
      }
      const type = cvContentType(record.cvFile.name) || "";
      const blob = new Blob([await response.arrayBuffer()], {
        type: type === "text/plain" ? "text/plain;charset=utf-8" : type,
      });
      setViewer({
        name: `${record.accountName} — ${record.cvFile.name}`,
        url: URL.createObjectURL(blob),
        downloadUrl: `/api/admin/cvs/${encodeURIComponent(record.id)}/file?download=1`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open student CV.");
    } finally {
      setBusyId("");
    }
  }

  function closeViewer() {
    if (viewer) URL.revokeObjectURL(viewer.url);
    setViewer(null);
  }

  return (
    <div className="admin-page">
      <AdminHeader
        section="cvs"
        onRefresh={() => void load()}
        loading={loading}
        error={error}
        onDismiss={() => setError("")}
        action={
          <a className="btn btn-primary" href="/api/admin/export?type=academic&format=csv">
            <Download size={16} /> Export CSV
          </a>
        }
      />

      <div className="admin-mini-stats">
        <div className="admin-mini-stat"><strong>{counts.total}</strong><span>Total accounts</span></div>
        <div className="admin-mini-stat is-green"><strong>{counts.withCv}</strong><span>CV files uploaded</span></div>
        <div className="admin-mini-stat is-blue"><strong>{counts.withProfile}</strong><span>Profiles saved</span></div>
        <div className="admin-mini-stat"><strong>{counts.withProjects}</strong><span>With projects</span></div>
      </div>

      {!cvStorageConfigured && (
        <div className="admin-feedback is-error" role="status">
          Private CV file storage is not configured (`SUPABASE_SECRET_KEY`). Showing saved profile fields only.
        </div>
      )}

      <div className="admin-cv-toolbar">
        <label className="admin-search" style={{ margin: 0, flex: 1, minWidth: 220 }}>
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search user, CV filename, university, skills, or interests"
          />
        </label>
        <div className="admin-filter-pills" style={{ margin: 0 }} role="group" aria-label="Filter CVs">
          {(
            [
              ["all", `All (${counts.total})`],
              ["with-cv", `CV uploaded (${counts.withCv})`],
              ["with-profile", `Profile saved (${counts.withProfile})`],
              ["missing", `Empty (${counts.missing})`],
            ] as Array<[CvFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`admin-filter-pill ${filter === id ? "active" : ""}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="admin-loading">
          <LoaderCircle className="spin" size={24} /> Loading student CVs &amp; profiles…
        </div>
      ) : filteredProfiles.length === 0 ? (
        <div className="panel admin-panel admin-empty">
          {profiles.length ? "No student records match your current filter." : "No user profiles are available yet."}
        </div>
      ) : (
        <section className="admin-cv-list" aria-label="Student CVs and profiles">
          {filteredProfiles.map((record) => (
            <details className="panel admin-panel admin-cv-record" key={record.id}>
              <summary>
                <span className="admin-user-avatar">{userInitials(record.accountName)}</span>
                <span>
                  <strong>{record.accountName}</strong>
                  <small>
                    {record.accountEmail} · Joined {formatAdminDate(record.createdAt)}
                    {record.cvFile ? ` · ${record.cvFile.name} (${formatBytes(record.cvFile.size)})` : ""}
                  </small>
                </span>
                <span className="admin-row-badges">
                  {record.cvFile && <span className="admin-mini-badge is-cv">CV uploaded</span>}
                  <span className={`admin-role ${record.hasProfile ? "role-admin" : ""}`}>
                    {record.hasProfile ? "Profile saved" : "No profile"}
                  </span>
                </span>
                <ChevronRight size={17} />
              </summary>

              <div className="admin-cv-record-details">
                <div className="admin-cv-action-bar">
                  <div className="admin-cv-file-meta">
                    <FileText size={16} />
                    <span>
                      {record.cvFile
                        ? `${record.cvFile.name} · ${formatBytes(record.cvFile.size)} · Uploaded ${formatAdminDate(record.cvFile.savedAt)}`
                        : "No CV file uploaded by this student yet."}
                    </span>
                  </div>
                  <div className="admin-catalog-actions">
                    {record.cvFile && !/\.docx$/i.test(record.cvFile.name) && (
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        disabled={busyId === record.id}
                        onClick={() => void viewCv(record)}
                      >
                        {busyId === record.id ? <LoaderCircle size={14} className="spin" /> : <Eye size={14} />}
                        View CV
                      </button>
                    )}
                    {record.cvFile && (
                      <a
                        className="btn btn-light btn-small"
                        href={`/api/admin/cvs/${encodeURIComponent(record.id)}/file?download=1`}
                      >
                        <Download size={14} /> Download CV
                      </a>
                    )}
                    <Link className="btn btn-light btn-small" href={`/admin/users?userId=${encodeURIComponent(record.id)}`}>
                      <Users size={14} /> Manage user
                    </Link>
                  </div>
                </div>

                {record.profile ? (
                  <div className="admin-profile-grid">
                    {profileDetails(record.profile).map(([label, value]) => (
                      <div key={label}>
                        <small>{label}</small>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">This account has not saved an academic profile yet.</p>
                )}
              </div>
            </details>
          ))}
        </section>
      )}

      {viewer && (
        <CvViewer
          name={viewer.name}
          url={viewer.url}
          downloadUrl={viewer.downloadUrl}
          onClose={closeViewer}
        />
      )}
    </div>
  );
}
