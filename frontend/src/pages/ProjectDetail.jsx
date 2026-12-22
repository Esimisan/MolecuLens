import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ProjectForm from "../components/ProjectForm.jsx";
import { Loading, ErrorMessage } from "../components/StatusViews.jsx";
import { formatDate, getProject, updateProject } from "../services/projects.js";
import ProjectItems from "../components/ProjectItems.jsx";
import "../styles/ProjectDetail.css";
import ProjectNotes from "../components/ProjectNotes.jsx";

const TABS = ["overview", "proteins", "ligands", "notes"];

export default function ProjectDetail() {
  const { id } = useParams();
  return <ProjectView key={id} id={id} />; // fresh state for each project
}

function ProjectView({ id }) {
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "overview";
  const [state, setState] = useState({ data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getProject(id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ data: null, error });
      });
    return () => controller.abort();
  }, [id, attempt]);

  async function save(changes) {
    const project = await updateProject(id, changes);
    setState((s) => ({ ...s, data: { ...s.data, project } }));
    setEditing(false);
  }

  async function toggleArchive(status) {
    setBusy(true);
    setActionError("");
    try {
      await save({ status: status === "active" ? "archived" : "active" });
    } catch (err) {
      setActionError(err.message);
    }
    setBusy(false);
  }

  if (state.error) {
    return (
      <div className="page">
        {state.error.status === 404 ? (
          <div className="glass-card">
            <h1>Project not found</h1>
            <p>
              <Link to="/projects">Back to projects</Link>
            </p>
          </div>
        ) : (
          <ErrorMessage
            message={state.error.message}
            onRetry={() => {
              setState({ data: null, error: null });
              setAttempt((n) => n + 1);
            }}
          />
        )}
      </div>
    );
  }
  if (!state.data) {
    return (
      <div className="page">
        <Loading label="Loading project…" />
      </div>
    );
  }

  const { project, items, notes } = state.data;
  const counts = {
    proteins: items.filter((i) => i.type === "protein").length,
    ligands: items.filter((i) => i.type === "ligand").length,
    notes: notes.length,
  };

  return (
    <div className="page">
      <Link to="/projects" className="prj-back">
        ← All projects
      </Link>

      <header className="prj-detail-head">
        <p className="eyebrow">
          Project · {project.status === "active" ? "Active" : "Archived"}
        </p>
        <h1>{project.name}</h1>
        {!editing && (
          <div className="prj-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy}
              onClick={() => toggleArchive(project.status)}
            >
              {project.status === "active" ? "Archive" : "Restore"}
            </button>
          </div>
        )}
        {actionError && (
          <p className="prj-action-error" role="alert">
            {actionError}
          </p>
        )}
      </header>

      {editing && (
        <ProjectForm
          initial={project}
          submitLabel="Save changes"
          onSubmit={save}
          onCancel={() => setEditing(false)}
        />
      )}

      <nav className="prj-detail-tabs" aria-label="Project sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            className={tab === t ? "btn btn-primary" : "btn btn-outline"}
            onClick={() =>
              setParams(t === "overview" ? {} : { tab: t }, { replace: true })
            }
          >
            {t[0].toUpperCase() + t.slice(1)}
            {t in counts ? ` (${counts[t]})` : ""}
          </button>
        ))}
      </nav>

      <section className="glass-card prj-panel">
        {tab === "overview" ? (
          <>
            <p className="eyebrow">Description</p>
            <p className="prj-text">
              {project.description || "No description yet."}
            </p>
            <p className="eyebrow">Objective</p>
            <p className="prj-text">
              {project.objective || "No objective yet."}
            </p>
            <p className="muted">
              Created {formatDate(project.createdAt)} · Updated{" "}
              {formatDate(project.updatedAt)}
            </p>
          </>
        ) : tab === "notes" ? (
          <ProjectNotes
            projectId={id}
            notes={notes}
            onChange={() => setAttempt((n) => n + 1)}
          />
        ) : (
          <ProjectItems
            key={tab}
            projectId={id}
            type={tab === "proteins" ? "protein" : "ligand"}
            items={items.filter((i) => `${i.type}s` === tab)}
            onChange={() => setAttempt((n) => n + 1)}
          />
        )}
      </section>
    </div>
  );
}
