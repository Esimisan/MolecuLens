import { Router } from "express";
import { get, all, run } from "../db.js";
import { requireAuth } from "../auth.js";
import { normalise } from "./saved.js";

const router = Router();
router.use(requireAuth); // every route in this file needs a logged-in user

const MAX_PROJECTS = 50;
const STATUSES = new Set(["active", "archived"]);
const LIMITS = { name: 120, description: 1000, objective: 1000 };

const toProject = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  objective: r.objective,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// Checks the text fields that were sent. Returns { values, fields (errors) }.
function readFields(body, { requireName }) {
  const values = {};
  const fields = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "string") {
      fields[key] = "Enter text.";
      continue;
    }
    const value = body[key].trim();
    if (value.length > max) fields[key] = `Use ${max} characters or fewer.`;
    else values[key] = value;
  }
  const nameMissing =
    values.name === "" || (requireName && !("name" in values));
  if (nameMissing && !fields.name) fields.name = "Enter a project name.";
  return { values, fields };
}

const invalid = (res, fields) =>
  res.status(400).json({ error: "Check the highlighted fields.", fields });

// Runs for every route containing :id. Loads the project ONLY if this user
// owns it. Someone else's project looks exactly like a missing one (404).
router.param("id", async (req, res, next, raw) => {
  try {
    const row = /^[1-9]\d{0,9}$/.test(raw)
      ? await get("SELECT * FROM projects WHERE id = ? AND owner_id = ?", [
          Number(raw),
          req.user.id,
        ])
      : null;
    if (!row) return res.status(404).json({ error: "Project not found." });
    req.project = row;
    next();
  } catch (err) {
    next(err);
  }
});

// List: /api/projects or /api/projects?status=archived
router.get("/", async (req, res) => {
  const status = req.query.status === "archived" ? "archived" : "active";
  const rows = await all(
    `SELECT p.*,
       (SELECT COUNT(*) FROM project_items i
         WHERE i.project_id = p.id AND i.type = 'ligand') AS ligand_count,
       (SELECT COUNT(*) FROM project_items i
         WHERE i.project_id = p.id AND i.type = 'protein') AS protein_count,
       (SELECT COUNT(*) FROM project_notes n
         WHERE n.project_id = p.id) AS note_count
     FROM projects p
     WHERE p.owner_id = ? AND p.status = ?
     ORDER BY p.updated_at DESC`,
    [req.user.id, status],
  );
  res.json({
    projects: rows.map((r) => ({
      ...toProject(r),
      ligandCount: r.ligand_count,
      proteinCount: r.protein_count,
      noteCount: r.note_count,
    })),
  });
});

router.post("/", async (req, res) => {
  const { values, fields } = readFields(req.body ?? {}, { requireName: true });
  if (Object.keys(fields).length) return invalid(res, fields);

  const now = Date.now();
  // The count check is inside the INSERT, so two quick clicks can't pass the limit.
  const result = await run(
    `INSERT INTO projects
       (owner_id, name, description, objective, created_at, updated_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE (SELECT COUNT(*) FROM projects WHERE owner_id = ?) < ?`,
    [
      req.user.id,
      values.name,
      values.description ?? "",
      values.objective ?? "",
      now,
      now,
      req.user.id,
      MAX_PROJECTS,
    ],
  );
  if (!result.rowsAffected) {
    return res
      .status(400)
      .json({ error: `You can have up to ${MAX_PROJECTS} projects.` });
  }

  const row = await get("SELECT * FROM projects WHERE id = ?", [
    Number(result.lastInsertRowid),
  ]);
  res.status(201).json({ project: toProject(row) });
});

// One project with its items and notes
router.get("/:id", async (req, res) => {
  const id = req.project.id;
  const items = await all(
    "SELECT * FROM project_items WHERE project_id = ? ORDER BY added_at DESC",
    [id],
  );
  const notes = await all(
    "SELECT * FROM project_notes WHERE project_id = ? ORDER BY created_at DESC, id DESC",
    [id],
  );
  res.json({
    project: toProject(req.project),
    items: items.map((i) => ({
      type: i.type,
      id: i.item_id,
      title: i.title,
      subtitle: i.subtitle,
      addedAt: i.added_at,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    })),
  });
});

// Edit or archive: only the fields you send are changed
router.patch("/:id", async (req, res) => {
  const body = req.body ?? {};
  const { values, fields } = readFields(body, { requireName: false });
  if (body.status !== undefined) {
    if (STATUSES.has(body.status)) values.status = body.status;
    else fields.status = "Status must be active or archived.";
  }
  if (Object.keys(fields).length) return invalid(res, fields);

  // Column names come from our own whitelist above; values are parameters.
  const columns = Object.keys(values);
  if (!columns.length) {
    return res.status(400).json({ error: "Nothing to update." });
  }

  const sets = columns.map((c) => `${c} = ?`).join(", ");
  await run(
    `UPDATE projects SET ${sets}, updated_at = ? WHERE id = ? AND owner_id = ?`,
    [...Object.values(values), Date.now(), req.project.id, req.user.id],
  );
  const row = await get("SELECT * FROM projects WHERE id = ?", [
    req.project.id,
  ]);
  res.json({ project: toProject(row) });
});

const MAX_ITEMS = 100;
const MAX_PER_REQUEST = 50;

const touch = (projectId) =>
  run("UPDATE projects SET updated_at = ? WHERE id = ?", [
    Date.now(),
    projectId,
  ]);

