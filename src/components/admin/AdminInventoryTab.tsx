import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Category, Product } from '../../types/commerce';
import { paginateItems } from '../../utils/adminAnalytics';
import { PaginationBar, SemanticStatusText, TableSkeleton } from './AdminShared';

type StockHealthFilter = 'all' | 'low' | 'out' | 'healthy';

export function AdminInventoryTab({
  loading,
  products,
  categories,
  onSaveInventory,
}: {
  loading: boolean;
  products: Product[];
  categories: Category[];
  onSaveInventory: (
    product: Product,
    payload: { stock?: number; variants?: Product['variants'] }
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState<StockHealthFilter>('all');
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, Product['variants'] | number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const metrics = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + Math.max(0, p.stock), 0);
    const valuation = products.reduce((s, p) => s + Math.max(0, p.price) * Math.max(0, p.stock), 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 15).length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    return { totalUnits, valuation, lowStock, outOfStock };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        if (healthFilter === 'out' && p.stock > 0) return false;
        if (healthFilter === 'low' && (p.stock <= 0 || p.stock > 15)) return false;
        if (healthFilter === 'healthy' && p.stock <= 15) return false;
        if (q) {
          const hay = `${p.name} ${p.sku} ${p.categoryName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.stock - b.stock);
  }, [products, search, categoryFilter, healthFilter]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const getDraftVariants = (prod: Product): Product['variants'] => {
    const existing = drafts[prod.id];
    if (Array.isArray(existing)) return existing;
    return prod.variants || [];
  };

  const getDraftScalarStock = (prod: Product): number => {
    const existing = drafts[prod.id];
    if (typeof existing === 'number') return existing;
    return prod.stock;
  };

  const isDirty = (prod: Product): boolean => drafts[prod.id] !== undefined;

  const handleSaveRow = async (prod: Product) => {
    setRowError((prev) => ({ ...prev, [prod.id]: '' }));
    const hasVariants = (prod.variants || []).length > 0;
    const payload = hasVariants
      ? { variants: getDraftVariants(prod) }
      : { stock: getDraftScalarStock(prod) };

    if (hasVariants && payload.variants) {
      for (const v of payload.variants) {
        if (!Number.isInteger(v.stock) || v.stock < 0) {
          setRowError((prev) => ({ ...prev, [prod.id]: 'Finish stock must be a whole number >= 0.' }));
          return;
        }
      }
    } else if (typeof payload.stock === 'number' && (!Number.isInteger(payload.stock) || payload.stock < 0)) {
      setRowError((prev) => ({ ...prev, [prod.id]: 'Stock must be a whole number >= 0.' }));
      return;
    }

    setSavingId(prod.id);
    try {
      await onSaveInventory(prod, payload);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[prod.id];
        return next;
      });
    } catch (err) {
      setRowError((prev) => ({
        ...prev,
        [prod.id]: err instanceof Error ? err.message : 'Unable to save stock.',
      }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#101419] border border-white/12 rounded-xl p-4">
          <p className="text-xs text-[#A1A8B0]">Total Units on Hand</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA] mt-1">
            {metrics.totalUnits}
          </p>
        </div>
        <div className="bg-[#101419] border border-white/12 rounded-xl p-4">
          <p className="text-xs text-[#A1A8B0]">Inventory Valuation</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#C8FF00] mt-1">
            ${metrics.valuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-[#101419] border border-white/12 rounded-xl p-4">
          <p className="text-xs text-[#A1A8B0]">Low Stock SKUs (1–15)</p>
          <p className="font-mono-tabular text-2xl font-bold text-amber-300 mt-1">
            {metrics.lowStock}
          </p>
        </div>
        <div className="bg-[#101419] border border-white/12 rounded-xl p-4">
          <p className="text-xs text-[#A1A8B0]">Out of Stock SKUs</p>
          <p className="font-mono-tabular text-2xl font-bold text-rose-300 mt-1">
            {metrics.outOfStock}
          </p>
        </div>
      </div>

      <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold">Inventory Ledger</h2>
            <p className="text-xs text-[#A1A8B0] mt-0.5">
              Adjust variant and total stock quantities with immediate server validation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search inventory"
                placeholder="Search name or SKU..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
              />
            </div>
            <select
              aria-label="Filter inventory by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="inline-flex items-center p-1 rounded-lg bg-[#07090B] border border-white/12">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'out', label: 'Out' },
                  { id: 'low', label: 'Low' },
                  { id: 'healthy', label: 'Healthy' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setHealthFilter(f.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs transition whitespace-nowrap ${
                    healthFilter === f.id
                      ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                      : 'text-[#A1A8B0] hover:text-[#F5F7FA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading && products.length === 0 ? (
          <TableSkeleton rows={6} />
        ) : pagination.items.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm text-[#A1A8B0]">No inventory items match the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/12 text-[#A1A8B0]">
                  <th className="py-3 pr-4 font-medium">Product / SKU</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium">Finish Stock Breakdown</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 pl-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {pagination.items.map((prod) => {
                  const hasVariants = (prod.variants || []).length > 0;
                  const activeVariants = getDraftVariants(prod);
                  const computedTotal = hasVariants
                    ? activeVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0)
                    : getDraftScalarStock(prod);
                  const dirty = isDirty(prod);
                  const isSaving = savingId === prod.id;

                  return (
                    <tr key={prod.id} className="hover:bg-white/[0.02] transition-colors align-top">
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-sm text-[#F5F7FA]">{prod.name}</p>
                        <p className="font-mono-tabular text-[#A1A8B0]">{prod.sku}</p>
                        {rowError[prod.id] && (
                          <p className="text-rose-400 mt-1">{rowError[prod.id]}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-[#A1A8B0] whitespace-nowrap">
                        {prod.categoryName}
                      </td>
                      <td className="py-3.5 px-3">
                        {hasVariants ? (
                          <div className="flex flex-wrap gap-2">
                            {activeVariants.map((variant, idx) => (
                              <label
                                key={variant.id || idx}
                                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#07090B] border border-white/12"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                                  style={{ backgroundColor: variant.colorHex }}
                                />
                                <span className="text-[#A1A8B0] whitespace-nowrap">{variant.name}</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={1000000}
                                  aria-label={`${prod.name} ${variant.name} stock`}
                                  value={variant.stock}
                                  onChange={(e) => {
                                    const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                    const next = activeVariants.map((v, i) =>
                                      i === idx ? { ...v, stock: val } : v
                                    );
                                    setDrafts((prev) => ({ ...prev, [prod.id]: next }));
                                  }}
                                  className="w-16 px-2 py-0.5 rounded bg-[#151A20] border border-white/15 text-[#F5F7FA] font-mono-tabular text-right focus:outline-none focus:border-[#C8FF00]"
                                />
                              </label>
                            ))}
                          </div>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={1000000}
                            aria-label={`${prod.name} stock`}
                            value={computedTotal}
                            onChange={(e) => {
                              const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                              setDrafts((prev) => ({ ...prev, [prod.id]: val }));
                            }}
                            className="w-24 px-2.5 py-1 rounded-lg bg-[#07090B] border border-white/15 font-mono-tabular text-right"
                          />
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular font-semibold text-sm text-[#F5F7FA]">
                        {computedTotal}
                      </td>
                      <td className="py-3.5 px-3">
                        {computedTotal <= 0 ? (
                          <SemanticStatusText tone="danger" label="Out of Stock" />
                        ) : computedTotal <= 15 ? (
                          <SemanticStatusText tone="warning" label="Low Stock" />
                        ) : (
                          <SemanticStatusText tone="positive" label="Healthy" />
                        )}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!dirty || isSaving}
                            onClick={() => handleSaveRow(prod)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                              dirty
                                ? 'bg-[#C8FF00] text-[#07090B] hover:brightness-105'
                                : 'border border-white/12 text-[#A1A8B0] opacity-40'
                            }`}
                          >
                            {isSaving ? 'Saving...' : 'Update'}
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
    </div>
  );
}
