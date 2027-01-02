"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BriefcaseBusiness, Check, ChevronRight, Globe, GraduationCap, LoaderCircle, Plus, Trash2 } from "lucide-react";
import type { AdminPlatformStats, AdminUserSummary } from "@/lib/admin-types";
import type { Opportunity, Professor } from "@/lib/data";
import { AdminHeader, listValue, readAdminJson, slug, type AdminSection } from "./admin-chrome";
import AdminExports from "./admin-exports";
import AdminOpportunities from "./admin-opportunities";
import AdminOverview from "./admin-overview";
import AdminUsers from "./admin-users";

type Catalog = { opportunities: Opportunity[]; professors: Professor[] };
type ProfessorDraft = Omit<Professor, "id" | "topics"> & { id: string; topics: string };

const emptyProfessor: ProfessorDraft = {
  id: "",
  name: "",
  institution: "",
  country: "",
  topics: "",
  paper: "",
  url: "",
  source: "curated",
  accepting: "Unknown",
};

const siteRoutes = [
  { path: "/", name: "Landing page", access: "Public" },
  { path: "/opportunities", name: "Live opportunities board", access: "Public / Students" },
  { path: "/opportunities/[id]", name: "Opportunity details", access: "Public / Students" },
  { path: "/privacy", name: "Privacy policy", access: "Public" },
  { path: "/terms", name: "Terms of service", access: "Public" },
  { path: "/sign-in", name: "Student / Admin slider login", access: "Public" },
  { path: "/sign-up", name: "Student registration only", access: "Public (Students)" },
  { path: "/dashboard", name: "Student overview", access: "Students" },
  { path: "/profile", name: "Academic profile & CV", access: "Students" },
  { path: "/professors", name: "Scholars discovery", access: "Students" },
  { path: "/outreach", name: "Outreach mail studio", access: "Students" },
  { path: "/applications", name: "Application Kanban tracker", access: "Students" },
  { path: "/settings", name: "Gmail, consent & account", access: "Students" },
  { path: "/admin", name: "Admin overview & stats", access: "Administrators" },
  { path: "/admin/users", name: "User management & deletion", access: "Administrators" },
  { path: "/admin/cvs", name: "Student CVs & profiles", access: "Administrators" },
  { path: "/admin/opportunities", name: "Opportunities manager", access: "Administrators" },
  { path: "/admin/professors", name: "Curated researchers", access: "Administrators" },
  { path: "/admin/website", name: "Routes & catalog status", access: "Administrators" },
  { path: "/admin/exports", name: "CSV / JSON data exports", access: "Administrators" },
  { path: "/api/admin", name: "Admin users & stats API", access: "Administrators" },
  { path: "/api/admin/cvs", name: "Admin CV metadata API", access: "Administrators" },
  { path: "/api/admin/cvs/[userId]/file", name: "Admin CV preview/download API", access: "Administrators" },
  { path: "/api/admin/catalog", name: "Catalog CRUD API", access: "Administrators" },
  { path: "/api/admin/export", name: "CSV / JSON export API", access: "Administrators" },
];

