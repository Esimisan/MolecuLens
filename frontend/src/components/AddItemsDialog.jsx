import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSaved } from "../hooks/useSaved.js";
import { addItems } from "../services/projects.js";
import "../styles/AddItemsDialog.css";

export default function AddItemsDialog({
  projectId,
  type,
  attached,
  onAdded,
  onClose,
}) {
  const { items, status } = useSaved();
  const [chosen, setChosen] = useState([]);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const saved = items[type];
  const needle = filter.trim().toLowerCase();
  const shown = saved.filter((i) =>
    `${i.title} ${i.id}`.toLowerCase().includes(needle),
  );

  const toggle = (id) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  async function handleAdd() {
    setBusy(true);
    setError("");
    try {
      await addItems(
        projectId,
        chosen.map((id) => ({ type, id })),
      );
      onAdded();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="add-dialog"
      aria-labelledby="add-title"
      // Only react if the dialog really is closed (e.g. Escape was pressed)
      onClose={() => !ref.current?.open && onClose()}
    >
      <h2 id="add-title">Add {type}s</h2>

      {status === "loading" && (
        <p className="muted">Loading your saved items…</p>
      )}
      {status === "error" && (
        <p className="add-error">
          Couldn’t load your saved items. Reload the page.
        </p>
      )}
      {status === "ready" && saved.length === 0 && (
        <p>
          You haven’t saved any {type}s yet.{" "}
          <Link to={`/${type}s`}>Find one and save it</Link>.
        </p>
      )}

      {saved.length > 0 && (
        <>
          <input
            type="search"
            className="add-filter"
            placeholder="Filter by name or ID"
            aria-label="Filter saved items"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <ul className="add-list">
            {shown.map((item) => {
              const done = attached.includes(item.id);
              const checked = done || chosen.includes(item.id);
              return (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={done || (!checked && chosen.length >= 50)}
                      onChange={() => toggle(item.id)}
                    />
                    <span>
                      <strong>{item.title || item.id}</strong>
                      <small>
                        {[item.subtitle, item.id, done && "Already added"]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {error && (
        <p className="add-error" role="alert">
          {error}
        </p>
      )}

      <div className="add-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !chosen.length}
          onClick={handleAdd}
        >
          {busy ? "Adding…" : `Add ${chosen.length || ""}`}
        </button>
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
