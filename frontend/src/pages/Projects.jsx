import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import ProjectCard from "../components/ProjectCard.jsx";
import ProjectForm from "../components/ProjectForm.jsx";
import { Loading, ErrorMessage } from "../components/StatusViews.jsx";
import { createProject, listProjects } from "../services/projects.js";
import "../styles/Projects.css";

export default function Projects() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "archived" ? "archived" : "active";
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: "", projects: [], error: null });

  // We're loading whenever the stored result is for a different request.
  const key = `${view}:${attempt}`;
  const loading = result.key !== key;

  useEffect(() => {
    const controller = new AbortController();
    const done = (projects, error) => {
      if (!controller.signal.aborted) setResult({ key, projects, error });
    };
    listProjects(view, controller.signal)
      .then((projects) => done(projects, null))
      .catch((error) => done([], error));
    return () => controller.abort();
  }, [view, key]);

  async function handleCreate(values) {
    const project = await createProject(values);
    navigate(`/projects/${project.id}`);
  }

  return (
    <div className="page">
      <header className="prj-head">
        <div>
          <p className="eyebrow">06 / Workspace</p>
          <h1>Research Workspace</h1>
        </div>
        {!creating && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreating(true)}
          >
            New project
          </button>
        )}
      </header>

      {creating && (
        <ProjectForm
          submitLabel="Create project"
          onSubmit={handleCreate}
          onCancel={() => setCreating(false)}
        />
      )}

      <div className="prj-tabs">
        {["active", "archived"].map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            className={view === v ? "btn btn-primary" : "btn btn-outline"}
            onClick={() => setParams(v === "active" ? {} : { view: v })}
          >
            {v === "active" ? "Active" : "Archived"}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading label="Loading projects…" />
      ) : result.error ? (
        <ErrorMessage
          message={result.error.message}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : result.projects.length === 0 ? (
        <div className="glass-card">
          <p>
            {view === "archived"
              ? "No archived projects."
              : "Projects organise your proteins, ligands and research notes around one question. Create your first one."}
          </p>
        </div>
      ) : (
        <div className="prj-grid">
          {result.projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
