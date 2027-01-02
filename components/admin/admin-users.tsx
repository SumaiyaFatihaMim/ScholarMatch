"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Mail,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { formatBytes, type AdminUserSummary, type StoredCvMeta } from "@/lib/admin-types";
import { cvContentType } from "@/lib/cv-file";
import type { Profile, Store } from "@/lib/data";
import CvViewer from "../scholarmatch/cv-viewer";
import { degreeOptions, gpaScaleOptions } from "../scholarmatch/ui";
import SelectField from "../select-field";
import { formatAdminDate, readAdminJson, userInitials } from "./admin-chrome";

type UserDetail = {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  workspace: Store | null;
  cvFile: StoredCvMeta | null;
  cvStorageConfigured: boolean;
  sentEmailsCount: number;
  repliesCount: number;
  dncCount: number;
  mailboxConnected: boolean;
  mailboxEmail: string | null;
};

type RoleFilter = "all" | "students" | "admins" | "cv" | "profile";

const sortOptions = [
  { value: "newest", label: "Newest joined" },
  { value: "name", label: "Name (A–Z)" },
  { value: "tracked", label: "Most tracked" },
  { value: "outreach", label: "Most outreach" },
];

function emptyProfile(name: string, email: string): Profile {
  return {
    name,
    email,
    university: "",
    graduationYear: "",
    degree: "Master's",
    field: "",
    gpa: 0,
    gpaScale: 4,
    ielts: 0,
    skills: "",
    interests: "",
    projects: "",
    targetCountries: "",
    fundingRequired: false,
    statement: "",
  };
}

