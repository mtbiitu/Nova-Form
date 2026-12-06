import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { Coupon } from '../../types/commerce';
import { paginateItems } from '../../utils/adminAnalytics';
import { validateCouponPayload } from '../../utils/commerce';
import { PaginationBar, SemanticStatusText, TableSkeleton } from './AdminShared';

type CouponStatusFilter = 'all' | 'active' | 'inactive' | 'expired';

function isCouponExpired(c: Coupon): boolean {
  if (!c.expiryDate) return false;
  const dt = new Date(c.expiryDate);
  return !Number.isNaN(dt.getTime()) && dt.getTime() < Date.now();
}

export function AdminCouponsTab({
  loading,
  coupons,
  onSaveCoupon,
  onRequestToggleActive,
  onRequestDelete,
}: {
  loading: boolean;
  coupons: Coupon[];
  onSaveCoupon: (coupon: Coupon, isNew: boolean) => Promise<void>;
  onRequestToggleActive: (coupon: Coupon) => void;
  onRequestDelete: (coupon: Coupon) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CouponStatusFilter>('all');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Coupon | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      const expired = isCouponExpired(c);
      if (statusFilter === 'active' && (!c.active || expired)) return false;
      if (statusFilter === 'inactive' && c.active) return false;
      if (statusFilter === 'expired' && !expired) return false;
      if (q && !c.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [coupons, search, statusFilter]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const openCreateForm = () => {
    setIsNew(true);
    setFormError('');
    const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    setEditing({
      id: '',
      code: '',
      type: 'percentage',
      value: 10,
      minOrderValue: 100,
      expiryDate: nextMonth,
      usageLimit: 100,
      usageCount: 0,
      active: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError('');

    const code = editing.code.trim().toUpperCase();
    const clean: Coupon = {
      ...editing,
      id: isNew ? code.toLowerCase() : editing.id,
      code,
      value: Number(editing.value),
      minOrderValue: Math.max(0, Number(editing.minOrderValue) || 0),
      usageLimit: Math.floor(Number(editing.usageLimit) || 0),
      usageCount: Math.max(0, Math.floor(Number(editing.usageCount) || 0)),
      expiryDate: editing.expiryDate ? editing.expiryDate.trim() : null,
    };

    const validation = validateCouponPayload(clean);
    if (!validation.valid) {
      setFormError(validation.error || 'Please check coupon fields.');
      return;
    }

    setSaving(true);
    try {
      await onSaveCoupon(clean, isNew);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Coupons ({filtered.length})</h2>
          <p className="text-xs text-[#A1A8B0] mt-0.5">
            Configure promo codes, percentage or fixed discounts, minimum order thresholds, and expiration dates.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Coupon</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search coupons"
            placeholder="Search by promo code..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA]"
          />
        </div>
        <select
          aria-label="Filter coupons by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as CouponStatusFilter);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Disabled</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl bg-[#151A20] border border-[#C8FF00]/45 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-semibold">
              {isNew ? 'Create Promo Coupon' : `Edit Coupon: ${editing.code}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Close coupon form"
              className="p-1 text-[#A1A8B0] hover:text-[#F5F7FA]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-400/40 text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#A1A8B0] mb-1">Coupon Code</label>
              <input
                required
                type="text"
                placeholder="NOVA10"
                disabled={!isNew}
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Discount Type</label>
              <select
                value={editing.type}
                onChange={(e) =>
                  setEditing({ ...editing, type: e.target.value as 'percentage' | 'fixed' })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">
                Discount Value ({editing.type === 'percentage' ? '%' : '$'})
              </label>
              <input
                required
                type="number"
                step="0.01"
                min={0.01}
                max={editing.type === 'percentage' ? 100 : 100000}
                value={editing.value}
                onChange={(e) => setEditing({ ...editing, value: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Minimum Order Value ($)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={editing.minOrderValue}
                onChange={(e) => setEditing({ ...editing, minOrderValue: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Usage Limit</label>
              <input
                required
                type="number"
                min={1}
                step={1}
                value={editing.usageLimit}
                onChange={(e) => setEditing({ ...editing, usageLimit: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Expiration Date (Optional)</label>
              <input
                type="date"
                value={editing.expiryDate ? editing.expiryDate.slice(0, 10) : ''}
                onChange={(e) =>
                  setEditing({ ...editing, expiryDate: e.target.value || null })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={editing.active}
              onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
            />
            <span>Active and redeemable at checkout</span>
          </label>

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : isNew ? 'Create Coupon' : 'Save Changes'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-lg border border-white/15 text-[#A1A8B0]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && coupons.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : pagination.items.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#A1A8B0]">No coupons match your filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/12 text-[#A1A8B0]">
                <th className="py-3 pr-4 font-medium">Code</th>
                <th className="py-3 px-3 font-medium">Discount</th>
                <th className="py-3 px-3 font-medium text-right">Min Order</th>
                <th className="py-3 px-3 font-medium text-right">Redemptions</th>
                <th className="py-3 px-3 font-medium">Expires</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {pagination.items.map((cp) => {
                const expired = isCouponExpired(cp);
                const exhausted = cp.usageCount >= cp.usageLimit;
                return (
                  <tr key={cp.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-mono-tabular font-bold text-sm text-[#C8FF00]">
                      {cp.code}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#F5F7FA]">
                      {cp.type === 'percentage' ? `${cp.value}% off` : `$${cp.value.toFixed(2)} off`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#A1A8B0]">
                      ${cp.minOrderValue.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#F5F7FA]">
                      {cp.usageCount} / {cp.usageLimit}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#A1A8B0] whitespace-nowrap">
                      {cp.expiryDate ? cp.expiryDate.slice(0, 10) : 'No expiry'}
                    </td>
                    <td className="py-3 px-3">
                      {!cp.active ? (
                        <SemanticStatusText tone="neutral" label="Disabled" />
                      ) : expired ? (
                        <SemanticStatusText tone="danger" label="Expired" />
                      ) : exhausted ? (
                        <SemanticStatusText tone="warning" label="Limit Reached" />
                      ) : (
                        <SemanticStatusText tone="positive" label="Active" />
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setFormError('');
                            setEditing(cp);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-white/15 hover:border-[#C8FF00] whitespace-nowrap"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestToggleActive(cp)}
                          className="px-2.5 py-1.5 rounded-lg border border-white/15 text-[#A1A8B0] hover:text-[#F5F7FA] whitespace-nowrap"
                        >
                          {cp.active ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(cp)}
                          aria-label={`Delete coupon ${cp.code}`}
                          className="p-1.5 rounded-lg text-[#A1A8B0] hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
