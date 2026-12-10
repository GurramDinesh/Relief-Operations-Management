import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Navigation,
  Package,
  Plus,
  Truck,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

export function OperationsPage({
  orders,
  plans,
  disasters = [],
  inventory = [],
  vehicles = [],
  onRefresh,
  onRunSwarm,
  runningSwarm,
  notify,
}) {
  const [busyId, setBusyId] = useState(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualError, setManualError] = useState('');
  const [creatingManual, setCreatingManual] = useState(false);

  const availableVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'Available' && !v.assignedOrderId),
    [vehicles]
  );
  const availableItems = useMemo(
    () => inventory.filter((i) => i.availableStock > 0),
    [inventory]
  );

  const [manualForm, setManualForm] = useState({
    disasterId: '',
    destination: 'Riverdale Downtown',
    vehicleId: '',
    itemId: '',
    quantity: 25,
    priority: 'High',
  });

  const latestPlan = plans?.[0] || null;

  const handleOpenManual = () => {
    setManualError('');
    setManualForm((prev) => ({
      ...prev,
      disasterId: disasters[0]?.id || '',
      destination: disasters[0]?.affectedArea || prev.destination,
      vehicleId: availableVehicles[0]?.id || '',
      itemId: availableItems[0]?.id || '',
    }));
    setShowManualForm((s) => !s);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setManualError('');

    const qty = Math.round(Number(manualForm.quantity));
    if (!manualForm.destination.trim()) {
      setManualError('Destination is required.');
      return;
    }
    if (!manualForm.vehicleId) {
      setManualError('Please select an available vehicle.');
      return;
    }
    if (!manualForm.itemId) {
      setManualError('Please select a supply item.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setManualError('Quantity must be greater than 0.');
      return;
    }

    setCreatingManual(true);
    try {
      await api.createReliefOrder({
        disasterId: manualForm.disasterId || null,
        destination: manualForm.destination.trim(),
        vehicleId: manualForm.vehicleId,
        priority: manualForm.priority,
        supplies: [{ itemId: manualForm.itemId, allocatedQty: qty }],
      });
      notify('Manual relief order created (awaiting approval).', 'success');
      setShowManualForm(false);
      await onRefresh();
    } catch (err) {
      setManualError(err.message);
    } finally {
      setCreatingManual(false);
    }
  };

  const handleApprove = async (id) => {
    setBusyId(id);
    try {
      await api.approveReliefOrder(id);
      notify(`Order ${id} approved! Supplies reserved and vehicle assigned.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id) => {
    setBusyId(id);
    try {
      await api.rejectReliefOrder(id, 'Rejected by Emergency Manager during plan review');
      notify(`Order ${id} rejected. No stock or vehicles locked.`, 'info');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    setBusyId(id);
    try {
      await api.updateReliefOrderStatus(id, status);
      notify(`Order ${id} transitioned to "${status}".`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Master Coordinator Relief Plan Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-cyan-500" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Master Coordinator Relief Plan
              </h2>
              {latestPlan && <StatusBadge status={latestPlan.priority} size="xs" />}
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {latestPlan
                ? latestPlan.reasoningSummary
                : 'No AI swarm relief plan generated yet. Click "RUN AI SWARM" to coordinate supplies, vehicles, and weather-safe routes across active incidents.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenManual}
              aria-expanded={showManualForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Manual Order
            </button>

            {!latestPlan && (
              <button
                type="button"
                onClick={onRunSwarm}
                disabled={runningSwarm}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
              >
                {runningSwarm ? 'Generating Plan...' : 'Generate Swarm Plan'}
              </button>
            )}
          </div>
        </div>

        {latestPlan?.warnings?.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Coordinator Conflicts, Shortages &amp; Route Advisories
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
              {latestPlan.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Optional Manual Relief Order Drawer */}
      {showManualForm && (
        <section
          aria-label="Create Manual Relief Order"
          className="rounded-xl border border-cyan-500/40 bg-white p-5 shadow-sm dark:bg-navy-900"
        >
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Create Manual Relief Dispatch Order
          </h3>
          <form onSubmit={handleManualSubmit} className="grid gap-3 md:grid-cols-3" noValidate>
            {manualError && (
              <div
                id="manual-order-error"
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 md:col-span-3"
              >
                {manualError}
              </div>
            )}

            <div>
              <label
                htmlFor="man-dis"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Linked Incident (Optional)
              </label>
              <select
                id="man-dis"
                value={manualForm.disasterId}
                onChange={(e) => {
                  const chosen = disasters.find((d) => d.id === e.target.value);
                  setManualForm((prev) => ({
                    ...prev,
                    disasterId: e.target.value,
                    destination: chosen ? chosen.affectedArea : prev.destination,
                  }));
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="">None (Ad-hoc dispatch)</option>
                {disasters.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id} — {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="man-dest"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Destination Zone
              </label>
              <input
                id="man-dest"
                type="text"
                required
                value={manualForm.destination}
                onChange={(e) => setManualForm({ ...manualForm, destination: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="man-prio"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Priority
              </label>
              <select
                id="man-prio"
                value={manualForm.priority}
                onChange={(e) => setManualForm({ ...manualForm, priority: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="man-veh"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Available Vehicle
              </label>
              <select
                id="man-veh"
                value={manualForm.vehicleId}
                onChange={(e) => setManualForm({ ...manualForm, vehicleId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {availableVehicles.length === 0 ? (
                  <option value="">No available vehicles</option>
                ) : (
                  availableVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id} — {v.name} (cap {v.capacity})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="man-item"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Relief Supply Pool
              </label>
              <select
                id="man-item"
                value={manualForm.itemId}
                onChange={(e) => setManualForm({ ...manualForm, itemId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {availableItems.length === 0 ? (
                  <option value="">No stock available</option>
                ) : (
                  availableItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.availableStock} {i.unit} avail)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="man-qty"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Quantity
              </label>
              <input
                id="man-qty"
                type="number"
                min="1"
                value={manualForm.quantity}
                onChange={(e) => setManualForm({ ...manualForm, quantity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 md:col-span-3">
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingManual}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {creatingManual ? 'Creating...' : 'Queue Relief Order'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Relief Orders Queue */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Relief Orders &amp; Dispatch Tracking ({orders.length})
          </h2>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-navy-900/50 dark:text-slate-400">
            No relief orders currently queued. Run the AI Swarm or create a manual order above.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isBusy = busyId === order.id;

              return (
                <article
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                          {order.id}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {order.incidentTitle} → {order.destination}
                        </h3>
                        <StatusBadge status={order.priority} size="xs" />
                        <StatusBadge status={order.status} size="xs" />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {order.rationale}
                      </p>
                    </div>

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprove(order.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve &amp; Reserve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReject(order.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </>
                      )}

                      {order.status === 'Approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(order.id, 'Assigned')}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                        >
                          Confirm Vehicle Assigned
                        </button>
                      )}

                      {(order.status === 'Approved' || order.status === 'Assigned') && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(order.id, 'In Transit')}
                          className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                        >
                          Dispatch (In Transit)
                        </button>
                      )}

                      {order.status === 'In Transit' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(order.id, 'Delivered')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          Mark Delivered
                        </button>
                      )}

                      {['Approved', 'Assigned', 'In Transit'].includes(order.status) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(order.id, 'Cancelled')}
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Order Manifest & Route Details */}
                  <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 md:grid-cols-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Truck className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                        Assigned Vehicle
                      </div>
                      <p className="font-medium text-slate-900 dark:text-white">
                        {order.vehicleName} ({order.vehicleId})
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        Load: {order.assignedUnits} / {order.vehicleCapacity} units
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Navigation className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                        Recommended Corridor
                        {order.route && (
                          <StatusBadge
                            status={order.route.isSimulated ? 'SIMULATED' : 'LIVE'}
                            size="xs"
                          />
                        )}
                      </div>
                      {order.route ? (
                        <>
                          <p className="text-slate-900 dark:text-white">
                            {order.route.pathNodes?.join(' → ')}
                          </p>
                          <p className="text-slate-600 dark:text-slate-400">
                            {order.route.estimatedDistanceKm} km · ~{order.route.estimatedTimeMinutes}{' '}
                            min · Risk: <strong>{order.route.routeRisk}</strong>
                          </p>
                        </>
                      ) : (
                        <p className="text-slate-600 dark:text-slate-400">Route pending</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Package className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                        Allocated Supplies ({order.supplies?.length || 0} items)
                      </div>
                      <ul className="space-y-0.5 text-slate-600 dark:text-slate-300">
                        {order.supplies?.map((s) => (
                          <li key={s.itemId} className="flex justify-between">
                            <span className="truncate pr-2">{s.name}</span>
                            <span className="font-mono font-semibold">
                              {s.allocatedQty} {s.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
