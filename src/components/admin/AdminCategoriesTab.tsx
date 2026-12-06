import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { Category, Product } from '../../types/commerce';
import { paginateItems } from '../../utils/adminAnalytics';
import { toDeterministicId, validateCategoryPayload } from '../../utils/commerce';
import {
  PRESET_IMAGES,
  PaginationBar,
  SemanticStatusText,
  TableSkeleton,
} from './AdminShared';

export function AdminCategoriesTab({
  loading,
  categories,
  products,
  onSaveCategory,
  onRequestDelete,
}: {
  loading: boolean;
  categories: Category[];
  products: Product[];
  onSaveCategory: (cat: Category, isNew: boolean) => Promise<void>;
  onRequestDelete: (cat: Category, linkedProductsCount: number) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Category | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const productCountByCat = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.categoryId, (counts.get(p.categoryId) || 0) + 1);
    }
    return counts;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...categories]
      .filter((c) => {
        if (statusFilter === 'active' && !c.active) return false;
        if (statusFilter === 'hidden' && c.active) return false;
        if (q) {
          const hay = `${c.name} ${c.slug} ${c.description || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  }, [categories, search, statusFilter]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError('');
    const slug = (editing.slug || toDeterministicId(editing.name).replace(/_/g, '-')).toLowerCase();
    const clean: Category = {
      ...editing,
      id: isNew ? slug : editing.id,
      slug,
      sortOrder: Math.max(0, Math.floor(Number(editing.sortOrder ?? 1) || 0)),
    };
    const validation = validateCategoryPayload(clean);
    if (!validation.valid) {
      setFormError(validation.error || 'Invalid category details.');
      return;
    }
    setSaving(true);
    try {
      await onSaveCategory(clean, isNew);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Categories ({filtered.length})</h2>
          <p className="text-xs text-[#A1A8B0] mt-0.5">
            Organize catalog collections, storefront visibility, and display ordering.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setFormError('');
            setEditing({
              id: '',
              name: '',
              slug: '',
              description: '',
              image: PRESET_IMAGES[0],
              active: true,
              sortOrder: categories.length + 1,
            });
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search categories"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA]"
          />
        </div>
        <select
          aria-label="Filter categories by visibility"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'active' | 'hidden');
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="all">All Visibility</option>
          <option value="active">Active Only</option>
          <option value="hidden">Hidden Only</option>
        </select>
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl bg-[#151A20] border border-[#C8FF00]/45 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-semibold">
              {isNew ? 'Create Category' : `Edit Category: ${editing.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Close category form"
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
              <label className="block text-[#A1A8B0] mb-1">Category Name</label>
              <input
                required
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Slug</label>
              <input
                type="text"
                disabled={!isNew}
                placeholder="auto-generated"
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Sort Order</label>
              <input
                type="number"
                min={0}
                value={editing.sortOrder ?? 1}
                onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Cover Visual</label>
              <select
                value={PRESET_IMAGES.includes(editing.image || '') ? editing.image : ''}
                onChange={(e) => e.target.value && setEditing({ ...editing, image: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              >
                <option value="">Custom Image URL</option>
                {PRESET_IMAGES.map((img) => (
                  <option key={img} value={img}>{img.split('/').pop()}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#A1A8B0] mb-1">Description</label>
              <input
                type="text"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={editing.active}
              onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
            />
            <span>Active on storefront</span>
          </label>

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Category'}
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

      {loading && categories.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : pagination.items.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#A1A8B0]">No categories found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/12 text-[#A1A8B0]">
                <th className="py-3 pr-4 font-medium">Category</th>
                <th className="py-3 px-3 font-medium">Slug</th>
                <th className="py-3 px-3 font-medium text-right">Order</th>
                <th className="py-3 px-3 font-medium text-right">Products</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {pagination.items.map((cat) => {
                const count = productCountByCat.get(cat.id) || 0;
                return (
                  <tr key={cat.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-sm text-[#F5F7FA]">{cat.name}</p>
                      <p className="text-[11px] text-[#A1A8B0] max-w-md truncate">{cat.description}</p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#A1A8B0]">{cat.slug}</td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#A1A8B0]">
                      {cat.sortOrder ?? 1}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#F5F7FA]">
                      {count}
                    </td>
                    <td className="py-3 px-3">
                      {cat.active ? (
                        <SemanticStatusText tone="positive" label="Active" />
                      ) : (
                        <SemanticStatusText tone="neutral" label="Hidden" />
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setFormError('');
                            setEditing(cat);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#C8FF00]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(cat, count)}
                          aria-label={`Delete ${cat.name}`}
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
