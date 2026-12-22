import { useState } from "react";
import "../styles/ProjectForm.css";

const FIELDS = [
  { name: "name", label: "Name", max: 120 },
  { name: "description", label: "Description (optional)", max: 1000, rows: 3 },
  {
    name: "objective",
    label: "Objective or hypothesis (optional)",
    max: 1000,
    rows: 3,
  },
];

export default function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    objective: initial?.objective ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setErrors({});
    setFormError("");
    if (!values.name.trim()) {
      setErrors({ name: "Enter a project name." });
      return;
    }
    setBusy(true);
    try {
      await onSubmit(values); // the parent closes the form on success
    } catch (err) {
      setErrors(err.fields ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="glass-card prj-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="prj-form-error" role="alert">
          {formError}
        </p>
      )}
      {FIELDS.map(({ name, label, max, rows }) => {
        const Tag = rows ? "textarea" : "input";
        return (
          <label key={name} className="prj-field">
            <span>{label}</span>
            <Tag
              name={name}
              rows={rows}
              maxLength={max}
              value={values[name]}
              aria-invalid={Boolean(errors[name])}
              onChange={(e) => setValues({ ...values, [name]: e.target.value })}
            />
            {errors[name] && <small role="alert">{errors[name]}</small>}
          </label>
        );
      })}
      <div className="prj-form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