export default function AdminUsers({
  currentUserId,
  initialUserId = "",
  users,
  setUsers,
  onReloadStats,
  busy,
  setBusy,
  setError,
  setMessage,
}: {
  currentUserId: string;
  initialUserId?: string;
  users: AdminUserSummary[];
  setUsers: React.Dispatch<React.SetStateAction<AdminUserSummary[]>>;
  onReloadStats: () => Promise<void>;
  busy: boolean;
  setBusy: (value: boolean) => void;
  setError: (value: string) => void;
  setMessage: (value: string) => void;
}) {
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [profileDraft, setProfileDraft] = useState<Profile | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [sortBy, setSortBy] = useState("newest");
  const [viewer, setViewer] = useState<{ name: string; url: string; downloadUrl: string } | null>(null);

  const filteredUsers = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = users.filter((user) => {
      if (filter === "students" && user.isAdmin) return false;
      if (filter === "admins" && !user.isAdmin) return false;
      if (filter === "cv" && !user.cvFile) return false;
      if (filter === "profile" && !user.hasProfile) return false;
      if (!term) return true;
      return `${user.name} ${user.email} ${user.university} ${user.field}`.toLowerCase().includes(term);
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "tracked") return b.trackedCount - a.trackedCount;
      if (sortBy === "outreach") return b.sentEmailsCount - a.sentEmailsCount || b.outreachCount - a.outreachCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [users, query, filter, sortBy]);

  async function showUser(userId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    setSelectedUser(null);
    try {
      const data = await readAdminJson(await fetch(`/api/admin?userId=${encodeURIComponent(userId)}`, { cache: "no-store" }));
      setSelectedUser(data.user);
      const savedProfile: Profile = data.user.workspace?.profile || emptyProfile(data.user.name, data.user.email);
      setProfileDraft({
        ...savedProfile,
        name: savedProfile.name || data.user.name,
        email: savedProfile.email || data.user.email,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load this account.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialUserId && /^\d+$/.test(initialUserId) && users.some((u) => u.id === initialUserId)) {
      void showUser(initialUserId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUserId]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUser || !profileDraft) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: selectedUser.id, profile: profileDraft }),
        }),
      );
      const cleanName = profileDraft.name.trim();
      const cleanEmail = profileDraft.email.trim().toLowerCase();
      const currentWorkspace = selectedUser.workspace || { profile: profileDraft, tracked: [], recipients: [] };
      const updated: UserDetail = {
        ...selectedUser,
        name: cleanName,
        email: cleanEmail,
        workspace: { ...currentWorkspace, profile: { ...profileDraft, name: cleanName, email: cleanEmail } },
      };
      setSelectedUser(updated);
      setProfileDraft(updated.workspace!.profile);
      setUsers((current) =>
        current.map((user) =>
          user.id === updated.id
            ? {
                ...user,
                name: updated.name,
                email: updated.email,
                university: profileDraft.university,
                field: profileDraft.field,
                degree: profileDraft.degree,
                hasProjects: Boolean(profileDraft.projects.trim()),
                hasProfile: true,
              }
            : user,
        ),
      );
      setMessage("Personal and academic profile saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update account details.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRole(user: { id: string; name: string; isAdmin: boolean }) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, isAdmin: !user.isAdmin }),
        }),
      );
      setUsers((current) => current.map((item) => (item.id === user.id ? { ...item, isAdmin: !user.isAdmin } : item)));
      setSelectedUser((current) => (current?.id === user.id ? { ...current, isAdmin: !current.isAdmin } : current));
      setMessage(`${user.name} is ${user.isAdmin ? "no longer an" : "now an"} administrator.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this role.");
    } finally {
      setBusy(false);
    }
  }

  async function viewCv(userId: string, cvFile: StoredCvMeta) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/cvs/${encodeURIComponent(userId)}/file`, { cache: "no-store" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Could not open student CV.");
      }
      const type = cvContentType(cvFile.name) || "";
      const blob = new Blob([await response.arrayBuffer()], {
        type: type === "text/plain" ? "text/plain;charset=utf-8" : type,
      });
      setViewer({
        name: cvFile.name,
        url: URL.createObjectURL(blob),
        downloadUrl: `/api/admin/cvs/${encodeURIComponent(userId)}/file?download=1`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open student CV.");
    } finally {
      setBusy(false);
    }
  }

  function closeViewer() {
    if (viewer) URL.revokeObjectURL(viewer.url);
    setViewer(null);
  }

  async function deleteCvOnly(user: UserDetail) {
    if (!user.cvFile) return;
    if (!window.confirm(`Delete saved CV "${user.cvFile.name}" for ${user.name}? Their profile fields remain.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, scope: "cv" }),
        }),
      );
      setSelectedUser((current) => (current?.id === user.id ? { ...current, cvFile: null } : current));
      setUsers((current) => current.map((item) => (item.id === user.id ? { ...item, cvFile: null } : item)));
      setMessage(`Deleted CV file for ${user.name}.`);
      await onReloadStats();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete CV file.");
    } finally {
      setBusy(false);
    }
  }

  async function clearProfileData(user: UserDetail) {
    if (
      !window.confirm(
        `Clear ${user.name}'s saved academic profile, tracked items, outreach drafts, and uploaded CV? Their login account stays active.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, scope: "profile" }),
        }),
      );
      setSelectedUser((current) =>
        current?.id === user.id ? { ...current, workspace: null, cvFile: null } : current,
      );
      setProfileDraft(emptyProfile(user.name, user.email));
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? {
                ...item,
                trackedCount: 0,
                outreachCount: 0,
                hasProjects: false,
                hasProfile: false,
                university: "",
                field: "",
                degree: "",
                cvFile: null,
              }
            : item,
        ),
      );
      setMessage(`Cleared academic profile and CV data for ${user.name}.`);
      await onReloadStats();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not clear user profile.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteUserAccount(user: { id: string; name: string; email: string }) {
    if (
      !window.confirm(
        `Permanently delete ${user.name} (${user.email}) and ALL profile, CV, tracker, mailbox, session, and outreach data?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, scope: "account" }),
        }),
      );
      setUsers((current) => current.filter((item) => item.id !== user.id));
      if (selectedUser?.id === user.id) {
        setSelectedUser(null);
        setProfileDraft(null);
      }
      setMessage("Account, CV, and all workspace data permanently deleted.");
      await onReloadStats();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this account.");
    } finally {
      setBusy(false);
    }
  }

  const profile = profileDraft;
  const workspace = selectedUser?.workspace;
  const counts = {
    all: users.length,
    students: users.filter((u) => !u.isAdmin).length,
    admins: users.filter((u) => u.isAdmin).length,
    cv: users.filter((u) => Boolean(u.cvFile)).length,
    profile: users.filter((u) => u.hasProfile).length,
  };

  return (
    <section className={`admin-section admin-users-layout ${selectedUser ? "has-selected" : ""}`}>
      <div className="panel admin-panel admin-user-directory">
        <div className="admin-panel-head">
          <div>
            <h2>Account directory ({filteredUsers.length})</h2>
            <p>Select any account to view CV, edit profile, manage role, or delete user data.</p>
          </div>
          <SelectField size="small" value={sortBy} options={sortOptions} onChange={setSortBy} ariaLabel="Sort users" />
        </div>

        <label className="admin-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, university, or field"
          />
        </label>

        <div className="admin-filter-pills" role="group" aria-label="Filter users">
          {(
            [
              ["all", `All (${counts.all})`],
              ["students", `Students (${counts.students})`],
              ["admins", `Admins (${counts.admins})`],
              ["cv", `Has CV (${counts.cv})`],
              ["profile", `Has profile (${counts.profile})`],
            ] as Array<[RoleFilter, string]>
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

        <div className="admin-mobile-users">
          {filteredUsers.map((user) => (
            <button
              key={user.id}
              className={`admin-mobile-user-card ${selectedUser?.id === user.id ? "selected" : ""}`}
              onClick={() => void showUser(user.id)}
            >
              <span className="admin-user-avatar">{userInitials(user.name)}</span>
              <span className="admin-user-main">
                <strong>{user.name}</strong>
                <small>{user.email}</small>
                <small>
                  {user.trackedCount} tracked · {user.sentEmailsCount} sent
                  {user.cvFile ? " · CV uploaded" : ""}
                </small>
              </span>
              <span className={`admin-role ${user.isAdmin ? "role-admin" : ""}`}>
                {user.isAdmin ? "Admin" : "Student"}
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
          {filteredUsers.length === 0 && <p className="admin-empty">No accounts match your filter.</p>}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Role</th>
                <th>Profile / CV</th>
                <th>Tracked</th>
                <th>Sent</th>
                <th>Joined</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr
                  key={user.id}
                  className={selectedUser?.id === user.id ? "selected" : ""}
                  onClick={() => void showUser(user.id)}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void showUser(user.id);
                  }}
                >
                  <td>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </td>
                  <td>
                    <span className={`admin-role ${user.isAdmin ? "role-admin" : ""}`}>
                      {user.isAdmin ? "Admin" : "Student"}
                    </span>
                  </td>
                  <td>
                    <span className="admin-row-badges">
                      {user.hasProfile ? <span className="admin-mini-badge is-profile">Profile</span> : <span className="admin-mini-badge">—</span>}
                      {user.cvFile && <span className="admin-mini-badge is-cv">CV</span>}
                    </span>
                  </td>
                  <td>{user.trackedCount}</td>
                  <td>{user.sentEmailsCount}</td>
                  <td>{formatAdminDate(user.createdAt)}</td>
                  <td>
                    <button
                      type="button"
                      className="admin-icon-danger"
                      style={{ width: 28, height: 28 }}
                      title={user.id === currentUserId ? "Cannot delete active admin" : `Delete ${user.name}`}
                      aria-label={`Delete ${user.name}`}
                      disabled={busy || user.id === currentUserId}
                      onClick={(event) => {
                        event.stopPropagation();
                        void deleteUserAccount(user);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="admin-empty">
                    No accounts match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <aside className="panel admin-panel admin-user-detail">
        {!selectedUser ? (
          <div className="admin-select-empty">
            <span><Users size={23} /></span>
            <h2>Select an account</h2>
            <p>Inspect saved academic details, preview uploaded student CVs, edit profiles, or remove user records.</p>
          </div>
        ) : (
          <>
            <div className="admin-detail-head">
              <button className="admin-mobile-back" onClick={() => setSelectedUser(null)} aria-label="Back to account list">
                <ArrowLeft size={18} />
              </button>
              <span className="admin-user-avatar large">{userInitials(selectedUser.name)}</span>
              <div style={{ minWidth: 0 }}>
                <h2>{selectedUser.name}</h2>
                <p>{selectedUser.email}</p>
              </div>
            </div>
            <div className="admin-detail-meta">
              <span>Joined</span>
              <strong>{formatAdminDate(selectedUser.createdAt)}</strong>
            </div>
            <div className="admin-detail-meta">
              <span>Gmail connection</span>
              <strong>{selectedUser.mailboxConnected ? selectedUser.mailboxEmail || "Connected" : "Not connected"}</strong>
            </div>

            <div className="admin-workspace-counts">
              <div><BriefcaseBusiness size={15} /><span>Tracked</span><strong>{workspace?.tracked.length || 0}</strong></div>
              <div><BookOpen size={15} /><span>Drafts</span><strong>{workspace?.recipients.length || 0}</strong></div>
              <div><Mail size={15} /><span>Emails sent</span><strong>{selectedUser.sentEmailsCount}</strong></div>
              <div><Check size={15} /><span>Replies</span><strong>{selectedUser.repliesCount}</strong></div>
            </div>

            <div className="admin-role-control">
              <div>
                <strong>Administrator access</strong>
                <small>{selectedUser.isAdmin ? "Full platform management access" : "Standard student access"}</small>
              </div>
              <button
                className={`admin-switch ${selectedUser.isAdmin ? "on" : ""}`}
                role="switch"
                aria-checked={selectedUser.isAdmin}
                aria-label={`Change administrator access for ${selectedUser.name}`}
                title={selectedUser.id === currentUserId ? "Use another admin account to remove your own access" : ""}
                disabled={busy || selectedUser.id === currentUserId}
                onClick={() => void updateRole(selectedUser)}
              >
                <span />
              </button>
            </div>

            {/* Uploaded Student CV Card */}
            <div className="admin-cv-box">
              <div className="admin-cv-box-head">
                <FileText size={16} />
                <div>
                  <strong>{selectedUser.cvFile ? selectedUser.cvFile.name : "No CV file uploaded"}</strong>
                  <small>
                    {selectedUser.cvFile
                      ? `${formatBytes(selectedUser.cvFile.size)} · Saved ${formatAdminDate(selectedUser.cvFile.savedAt)}`
                      : selectedUser.cvStorageConfigured
                        ? "This user has not uploaded a CV file."
                        : "CV storage bucket is not configured."}
                  </small>
                </div>
              </div>
              {selectedUser.cvFile && (
                <div className="admin-cv-box-actions">
                  {!/\.docx$/i.test(selectedUser.cvFile.name) && (
                    <button
                      type="button"
                      className="btn btn-light btn-small"
                      disabled={busy}
                      onClick={() => void viewCv(selectedUser.id, selectedUser.cvFile!)}
                    >
                      <Eye size={14} /> View CV
                    </button>
                  )}
                  <a
                    className="btn btn-light btn-small"
                    href={`/api/admin/cvs/${encodeURIComponent(selectedUser.id)}/file?download=1`}
                  >
                    <Download size={14} /> Download
                  </a>
                  <button
                    type="button"
                    className="admin-icon-danger"
                    title="Delete CV file"
                    aria-label="Delete CV file"
                    disabled={busy}
                    onClick={() => void deleteCvOnly(selectedUser)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>

            {profile && (
              <form className="admin-profile-editor" onSubmit={saveProfile}>
                <section className="admin-profile-block">
                  <h3><Users size={15} /> Personal information</h3>
                  <label className="field">
                    <span>Full name</span>
                    <input
                      className="form-control"
                      required
                      minLength={2}
                      maxLength={100}
                      value={profile.name}
                      onChange={(event) => setProfileDraft({ ...profile, name: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Email address</span>
                    <input
                      className="form-control"
                      type="email"
                      required
                      maxLength={254}
                      value={profile.email}
                      onChange={(event) => setProfileDraft({ ...profile, email: event.target.value })}
                    />
                  </label>
                </section>
                <section className="admin-profile-block">
                  <h3><GraduationCap size={15} /> Academic information</h3>
                  <label className="field">
                    <span>University</span>
                    <input
                      className="form-control"
                      maxLength={200}
                      value={profile.university}
                      onChange={(event) => setProfileDraft({ ...profile, university: event.target.value })}
                    />
                  </label>
                  <div className="form-grid">
                    <label className="field">
                      <span>Graduation year</span>
                      <input
                        className="form-control"
                        type="number"
                        min="1950"
                        max="2100"
                        step="1"
                        value={profile.graduationYear}
                        onChange={(event) => setProfileDraft({ ...profile, graduationYear: event.target.value })}
                      />
                    </label>
                    <SelectField
                      label="Degree sought"
                      value={profile.degree}
                      options={degreeOptions}
                      onChange={(degree) => setProfileDraft({ ...profile, degree })}
                    />
                    <label className="field">
                      <span>Main field</span>
                      <input
                        className="form-control"
                        maxLength={200}
                        value={profile.field}
                        onChange={(event) => setProfileDraft({ ...profile, field: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>GPA</span>
                      <input
                        className="form-control"
                        type="number"
                        min="0"
                        max={profile.gpaScale}
                        step="0.01"
                        value={profile.gpa || ""}
                        onChange={(event) => setProfileDraft({ ...profile, gpa: event.target.value ? Number(event.target.value) : 0 })}
                      />
                    </label>
                    <SelectField
                      label="GPA scale"
                      value={profile.gpaScale}
                      options={gpaScaleOptions}
                      onChange={(gpaScale) => setProfileDraft({ ...profile, gpaScale })}
                    />
                    <label className="field">
                      <span>IELTS overall band</span>
                      <input
                        className="form-control"
                        type="number"
                        min="0"
                        max="9"
                        step="0.5"
                        value={profile.ielts || ""}
                        onChange={(event) => setProfileDraft({ ...profile, ielts: event.target.value ? Number(event.target.value) : 0 })}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span>Target countries</span>
                    <input
                      className="form-control"
                      maxLength={1000}
                      value={profile.targetCountries}
                      onChange={(event) => setProfileDraft({ ...profile, targetCountries: event.target.value })}
                    />
                  </label>
                  <label className="toggle-row" style={{ marginTop: 4 }}>
                    <input
                      type="checkbox"
                      checked={profile.fundingRequired}
                      onChange={(event) => setProfileDraft({ ...profile, fundingRequired: event.target.checked })}
                    />
                    <span>Looking for funded opportunities</span>
                  </label>
                  <label className="field">
                    <span>Skills</span>
                    <textarea
                      className="form-control"
                      rows={2}
                      maxLength={2000}
                      value={profile.skills}
                      onChange={(event) => setProfileDraft({ ...profile, skills: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Research interests</span>
                    <textarea
                      className="form-control"
                      rows={2}
                      maxLength={2000}
                      value={profile.interests}
                      onChange={(event) => setProfileDraft({ ...profile, interests: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Projects / research work</span>
                    <textarea
                      className="form-control"
                      rows={3}
                      maxLength={10000}
                      value={profile.projects}
                      onChange={(event) => setProfileDraft({ ...profile, projects: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Research statement</span>
                    <textarea
                      className="form-control"
                      rows={3}
                      maxLength={10000}
                      value={profile.statement}
                      onChange={(event) => setProfileDraft({ ...profile, statement: event.target.value })}
                    />
                  </label>
                </section>
                <button className="btn btn-primary full" type="submit" disabled={busy}>
                  <Check size={15} /> Save personal &amp; academic profile
                </button>
              </form>
            )}

            {workspace?.tracked.length ? (
              <div className="admin-project-block">
                <h3>Application tracker ({workspace.tracked.length})</h3>
                {workspace.tracked.map((item) => (
                  <div className="admin-compact-row" key={`${item.kind}-${item.id}`}>
                    <span>{item.title}</span>
                    <small>{item.stage === "Interested" ? "Saved" : item.stage}</small>
                  </div>
                ))}
              </div>
            ) : null}

            {workspace?.recipients.length ? (
              <div className="admin-project-block">
                <h3>Outreach researchers ({workspace.recipients.length})</h3>
                {workspace.recipients.map((item) => (
                  <div className="admin-compact-row" key={item.id}>
                    <span>{item.professor.name}</span>
                    <small>{item.approved ? "Approved" : "Draft"}</small>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="admin-danger-zone">
              <button
                type="button"
                className="btn btn-light full"
                disabled={busy || (!workspace && !selectedUser.cvFile)}
                onClick={() => void clearProfileData(selectedUser)}
              >
                <RotateCcw size={15} /> Delete profile &amp; CV data (keep account)
              </button>
              <button
                type="button"
                className="btn btn-danger full"
                disabled={busy || selectedUser.id === currentUserId}
                onClick={() => void deleteUserAccount(selectedUser)}
              >
                <Trash2 size={15} /> Delete user account permanently
              </button>
              <p className="admin-footnote">
                Account deletion cascades to sessions, workspace, outreach logs, Gmail tokens, preferences, and saved CV files.
              </p>
            </div>
          </>
        )}
      </aside>

      {viewer && (
        <CvViewer
          name={viewer.name}
          url={viewer.url}
          downloadUrl={viewer.downloadUrl}
          onClose={closeViewer}
        />
      )}
    </section>
  );
}
