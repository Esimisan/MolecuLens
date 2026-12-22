import { api } from "./api.js";

export const listProjects = (status, signal) =>
  api(`/projects?status=${status}`, { signal }).then((d) => d.projects);

export const getProject = (id, signal) =>
  api(`/projects/${encodeURIComponent(id)}`, { signal });

export const createProject = (values) =>
  api("/projects", { method: "POST", body: values }).then((d) => d.project);

export const updateProject = (id, changes) =>
  api(`/projects/${id}`, { method: "PATCH", body: changes }).then(
    (d) => d.project,
  );

export const formatDate = (ms) =>
  new Date(ms).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const addItems = (id, items) =>
  api(`/projects/${id}/items`, { method: "POST", body: { items } });

export const removeItem = (id, type, itemId) =>
  api(`/projects/${id}/items/${type}/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
  });