// Attach items the user has already saved. Only type and id come from the browser.
router.post("/:id/items", async (req, res) => {
  const list = req.body?.items;
  if (!Array.isArray(list) || !list.length || list.length > MAX_PER_REQUEST) {
    return res
      .status(400)
      .json({ error: `Choose between 1 and ${MAX_PER_REQUEST} items.` });
  }

  const wanted = new Map(); // the Map also removes repeats within one request
  for (const entry of list) {
    const type = entry?.type;
    const itemId = normalise(type, entry?.id);
    if (!itemId) {
      return res
        .status(400)
        .json({ error: "One of those items is not valid." });
    }
    wanted.set(`${type}:${itemId}`, { type, itemId });
  }

  const projectId = req.project.id;
  const rows = await all(
    "SELECT type, item_id FROM project_items WHERE project_id = ?",
    [projectId],
  );
  const attached = new Set(rows.map((r) => `${r.type}:${r.item_id}`));
  const fresh = [...wanted].filter(([key]) => !attached.has(key));

  if (rows.length + fresh.length > MAX_ITEMS) {
    return res
      .status(400)
      .json({ error: `A project can hold up to ${MAX_ITEMS} items.` });
  }

  let added = 0;
  for (const [, { type, itemId }] of fresh) {
    // Copies title and subtitle from THIS user's saved row. No row, no insert.
    const result = await run(
      `INSERT INTO project_items
         (project_id, type, item_id, title, subtitle, added_at)
       SELECT ?, type, item_id, title, subtitle, ?
       FROM saved WHERE user_id = ? AND type = ? AND item_id = ?
       ON CONFLICT DO NOTHING`,
      [projectId, Date.now(), req.user.id, type, itemId],
    );
    added += result.rowsAffected;
  }
  if (added) await touch(projectId);

  res.status(added ? 201 : 200).json({
    added,
    already: wanted.size - fresh.length,
    skipped: fresh.length - added, // not in the user's Saved list
  });
});

// Detach only: the saved item itself is never touched
router.delete("/:id/items/:type/:itemId", async (req, res) => {
  const { type } = req.params;
  const itemId = normalise(type, req.params.itemId);
  if (!itemId)
    return res.status(400).json({ error: "That item is not valid." });

  const result = await run(
    "DELETE FROM project_items WHERE project_id = ? AND type = ? AND item_id = ?",
    [req.project.id, type, itemId],
  );
  if (result.rowsAffected) await touch(req.project.id);
  res.json({ ok: true });
});

/* ---------- notes ---------- */

const MAX_NOTES = 200;
const NOTE_TITLE_MAX = 120;
const NOTE_CONTENT_MAX = 5000;

// title is optional; values.title stays null if it wasn't sent
function readNote(body) {
  const fields = {};
  let title = null;
  if (body.title !== undefined) {
    if (typeof body.title !== "string") fields.title = "Enter text.";
    else if (body.title.trim().length > NOTE_TITLE_MAX)
      fields.title = `Use ${NOTE_TITLE_MAX} characters or fewer.`;
    else title = body.title.trim();
  }
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!content) fields.content = "Write something in the note.";
  else if (content.length > NOTE_CONTENT_MAX)
    fields.content = `Use ${NOTE_CONTENT_MAX} characters or fewer.`;
  return { values: { title, content }, fields };
}

const validId = (raw) => /^[1-9]\d{0,9}$/.test(raw);
const noteNotFound = (res) =>
  res.status(404).json({ error: "Note not found." });

router.post("/:id/notes", async (req, res) => {
  const { values, fields } = readNote(req.body ?? {});
  if (Object.keys(fields).length) return invalid(res, fields);

  const now = Date.now();
  const projectId = req.project.id;
  const result = await run(
    `INSERT INTO project_notes
       (project_id, title, content, created_at, updated_at)
     SELECT ?, ?, ?, ?, ?
     WHERE (SELECT COUNT(*) FROM project_notes WHERE project_id = ?) < ?`,
    [
      projectId,
      values.title ?? "",
      values.content,
      now,
      now,
      projectId,
      MAX_NOTES,
    ],
  );
  if (!result.rowsAffected) {
    return res
      .status(400)
      .json({ error: `A project can hold up to ${MAX_NOTES} notes.` });
  }
  await touch(projectId);
  res.status(201).json({ ok: true });
});

router.patch("/:id/notes/:noteId", async (req, res) => {
  if (!validId(req.params.noteId)) return noteNotFound(res);
  const { values, fields } = readNote(req.body ?? {});
  if (Object.keys(fields).length) return invalid(res, fields);

  // "AND project_id = ?" stops a note id from another project being used
  const result = await run(
    `UPDATE project_notes
     SET title = COALESCE(?, title), content = ?, updated_at = ?
     WHERE id = ? AND project_id = ?`,
    [
      values.title,
      values.content,
      Date.now(),
      Number(req.params.noteId),
      req.project.id,
    ],
  );
  if (!result.rowsAffected) return noteNotFound(res);
  await touch(req.project.id);
  res.json({ ok: true });
});

router.delete("/:id/notes/:noteId", async (req, res) => {
  if (!validId(req.params.noteId)) return noteNotFound(res);
  const result = await run(
    "DELETE FROM project_notes WHERE id = ? AND project_id = ?",
    [Number(req.params.noteId), req.project.id],
  );
  if (!result.rowsAffected) return noteNotFound(res);
  await touch(req.project.id);
  res.json({ ok: true });
});

export default router;
