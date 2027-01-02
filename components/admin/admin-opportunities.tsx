"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, ExternalLink, LoaderCircle, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import type { Opportunity } from "@/lib/data";
import SelectField from "../select-field";
import { listValue, readAdminJson, slug } from "./admin-chrome";

type OpportunityDraft = {
  id: string;
  title: string;
  organization: string;
  department: string;
  country: string;
  city: string;
  type: string;
  opportunityKind: string;
  area: string;
  researchFields: string;
  euFundingProgramme: string;
  fundingAmount: string;
  gpaMin: number | null;
  ieltsMin: number | null;
  skills: string;
  funded: boolean;
  description: string;
  url: string;
  deadline: string;
  source: "euraxess" | "curated" | "sample";
};

const emptyOpportunity: OpportunityDraft = {
  id: "",
  title: "",
  organization: "",
  department: "",
  country: "",
  city: "",
  type: "PhD",
  opportunityKind: "Scholarship",
  area: "",
  researchFields: "",
  euFundingProgramme: "",
  fundingAmount: "",
  gpaMin: null,
  ieltsMin: null,
  skills: "",
  funded: true,
  description: "",
  url: "",
  deadline: "",
  source: "curated",
};

const typeOptions = [
  { value: "PhD", label: "PhD" },
  { value: "Master's", label: "Master's" },
  { value: "Postdoc", label: "Postdoc" },
  { value: "Fellowship", label: "Fellowship" },
  { value: "Research Assistant", label: "Research Assistant" },
  { value: "Scholarship", label: "Scholarship" },
];

const sourceFilterOptions = [
  { value: "all", label: "All sources" },
  { value: "curated", label: "Admin curated" },
  { value: "euraxess", label: "EURAXESS live" },
];

const fundedFilterOptions = [
  { value: "all", label: "All funding" },
  { value: "funded", label: "Funded only" },
  { value: "unfunded", label: "Unfunded / unspecified" },
];