export default function AdminPanel({
  currentUserId,
  section = "overview",
  initialUserId = "",
}: {
  currentUserId: string;
  section?: AdminSection;
  initialUserId?: string;
}) {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [stats, setStats] = useState<AdminPlatformStats | null>(null);
  const [catalog, setCatalog] = useState<Catalog>({ opportunities: [], professors: [] });
  const [professorDraft, setProfessorDraft] = useState<ProfessorDraft>(emptyProfessor);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [userResponse, catalogResponse] = await Promise.all([
        fetch("/api/admin", { cache: "no-store" }),
        fetch("/api/admin/catalog", { cache: "no-store" }),
      ]);
      const [userData, catalogData] = await Promise.all([readAdminJson(userResponse), readAdminJson(catalogResponse)]);
      setUsers(userData.users || []);
      setStats(userData.stats || null);
      setCatalog({
        opportunities: catalogData.opportunities || [],
        professors: catalogData.professors || [],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the admin workspace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  async function saveCatalog(next: Catalog): Promise<boolean> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(
        await fetch("/api/admin/catalog", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        }),
      );
      setCatalog(next);
      setMessage("Catalog saved and published to the platform.");
      window.dispatchEvent(new Event("scholarmatch-catalog-updated"));
      await load();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the catalog.");
    } finally {
      setBusy(false);
    }
    return false;
  }

  async function submitProfessor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = professorDraft.id.trim() || slug(professorDraft.name);
    if (!id) {
      setError("Add a name to create a researcher ID.");
      return;
    }
    const item: Professor = {
      ...professorDraft,
      id,
      topics: listValue(professorDraft.topics),
    };
    const exists = catalog.professors.some((entry) => entry.id === id && entry.id !== editingId);
    if (exists) {
      setError("That researcher ID is already in use.");
      return;
    }
    const next: Catalog = {
      ...catalog,
      professors: editingId
        ? catalog.professors.map((entry) => (entry.id === editingId ? item : entry))
        : [item, ...catalog.professors],
    };
    if (await saveCatalog(next)) {
      setProfessorDraft(emptyProfessor);
      setEditingId("");
    }
  }

  return (
    <div className="admin-page">
      <AdminHeader
        section={section}
        onRefresh={() => void load()}
        loading={loading}
        busy={busy}
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />

      {loading && !stats && section === "overview" ? (
        <div className="admin-loading">
          <LoaderCircle className="spin" size={24} /> Loading administrator workspace…
        </div>
      ) : loading ? (
        <div className="admin-loading">
          <LoaderCircle className="spin" size={24} /> Loading administrator workspace…
        </div>
      ) : (
        <>
          {section === "overview" && stats && <AdminOverview users={users} stats={stats} />}

          {section === "users" && (
            <AdminUsers
              currentUserId={currentUserId}
              initialUserId={initialUserId}
              users={users}
              setUsers={setUsers}
              onReloadStats={load}
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              setMessage={setMessage}
            />
          )}

          {section === "opportunities" && (
            <AdminOpportunities
              opportunities={catalog.opportunities}
              onSave={(opportunities) => saveCatalog({ ...catalog, opportunities })}
              onReload={load}
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              setMessage={setMessage}
            />
          )}

          {section === "exports" && (
            <AdminExports
              userCount={users.length}
              stats={stats}
              opportunitiesCount={catalog.opportunities.length}
              professorsCount={catalog.professors.length}
            />
          )}

          {section === "website" && (
            <section className="admin-section">
              <div className="admin-overview-grid" style={{ marginBottom: 17 }}>
                <section className="panel admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2>Shared content modules</h2>
                      <p>Manage live opportunities and curated researchers shown across ScholarMatch.</p>
                    </div>
                    <Globe size={18} />
                  </div>
                  <div className="admin-catalog-count">
                    <span>Opportunities catalog</span>
                    <strong>{catalog.opportunities.length}</strong>
                  </div>
                  <div className="admin-catalog-count">
                    <span>Curated researchers</span>
                    <strong>{catalog.professors.length}</strong>
                  </div>
                  <div className="admin-form-actions" style={{ marginTop: 14 }}>
                    <Link className="btn btn-primary btn-small" href="/admin/opportunities">
                      <BriefcaseBusiness size={14} /> Manage opportunities <ChevronRight size={14} />
                    </Link>
                    <Link className="btn btn-light btn-small" href="/admin/professors">
                      <GraduationCap size={14} /> Manage professors <ChevronRight size={14} />
                    </Link>
                  </div>
                </section>
                <section className="panel admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2>Access policy</h2>
                      <p>Current authentication boundaries enforced server-side.</p>
                    </div>
                  </div>
                  <div className="admin-catalog-count"><span>Login screen</span><strong>Student / Admin slider</strong></div>
                  <div className="admin-catalog-count"><span>Admin self-registration</span><strong>Disabled</strong></div>
                  <div className="admin-catalog-count"><span>Admin OAuth bypass</span><strong>Blocked</strong></div>
                </section>
              </div>

              <section className="panel admin-panel admin-route-panel">
                <div className="admin-panel-head">
                  <div>
                    <h2>Website routes &amp; APIs</h2>
                    <p>Application routes and their server-enforced access boundaries.</p>
                  </div>
                  <Globe size={19} />
                </div>
                <div className="admin-routes-grid">
                  {siteRoutes.map((route) => (
                    <article className="admin-route-item" key={route.path}>
                      <strong>{route.name}</strong>
                      <code>{route.path}</code>
                      <span>{route.access}</span>
                    </article>
                  ))}
                </div>
              </section>
            </section>
          )}

          {section === "professors" && (
            <section className="admin-section">
              <div className="admin-catalog-layout">
                <div className="panel admin-panel admin-catalog-list">
                  <div className="admin-panel-head">
                    <div>
                      <h2>Curated researchers ({catalog.professors.length})</h2>
                      <p>Maintain the shared researcher profiles shown across ScholarMatch.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => {
                        setProfessorDraft(emptyProfessor);
                        setEditingId("");
                        setError("");
                      }}
                    >
                      <Plus size={15} /> Add
                    </button>
                  </div>
                  {catalog.professors.length === 0 ? (
                    <p className="admin-empty">No curated researchers yet.</p>
                  ) : (
                    catalog.professors.map((item) => (
                      <article className="admin-catalog-item" key={item.id}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{item.name}</strong>
                          <small>{item.institution} · {item.country}</small>
                          <span>{item.topics.join(", ")}</span>
                        </div>
                        <div className="admin-catalog-actions">
                          <button
                            type="button"
                            className="btn btn-light btn-small"
                            onClick={() => {
                              setProfessorDraft({ ...item, topics: item.topics.join(", ") });
                              setEditingId(item.id);
                              setError("");
                              setMessage("");
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-icon-danger"
                            aria-label={`Delete ${item.name}`}
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm(`Remove "${item.name}" from the shared researcher examples?`)) {
                                void saveCatalog({
                                  ...catalog,
                                  professors: catalog.professors.filter((entry) => entry.id !== item.id),
                                });
                              }
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>

                <form className="panel admin-panel admin-editor-form admin-sticky-form" onSubmit={submitProfessor}>
                  <div className="admin-panel-head">
                    <div>
                      <h2>{editingId ? "Edit researcher" : "Add researcher"}</h2>
                      <p>Do not imply availability unless it is verified.</p>
                    </div>
                  </div>
                  <label className="field">
                    <span>Name</span>
                    <input
                      className="form-control"
                      required
                      value={professorDraft.name}
                      onChange={(event) => setProfessorDraft({ ...professorDraft, name: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Institution</span>
                    <input
                      className="form-control"
                      required
                      value={professorDraft.institution}
                      onChange={(event) => setProfessorDraft({ ...professorDraft, institution: event.target.value })}
                    />
                  </label>
                  <div className="form-grid">
                    <label className="field">
                      <span>Country</span>
                      <input
                        className="form-control"
                        required
                        value={professorDraft.country}
                        onChange={(event) => setProfessorDraft({ ...professorDraft, country: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>Source URL</span>
                      <input
                        className="form-control"
                        type="url"
                        value={professorDraft.url}
                        onChange={(event) => setProfessorDraft({ ...professorDraft, url: event.target.value })}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span>Research topics (comma separated)</span>
                    <input
                      className="form-control"
                      value={professorDraft.topics}
                      onChange={(event) => setProfessorDraft({ ...professorDraft, topics: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Representative research</span>
                    <textarea
                      className="form-control"
                      rows={3}
                      required
                      value={professorDraft.paper}
                      onChange={(event) => setProfessorDraft({ ...professorDraft, paper: event.target.value })}
                    />
                  </label>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      {busy ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />} Save researcher
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        className="btn btn-light"
                        onClick={() => {
                          setProfessorDraft(emptyProfessor);
                          setEditingId("");
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
