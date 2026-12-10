import React, { useEffect, useRef, useState } from 'react';
import { Edit2, Eye, Plus, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

const INITIAL_FORM = {
  title: '',
  disasterType: 'Flood',
  affectedArea: '',
  severity: 'High',
  estimatedAffectedPopulation: 2500,
  description: '',
};

const DISASTER_TYPES = ['Flood', 'Earthquake', 'Cyclone', 'Landslide', 'Fire', 'Storm', 'Other'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Reported', 'Assessed', 'Responding', 'Resolved'];

export function DisastersPage({ disasters, onRefresh, notify }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const closeDialogBtnRef = useRef(null);

  useEffect(() => {
    if (!selectedIncident) return undefined;
    closeDialogBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedIncident(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIncident]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.title.trim().length < 3) {
      setFormError('Incident title must be at least 3 characters.');
      return;
    }
    if (form.affectedArea.trim().length < 2) {
      setFormError('Affected location is required.');
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError('Please provide at least 10 characters describing the incident.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await api.updateDisaster(editingId, {
          ...form,
          estimatedAffectedPopulation: Number(form.estimatedAffectedPopulation),
        });
        notify('Disaster report updated successfully.', 'success');
        setEditingId(null);
      } else {
        await api.createDisaster({
          ...form,
          estimatedAffectedPopulation: Number(form.estimatedAffectedPopulation),
        });
        notify('New disaster report logged. Run AI Swarm to coordinate relief.', 'success');
      }
      setForm(INITIAL_FORM);
      await onRefresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      disasterType: item.disasterType,
      affectedArea: item.affectedArea,
      severity: item.severity,
      estimatedAffectedPopulation: item.estimatedAffectedPopulation,
      description: item.description,
    });
    setFormError('');
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.updateDisaster(id, { status });
      notify(`Incident ${id} marked as ${status}.`, 'info');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteDisaster(id);
      if (selectedIncident?.id === id) setSelectedIncident(null);
      notify(`Deleted incident ${id}.`, 'info');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      {/* Create / Edit Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90 xl:col-span-1">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Edit Disaster Report' : 'Report New Disaster'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(INITIAL_FORM);
              }}
              className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div
              id="disaster-form-error"
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="dis-title"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Incident Title
            </label>
            <input
              id="dis-title"
              type="text"
              required
              aria-invalid={Boolean(formError && form.title.trim().length < 3)}
              aria-describedby={formError ? 'disaster-form-error' : undefined}
              placeholder="e.g., Southpoint Flash Flood"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="dis-type"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Disaster Type
              </label>
              <select
                id="dis-type"
                value={form.disasterType}
                onChange={(e) => setForm({ ...form, disasterType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {DISASTER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dis-severity"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Severity
              </label>
              <select
                id="dis-severity"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="dis-area"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Affected Location
              </label>
              <input
                id="dis-area"
                type="text"
                required
                placeholder="e.g., Riverdale Downtown"
                value={form.affectedArea}
                onChange={(e) => setForm({ ...form, affectedArea: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="dis-pop"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Affected Population
              </label>
              <input
                id="dis-pop"
                type="number"
                min="0"
                required
                value={form.estimatedAffectedPopulation}
                onChange={(e) =>
                  setForm({ ...form, estimatedAffectedPopulation: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="dis-desc"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Situation Description &amp; Urgent Needs
            </label>
            <textarea
              id="dis-desc"
              rows={4}
              required
              placeholder="Describe impact, access road status, and immediate relief needs..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? 'Saving...'
              : editingId
              ? 'Update Incident'
              : 'Submit Disaster Report'}
          </button>
        </form>
      </section>

      {/* Active Incidents List */}
      <section className="space-y-4 xl:col-span-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Tracked Disaster Incidents ({disasters.length})
            </h2>
          </div>

          <div className="space-y-3">
            {disasters.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {item.id}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <StatusBadge status={item.severity} size="xs" />
                      <StatusBadge status={item.status} size="xs" />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Location: <strong className="text-slate-800 dark:text-slate-200">{item.affectedArea}</strong> · Type:{' '}
                      {item.disasterType} · Affected Pop:{' '}
                      {Number(item.estimatedAffectedPopulation).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`status-${item.id}`} className="sr-only">
                      Status for {item.title}
                    </label>
                    <select
                      id={`status-${item.id}`}
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setSelectedIncident(item)}
                      aria-label={`View details for ${item.title}`}
                      className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-md border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Incident Detail Drawer */}
        {selectedIncident && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="incident-dossier-title"
            className="rounded-xl border border-cyan-500/40 bg-white p-5 shadow-md dark:bg-navy-900"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3
                id="incident-dossier-title"
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                Incident Dossier: {selectedIncident.title} ({selectedIncident.id})
              </h3>
              <button
                ref={closeDialogBtnRef}
                type="button"
                onClick={() => setSelectedIncident(null)}
                aria-label="Close incident details"
                className="rounded-md p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Type / Severity</dt>
                <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {selectedIncident.disasterType} · {selectedIncident.severity}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Affected Area</dt>
                <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {selectedIncident.affectedArea}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Reported Timestamp</dt>
                <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {new Date(selectedIncident.reportedAt).toLocaleString()}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
              {selectedIncident.description}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