export default function AdminOpportunities({
  opportunities,
  onSave,
  onReload,
  busy,
  setBusy,
  setError,
  setMessage,
}: {
  opportunities: Opportunity[];
  onSave: (next: Opportunity[]) => Promise<boolean>;
  onReload: () => Promise<void>;
  busy: boolean;
  setBusy: (value: boolean) => void;
  setError: (value: string) => void;
  setMessage: (value: string) => void;
}) {
  const [draft, setDraft] = useState<OpportunityDraft>(emptyOpportunity);
  const [editingId, setEditingId] = useState("");
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [fundedFilter, setFundedFilter] = useState("all");
  const [syncing, setSyncing] = useState(false);

  const fundedCount = opportunities.filter((o) => o.funded).length;
  const euraxessCount = opportunities.filter((o) => o.source === "euraxess").length;
  const curatedCount = opportunities.length - euraxessCount;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return opportunities.filter((item) => {
      if (sourceFilter === "euraxess" && item.source !== "euraxess") return false;
      if (sourceFilter === "curated" && item.source === "euraxess") return false;
      if (fundedFilter === "funded" && !item.funded) return false;
      if (fundedFilter === "unfunded" && item.funded) return false;
      if (!term) return true;
      return `${item.title} ${item.organization} ${item.country} ${item.type} ${item.area} ${item.skills.join(" ")}`
        .toLowerCase()
        .includes(term);
    });
  }, [opportunities, query, sourceFilter, fundedFilter]);

  function startEdit(item: Opportunity) {
    setDraft({
      id: item.id,
      title: item.title,
      organization: item.organization,
      department: item.department || "",
      country: item.country,
      city: item.city || "",
      type: item.type,
      opportunityKind: item.opportunityKind || "",
      area: item.area,
      researchFields: (item.researchFields || []).join(", "),
      euFundingProgramme: item.euFundingProgramme || "",
      fundingAmount: item.fundingAmount || "",
      gpaMin: item.gpaMin,
      ieltsMin: item.ieltsMin,
      skills: item.skills.join(", "),
      funded: item.funded,
      description: item.description,
      url: item.url || "",
      deadline: item.deadline || "",
      source: item.source || "curated",
    });
    setEditingId(item.id);
    setError("");
    setMessage("");
  }

  function resetForm() {
    setDraft(emptyOpportunity);
    setEditingId("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = (draft.id.trim() || slug(draft.title)).slice(0, 120);
    if (!id) {
      setError("Add a title to generate an opportunity ID.");
      return;
    }
    const cleanUrl = draft.url.trim();
    if (cleanUrl) {
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          throw new Error("URL must start with https:// or http://");
        }
      } catch {
        setError("Enter a valid official URL starting with https:// or http://");
        return;
      }
    }
    const exists = opportunities.some((entry) => entry.id === id && entry.id !== editingId);
    if (exists) {
      setError("That opportunity ID is already in use. Adjust the title.");
      return;
    }
    const existing = editingId ? opportunities.find((entry) => entry.id === editingId) : undefined;
    const parsedFields = listValue(draft.researchFields);
    const item: Opportunity = {
      ...(existing || {}),
      id,
      title: draft.title.trim(),
      organization: draft.organization.trim(),
      ...(draft.department.trim() ? { department: draft.department.trim() } : { department: undefined }),
      country: draft.country.trim(),
      ...(draft.city.trim() ? { city: draft.city.trim() } : { city: undefined }),
      type: draft.type.trim() || "PhD",
      ...(draft.opportunityKind.trim() ? { opportunityKind: draft.opportunityKind.trim() } : { opportunityKind: undefined }),
      area: draft.area.trim(),
      ...(parsedFields.length ? { researchFields: parsedFields } : {}),
      ...(draft.euFundingProgramme.trim() ? { euFundingProgramme: draft.euFundingProgramme.trim() } : { euFundingProgramme: undefined }),
      fundingAmount: draft.fundingAmount.trim() || null,
      gpaMin: draft.gpaMin,
      ieltsMin: draft.ieltsMin,
      skills: listValue(draft.skills),
      funded: draft.funded,
      description: draft.description.trim(),
      url: cleanUrl || undefined,
      deadline: draft.deadline.trim() || null,
      source: editingId ? draft.source : "curated",
    };
    const next = editingId
      ? opportunities.map((entry) => (entry.id === editingId ? item : entry))
      : [item, ...opportunities];
    if (await onSave(next)) {
      resetForm();
    }
  }

  async function remove(item: Opportunity) {
    if (!window.confirm(`Remove "${item.title}" from the platform opportunities catalog?`)) return;
    const ok = await onSave(opportunities.filter((entry) => entry.id !== item.id));
    if (ok && editingId === item.id) resetForm();
  }

  async function syncEuraxess() {
    setSyncing(true);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await readAdminJson(await fetch("/api/opportunities/discover?sync=1"));
      await onReload();
      setMessage("Synced latest live opportunities from EURAXESS (admin-curated entries kept).");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sync EURAXESS listings.");
    } finally {
      setSyncing(false);
      setBusy(false);
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-mini-stats">
        <div className="admin-mini-stat"><strong>{opportunities.length}</strong><span>Total opportunities</span></div>
        <div className="admin-mini-stat is-green"><strong>{fundedCount}</strong><span>Funded</span></div>
        <div className="admin-mini-stat is-blue"><strong>{euraxessCount}</strong><span>EURAXESS live</span></div>
        <div className="admin-mini-stat"><strong>{curatedCount}</strong><span>Admin curated</span></div>
      </div>

      <div className="admin-catalog-layout">
        <div className="panel admin-panel admin-catalog-list">
          <div className="admin-panel-head">
            <div>
              <h2>Opportunities catalog ({filtered.length})</h2>
              <p>Published immediately to the public board and student workspace.</p>
            </div>
            <div className="admin-catalog-actions">
              <button type="button" className="btn btn-light btn-small" disabled={busy || syncing} onClick={() => void syncEuraxess()}>
                <RefreshCw size={14} className={syncing ? "spin" : undefined} /> Sync EURAXESS
              </button>
              <button type="button" className="btn btn-primary btn-small" onClick={resetForm}>
                <Plus size={14} /> Add new
              </button>
            </div>
          </div>

          <div className="admin-inline-filters">
            <label className="admin-search" style={{ margin: 0, flex: 1, minWidth: 180 }}>
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, org, country, skills"
              />
            </label>
            <SelectField size="small" value={sourceFilter} options={sourceFilterOptions} onChange={setSourceFilter} ariaLabel="Filter by source" />
            <SelectField size="small" value={fundedFilter} options={fundedFilterOptions} onChange={setFundedFilter} ariaLabel="Filter by funding" />
          </div>

          {filtered.length === 0 ? (
            <p className="admin-empty">
              {opportunities.length ? "No opportunities match your filters." : "No opportunities in the catalog yet. Add one using the form or sync EURAXESS."}
            </p>
          ) : (
            filtered.map((item) => (
              <article className={`admin-catalog-item ${editingId === item.id ? "is-editing" : ""}`} key={item.id}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{item.title}</strong>
                  <small>{item.organization} · {item.country}{item.deadline ? ` · Deadline: ${item.deadline}` : ""}</small>
                  <div className="admin-row-badges" style={{ marginTop: 6 }}>
                    <span className="admin-mini-badge">{item.type}</span>
                    {item.funded && <span className="admin-mini-badge is-cv">Funded</span>}
                    <span className={`admin-mini-badge ${item.source === "euraxess" ? "is-profile" : ""}`}>
                      {item.source === "euraxess" ? "EURAXESS" : "Curated"}
                    </span>
                    {item.area && <span className="admin-mini-badge">{item.area}</span>}
                  </div>
                </div>
                <div className="admin-catalog-actions">
                  {item.url && (
                    <a
                      className="btn btn-light btn-small"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open official listing"
                      aria-label={`Open ${item.title}`}
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <button type="button" className="btn btn-light btn-small" onClick={() => startEdit(item)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="admin-icon-danger"
                    aria-label={`Remove ${item.title}`}
                    title="Remove opportunity"
                    disabled={busy}
                    onClick={() => void remove(item)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        <form className="panel admin-panel admin-editor-form admin-sticky-form" onSubmit={submit}>
          <div className="admin-panel-head">
            <div>
              <h2>{editingId ? "Edit opportunity" : "Add opportunity"}</h2>
              <p>Changes go live immediately across public and student pages.</p>
            </div>
          </div>
          <label className="field">
            <span>Title</span>
            <input
              className="form-control"
              required
              maxLength={200}
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Organization</span>
              <input
                className="form-control"
                required
                maxLength={200}
                value={draft.organization}
                onChange={(event) => setDraft({ ...draft, organization: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Country</span>
              <input
                className="form-control"
                required
                maxLength={100}
                value={draft.country}
                onChange={(event) => setDraft({ ...draft, country: event.target.value })}
              />
            </label>
            <SelectField
              label="Type"
              value={draft.type}
              options={typeOptions}
              onChange={(type) => setDraft({ ...draft, type })}
            />
            <label className="field">
              <span>Area / Main Field</span>
              <input
                className="form-control"
                required
                maxLength={200}
                value={draft.area}
                onChange={(event) => setDraft({ ...draft, area: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Opportunity Kind</span>
              <input
                className="form-control"
                maxLength={100}
                placeholder="Scholarship, Fellowship, Studentship..."
                value={draft.opportunityKind}
                onChange={(event) => setDraft({ ...draft, opportunityKind: event.target.value })}
              />
            </label>
            <label className="field">
              <span>EU / Funding Programme</span>
              <input
                className="form-control"
                maxLength={200}
                placeholder="Horizon Europe - MSCA, Erasmus+..."
                value={draft.euFundingProgramme}
                onChange={(event) => setDraft({ ...draft, euFundingProgramme: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Funding Amount</span>
              <input
                className="form-control"
                maxLength={120}
                placeholder="Optional (e.g. €1,800/month)"
                value={draft.fundingAmount}
                onChange={(event) => setDraft({ ...draft, fundingAmount: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Department</span>
              <input
                className="form-control"
                maxLength={300}
                placeholder="Optional department or faculty"
                value={draft.department}
                onChange={(event) => setDraft({ ...draft, department: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Minimum GPA</span>
              <input
                className="form-control"
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="Optional"
                value={draft.gpaMin ?? ""}
                onChange={(event) => setDraft({ ...draft, gpaMin: event.target.value ? Number(event.target.value) : null })}
              />
            </label>
            <label className="field">
              <span>Minimum IELTS</span>
              <input
                className="form-control"
                type="number"
                min="0"
                max="9"
                step="0.5"
                placeholder="Optional"
                value={draft.ieltsMin ?? ""}
                onChange={(event) => setDraft({ ...draft, ieltsMin: event.target.value ? Number(event.target.value) : null })}
              />
            </label>
            <label className="field">
              <span>Deadline</span>
              <input
                className="form-control"
                maxLength={100}
                placeholder="e.g. 2027-06-30"
                value={draft.deadline}
                onChange={(event) => setDraft({ ...draft, deadline: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Official URL</span>
              <input
                className="form-control"
                type="url"
                maxLength={1000}
                placeholder="https://..."
                value={draft.url}
                onChange={(event) => setDraft({ ...draft, url: event.target.value })}
              />
            </label>
          </div>
          <label className="field">
            <span>Required skills (comma separated)</span>
            <input
              className="form-control"
              placeholder="Python, Machine Learning, NLP"
              value={draft.skills}
              onChange={(event) => setDraft({ ...draft, skills: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              className="form-control"
              rows={4}
              required
              maxLength={5000}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </label>
          <label className="toggle-row" style={{ marginTop: 2 }}>
            <input
              type="checkbox"
              checked={draft.funded}
              onChange={(event) => setDraft({ ...draft, funded: event.target.checked })}
            />
            Funding included (stipend / scholarship / salary)
          </label>
          <div className="admin-form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}
              {editingId ? "Update opportunity" : "Publish opportunity"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-light" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
