import { useState } from "react";
import { Link } from "react-router-dom";
import AddItemsDialog from "./AddItemsDialog.jsx";
import { useSaved } from "../hooks/useSaved.js";
import { removeItem } from "../services/projects.js";
import "../styles/ProjectItems.css";

export default function ProjectItems({ projectId, type, items, onChange }) {
  const { isSaved, status } = useSaved();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState([]); // for Compare
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");

  const ids = items.map((i) => i.id);
  const pair = picked.filter((id) => ids.includes(id));

  const hrefFor = (id) =>
    type === "ligand" ? `/ligands?q=${id}` : `/proteins?id=${id}`;

  const togglePick = (id) =>
    setPicked(pair.includes(id) ? pair.filter((x) => x !== id) : [...pair, id]);

  async function handleRemove(id) {
    setRemoving(id);
    setError("");
    try {
      await removeItem(projectId, type, id);
      onChange();
    } catch (err) {
      setError(err.message);
    }
    setRemoving("");
  }

  return (
    <>
      <div className="items-bar">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAdding(true)}
        >
          Add existing {type}
        </button>
        {pair.length === 2 && (
          <Link
            className="btn btn-outline"
            to={`/compare?type=${type}&a=${pair[0]}&b=${pair[1]}`}
          >
            Compare selected
          </Link>
        )}
      </div>

      {items.length === 0 && (
        <p className="muted">No {type}s in this project yet.</p>
      )}
      {items.length > 1 && <p className="muted">Tick two to compare them.</p>}
      {error && (
        <p className="items-error" role="alert">
          {error}
        </p>
      )}

      <ul className="items-list">
        {items.map((item) => (
          <li key={item.id}>
            {items.length > 1 && (
              <input
                type="checkbox"
                aria-label={`Select ${item.title || item.id} to compare`}
                checked={pair.includes(item.id)}
                disabled={pair.length === 2 && !pair.includes(item.id)}
                onChange={() => togglePick(item.id)}
              />
            )}
            <Link to={hrefFor(item.id)} className="items-body">
              <strong>{item.title || item.id}</strong>
              <small>
                {[
                  item.subtitle,
                  type === "ligand" ? `CID ${item.id}` : item.id,
                  status === "ready" &&
                    !isSaved(type, item.id) &&
                    "Not in Saved",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </Link>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${item.title || item.id} from project`}
              disabled={removing === item.id}
              onClick={() => handleRemove(item.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      {adding && (
        <AddItemsDialog
          projectId={projectId}
          type={type}
          attached={ids}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            onChange();
          }}
        />
      )}
    </>
  );
}
