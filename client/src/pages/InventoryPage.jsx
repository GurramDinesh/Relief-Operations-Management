import React, { useMemo, useState } from 'react';
import { AlertTriangle, Minus, PackagePlus, Plus } from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

export function InventoryPage({ inventory, onRefresh, notify }) {
  const [form, setForm] = useState({
    name: '',
    category: 'Medical',
    unit: 'units',
    totalStock: 100,
    minThreshold: 30,
    location: 'Metro Central Depot',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.availableStock <= i.minThreshold),
    [inventory]
  );

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Item name must be at least 2 characters.');
      return;
    }
    if (Number(form.totalStock) < 0 || Number(form.minThreshold) < 0) {
      setError('Stock values cannot be negative.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createInventoryItem({
        ...form,
        totalStock: Number(form.totalStock),
        minThreshold: Number(form.minThreshold),
      });
      notify(`Added ${form.name} to relief inventory.`, 'success');
      setForm({
        name: '',
        category: 'Medical',
        unit: 'units',
        totalStock: 100,
        minThreshold: 30,
        location: 'Metro Central Depot',
      });
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjust = async (item, delta) => {
    try {
      await api.updateInventoryItem(item.id, { adjustDelta: delta });
      notify(
        `${delta > 0 ? 'Added' : 'Removed'} ${Math.abs(delta)} ${item.unit} (${item.name}).`,
        'info'
      );
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {lowStockItems.length > 0 && (
        <section
          role="region"
          aria-label="Low Stock Alerts"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Low-Stock &amp; Shortage Warnings ({lowStockItems.length})
              </h2>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                {lowStockItems
                  .map((i) => `${i.name} (${i.availableStock} ${i.unit} avail / min ${i.minThreshold})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Add Inventory Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
            Add Relief Supply Item
          </h2>
          <form onSubmit={handleAdd} className="space-y-3.5" noValidate>
            {error && (
              <div
                id="inventory-form-error"
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="inv-name"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Supply Name
              </label>
              <input
                id="inv-name"
                type="text"
                required
                aria-invalid={Boolean(error && form.name.trim().length < 2)}
                aria-describedby={error ? 'inventory-form-error' : undefined}
                placeholder="e.g., Portable Water Filters"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-cat"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                <select
                  id="inv-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                >
                  <option value="Hydration">Hydration</option>
                  <option value="Nutrition">Nutrition</option>
                  <option value="Medical">Medical</option>
                  <option value="Shelter">Shelter</option>
                  <option value="Equipment">Equipment</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="inv-unit"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Unit
                </label>
                <input
                  id="inv-unit"
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-stock"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Initial Stock
                </label>
                <input
                  id="inv-stock"
                  type="number"
                  min="0"
                  value={form.totalStock}
                  onChange={(e) => setForm({ ...form, totalStock: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-min"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Low-Stock Threshold
                </label>
                <input
                  id="inv-min"
                  type="number"
                  min="0"
                  value={form.minThreshold}
                  onChange={(e) => setForm({ ...form, minThreshold: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="inv-loc"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Storage Depot
              </label>
              <select
                id="inv-loc"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="Metro Central Depot">Metro Central Depot</option>
                <option value="North Supply Hub">North Supply Hub</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Adding...' : 'Add Supply Pool'}
            </button>
          </form>
        </section>

        {/* Inventory Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90 xl:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
            Relief Stock &amp; Reservations ({inventory.length})
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Item</th>
                  <th className="py-2.5 pr-3">Depot</th>
                  <th className="py-2.5 pr-3">Available</th>
                  <th className="py-2.5 pr-3">Reserved</th>
                  <th className="py-2.5 pr-3">Total</th>
                  <th className="py-2.5 pr-3">Distributed</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Adjust Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {inventory.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.id} · {item.category}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                      {item.location}
                    </td>
                    <td className="py-3 pr-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {item.availableStock} {item.unit}
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-amber-600 dark:text-amber-300">
                      {item.reservedStock}
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-600 dark:text-slate-300">
                      {item.totalStock}
                    </td>
                    <td className="py-3 pr-3 font-mono text-cyan-600 dark:text-cyan-400">
                      {item.distributedStock}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge
                        status={item.isLowStock ? 'High' : 'Available'}
                        size="xs"
                      />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleAdjust(item, -25)}
                          aria-label={`Decrease ${item.name} stock by 25`}
                          className="rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjust(item, 25)}
                          aria-label={`Increase ${item.name} stock by 25`}
                          className="rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
