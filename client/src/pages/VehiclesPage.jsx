import React, { useMemo, useState } from 'react';
import { MapPin, Plus, ShieldCheck, Truck } from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

export function VehiclesPage({ vehicles, onRefresh, notify }) {
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({
    name: '',
    vehicleType: 'High-Clearance Truck',
    currentLocation: 'Metro Central Depot',
    capacity: 300,
    floodCapable: true,
    status: 'Available',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(
    () => (filter === 'All' ? vehicles : vehicles.filter((v) => v.status === filter)),
    [filter, vehicles]
  );

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Vehicle name must be at least 2 characters.');
      return;
    }
    if (Number(form.capacity) <= 0) {
      setError('Capacity must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createVehicle({
        ...form,
        capacity: Number(form.capacity),
      });
      notify(`Registered vehicle ${form.name}.`, 'success');
      setForm({
        name: '',
        vehicleType: 'High-Clearance Truck',
        currentLocation: 'Metro Central Depot',
        capacity: 300,
        floodCapable: true,
        status: 'Available',
      });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (vehicle, nextStatus) => {
    try {
      await api.updateVehicle(vehicle.id, { status: nextStatus });
      notify(`${vehicle.name} marked as ${nextStatus}.`, 'info');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      {/* Register Vehicle */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
        <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
          Register Fleet Vehicle
        </h2>
        <form onSubmit={handleAdd} className="space-y-3.5" noValidate>
          {error && (
            <div
              id="vehicle-form-error"
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="veh-name"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Vehicle Callsign / Name
            </label>
            <input
              id="veh-name"
              type="text"
              required
              aria-invalid={Boolean(error && form.name.trim().length < 2)}
              aria-describedby={error ? 'vehicle-form-error' : undefined}
              placeholder="e.g., Vanguard Rescue 4x4"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="veh-type"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Vehicle Type
            </label>
            <input
              id="veh-type"
              type="text"
              value={form.vehicleType}
              onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="veh-loc"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Current Depot
              </label>
              <select
                id="veh-loc"
                value={form.currentLocation}
                onChange={(e) => setForm({ ...form, currentLocation: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="Metro Central Depot">Metro Central Depot</option>
                <option value="North Supply Hub">North Supply Hub</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="veh-cap"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Capacity (units)
              </label>
              <input
                id="veh-cap"
                type="number"
                min="1"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.floodCapable}
              onChange={(e) => setForm({ ...form, floodCapable: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-cyan-600"
            />
            Flood-capable / High-clearance chassis
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Adding...' : 'Add Fleet Vehicle'}
          </button>
        </form>
      </section>

      {/* Fleet List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90 xl:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Emergency Fleet ({filtered.length})
          </h2>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter vehicles by status">
            {['All', 'Available', 'Assigned', 'In Transit', 'Unavailable'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  filter === st
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((v) => (
            <article
              key={v.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {v.name}
                    </h3>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {v.id} · {v.vehicleType}
                  </p>
                </div>
                <StatusBadge status={v.status} size="xs" />
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Location:
                  </span>
                  <strong className="text-slate-900 dark:text-white">{v.currentLocation}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Payload Capacity:</span>
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {v.capacity} {v.capacityUnit}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Flood-Rated:</span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <ShieldCheck
                      className={`h-3.5 w-3.5 ${
                        v.floodCapable ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    {v.floodCapable ? 'Yes (High-Clearance)' : 'Standard Road Only'}
                  </span>
                </div>
                {v.assignedDestination && (
                  <div className="rounded bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-700 dark:text-cyan-300">
                    Assigned to <strong>{v.assignedDestination}</strong> ({v.assignedOrderId})
                  </div>
                )}
              </div>

              {!v.assignedOrderId && (
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500">Toggle Availability:</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusUpdate(
                        v,
                        v.status === 'Available' ? 'Unavailable' : 'Available'
                      )
                    }
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {v.status === 'Available' ? 'Set Unavailable' : 'Mark Available'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
