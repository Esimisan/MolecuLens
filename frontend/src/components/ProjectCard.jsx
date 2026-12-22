import { Link } from "react-router-dom";
import { formatDate } from "../services/projects.js";
import "../styles/ProjectCard.css";

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function ProjectCard({ project }) {
  return (
    <Link to={`/projects/${project.id}`} className="glass-card prj-card">
      <h2>{project.name}</h2>
      {project.description && <p>{project.description}</p>}
      <span>
        {count(project.proteinCount, "protein")} ·{" "}
        {count(project.ligandCount, "ligand")}
      </span>
      <span>Updated {formatDate(project.updatedAt)}</span>
    </Link>
  );
}
