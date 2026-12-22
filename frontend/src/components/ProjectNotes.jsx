import { useState } from "react";
import {
  addNote,
  deleteNote,
  formatDate,
  updateNote,
} from "../services/projects.js";
import "../styles/ProjectForm.css";
import "../styles/ProjectNotes.css";

const MAX = 5000;

function NoteForm({ note, onSave, onCancel }) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (!content.trim()) {
      setError("Write something in the note.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave({ title, content });
    } catch (err) {
      setError(Object.values(err.fields ?? {})[0] ?? err.message);
      setBusy(false); // the text stays, so nothing is lost
    }
  }

  return (
    <form className="note-form" onSubmit={handleSubmit} noValidate>
      <label className="prj-field">
        <span>Title (optional)</span>
        <input
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="prj-field">
        <span>Note</span>
        <textarea
          rows={6}
          value={content}
          maxLength={MAX}
          onChange={(e) => setContent(e.target.value)}
        />
      </label>
      <p className="muted">
        {content.length} / {MAX}
      </p>
      {error && (
        <p className="prj-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="prj-form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save note"}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function ProjectNotes({ projectId, notes, onChange }) {
  const [editing, setEditing] = useState(null); // null, "new" or a note id
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const finish = () => {
    setEditing(null);
    onChange();
  };

  async function handleDelete(noteId) {
    setBusy(true);
    setError("");
    try {
      await deleteNote(projectId, noteId);
      setConfirming(null);
      onChange();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <>
      {editing === null && (
        <div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing("new")}
          >
            New note
          </button>
        </div>
      )}
      {editing === "new" && (
        <NoteForm
          onSave={async (note) => {
            await addNote(projectId, note);
            finish();
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      {notes.length === 0 && editing !== "new" && (
        <p className="muted">No notes yet.</p>
      )}
      {error && (
        <p className="prj-form-error" role="alert">
          {error}
        </p>
      )}

      <ul className="note-list">
        {notes.map((n) => (
          <li key={n.id}>
            {editing === n.id ? (
              <NoteForm
                note={n}
                onSave={async (note) => {
                  await updateNote(projectId, n.id, note);
                  finish();
                }}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <article>
                <h2>{n.title || "Untitled note"}</h2>
                <p className="muted">
                  {formatDate(n.createdAt)}
                  {n.updatedAt > n.createdAt &&
                    ` · Edited ${formatDate(n.updatedAt)}`}
                </p>
                <p className="prj-text">{n.content}</p>
                {editing === null && (
                  <div className="note-actions">
                    {confirming === n.id ? (
                      <>
                        <span>Delete this note?</span>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy}
                          onClick={() => handleDelete(n.id)}
                        >
                          Yes, delete
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setConfirming(null)}
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setEditing(n.id)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setConfirming(n.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
