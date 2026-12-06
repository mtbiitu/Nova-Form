import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { Category, Product, ProductSpec, ProductVariant } from '../../types/commerce';
import { paginateItems } from '../../utils/adminAnalytics';
import { toDeterministicId, validateProductPayload } from '../../utils/commerce';
import {
  PRESET_IMAGES,
  PaginationBar,
  SemanticStatusText,
  TableSkeleton,
} from './AdminShared';

type PubFilter = 'all' | 'published' | 'draft';
type StockFilter = 'all' | 'low' | 'out';
type SortKey = 'name' | 'price-desc' | 'price-asc' | 'stock-asc';

export function AdminProductsTab({
  loading,
  products,
  categories,
  onSaveProduct,
  onRequestDelete,
}: {
  loading: boolean;
  products: Product[];
  categories: Category[];
  onSaveProduct: (product: Product, isNew: boolean) => Promise<void>;
  onRequestDelete: (product: Product) => void;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [pubFilter, setPubFilter] = useState<PubFilter>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [customImageInput, setCustomImageInput] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (pubFilter === 'published' && !p.published) return false;
      if (pubFilter === 'draft' && p.published) return false;
      if (stockFilter === 'low' && (p.stock <= 0 || p.stock > 15)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.categoryName} ${p.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'stock-asc') return a.stock - b.stock;
      return a.name.localeCompare(b.name);
    });
  }, [products, search, categoryFilter, pubFilter, stockFilter, sortBy]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const openCreateModal = () => {
    setIsNew(true);
    setFormError('');
    setCustomImageInput('');
    setEditing({
      id: '',
      name: '',
      slug: '',
      description: '',
      shortDescription: '',
      categoryId: categories[0]?.id || 'audio',
      categoryName: categories[0]?.name || 'Audio',
      images: [PRESET_IMAGES[0]],
      price: 129,
      compareAtPrice: null,
      currency: 'USD',
      sku: `NF-OBJ-${Math.floor(100 + Math.random() * 899)}`,
      stock: 20,
      variants: [
        { id: 'obsidian', name: 'Obsidian', colorHex: '#181C22', skuSuffix: 'OBS', stock: 20 },
      ],
      specs: [{ label: 'Materials', value: 'Bead-blasted anodized aluminum' }],
      rating: 5,
      reviewCount: 0,
      featured: false,
      bestseller: false,
      published: true,
      badge: null,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError('');

    const slug = (editing.slug || toDeterministicId(editing.name).replace(/_/g, '-')).toLowerCase();
    const cleanedVariants = (editing.variants || []).map((v) => ({
      ...v,
      id: v.id || toDeterministicId(v.name || 'finish').replace(/_/g, '-'),
      name: v.name.trim() || 'Standard',
      colorHex: v.colorHex || '#181C22',
      skuSuffix: (v.skuSuffix || 'STD').trim().toUpperCase(),
      stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
    }));
    const totalStock = cleanedVariants.length
      ? cleanedVariants.reduce((sum, v) => sum + v.stock, 0)
      : Math.max(0, Math.floor(Number(editing.stock) || 0));

    const cleanProd: Product = {
      ...editing,
      id: isNew ? slug : editing.id,
      slug,
      stock: totalStock,
      variants: cleanedVariants,
      specs: (editing.specs || []).filter((s) => s.label.trim() && s.value.trim()),
      categoryName:
        categories.find((c) => c.id === editing.categoryId)?.name ||
        editing.categoryName ||
        'Audio',
    };

    const validation = validateProductPayload(cleanProd);
    if (!validation.valid) {
      setFormError(validation.error || 'Please check required product fields.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProduct(cleanProd, isNew);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Products ({filtered.length})</h2>
          <p className="text-xs text-[#A1A8B0] mt-0.5">
            Create, edit, publish, and manage finishes and technical specifications.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search products"
            placeholder="Search by product name or SKU..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
          />
        </div>
        <select
          aria-label="Filter products by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter products by publication status"
          value={pubFilter}
          onChange={(e) => {
            setPubFilter(e.target.value as PubFilter);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select
          aria-label="Filter products by stock"
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value as StockFilter);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="all">All Stock</option>
          <option value="low">Low Stock (1–15)</option>
          <option value="out">Out of Stock (0)</option>
        </select>
        <select
          aria-label="Sort products"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
        >
          <option value="name">Sort: Name</option>
          <option value="price-desc">Sort: Price High → Low</option>
          <option value="price-asc">Sort: Price Low → High</option>
          <option value="stock-asc">Sort: Lowest Stock</option>
        </select>
      </div>

      {/* Product Editor Form Panel */}
      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl bg-[#151A20] border border-[#C8FF00]/45 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-semibold">
              {isNew ? 'Create New Product' : `Edit Product: ${editing.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label="Close product form"
              className="p-1 text-[#A1A8B0] hover:text-[#F5F7FA]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-400/40 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[#A1A8B0] mb-1">Product Name</label>
              <input
                required
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">URL Slug</label>
              <input
                type="text"
                placeholder="auto-generated if blank"
                value={editing.slug}
                disabled={!isNew}
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">SKU</label>
              <input
                required
                type="text"
                value={editing.sku}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Price ($)</label>
              <input
                required
                type="number"
                step="0.01"
                min={0}
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Compare-at Price ($)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                placeholder="Optional"
                value={editing.compareAtPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    compareAtPrice: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Category</label>
              <select
                value={editing.categoryId}
                onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              >
                {(categories.length ? categories : [{ id: 'audio', name: 'Audio' }]).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Badge</label>
              <select
                value={editing.badge || ''}
                onChange={(e) => setEditing({ ...editing, badge: e.target.value || null })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              >
                <option value="">None</option>
                <option value="New">New</option>
                <option value="Hot">Hot</option>
                <option value="Bestseller">Bestseller</option>
                <option value="Limited">Limited</option>
              </select>
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Studio Image Preset</label>
              <select
                value={PRESET_IMAGES.includes(editing.images[0] || '') ? editing.images[0] : ''}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setEditing({ ...editing, images: [e.target.value, ...editing.images.slice(1)] });
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              >
                <option value="">Custom Image URL</option>
                {PRESET_IMAGES.map((img) => (
                  <option key={img} value={img}>{img.split('/').pop()}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Primary Image URL</label>
              <input
                type="text"
                value={editing.images[0] || ''}
                onChange={(e) =>
                  setEditing({ ...editing, images: [e.target.value, ...editing.images.slice(1)] })
                }
                placeholder="/assets/studio/headphones-pro.png"
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Add gallery image URL..."
              value={customImageInput}
              onChange={(e) => setCustomImageInput(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 font-mono-tabular"
            />
            <button
              type="button"
              onClick={() => {
                if (!customImageInput.trim() || editing.images.length >= 6) return;
                setEditing({ ...editing, images: [...editing.images, customImageInput.trim()] });
                setCustomImageInput('');
              }}
              className="px-3 py-2 rounded-lg border border-white/15 hover:border-[#C8FF00]"
            >
              Add Image ({editing.images.length}/6)
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[#A1A8B0] mb-1">Short Summary</label>
              <input
                required
                type="text"
                value={editing.shortDescription}
                onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-[#A1A8B0] mb-1">Full Product Description</label>
              <textarea
                required
                rows={3}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm"
              />
            </div>
          </div>

          {/* Finishes & Stock */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#A1A8B0]">Finishes & Stock Allocation</span>
              <button
                type="button"
                onClick={() => {
                  const nextVariant: ProductVariant = {
                    id: `finish_${Date.now().toString(36)}`,
                    name: 'New Finish',
                    colorHex: '#C8FF00',
                    skuSuffix: 'FIN',
                    stock: 10,
                  };
                  const nextVariants = [...(editing.variants || []), nextVariant];
                  setEditing({
                    ...editing,
                    variants: nextVariants,
                    stock: nextVariants.reduce((s, v) => s + v.stock, 0),
                  });
                }}
                className="text-xs text-[#C8FF00] hover:underline"
              >
                + Add Finish
              </button>
            </div>
            {(editing.variants || []).map((variant, idx) => (
              <div key={variant.id || idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  type="text"
                  placeholder="Finish name"
                  value={variant.name}
                  onChange={(e) => {
                    const next = editing.variants.map((v, i) =>
                      i === idx ? { ...v, name: e.target.value } : v
                    );
                    setEditing({ ...editing, variants: next });
                  }}
                  className="col-span-4 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15"
                />
                <input
                  type="text"
                  placeholder="#Hex"
                  value={variant.colorHex}
                  onChange={(e) => {
                    const next = editing.variants.map((v, i) =>
                      i === idx ? { ...v, colorHex: e.target.value } : v
                    );
                    setEditing({ ...editing, variants: next });
                  }}
                  className="col-span-2 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15 font-mono-tabular"
                />
                <input
                  type="text"
                  placeholder="SKU"
                  value={variant.skuSuffix}
                  onChange={(e) => {
                    const next = editing.variants.map((v, i) =>
                      i === idx ? { ...v, skuSuffix: e.target.value.toUpperCase() } : v
                    );
                    setEditing({ ...editing, variants: next });
                  }}
                  className="col-span-2 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15 font-mono-tabular"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock"
                  value={variant.stock}
                  onChange={(e) => {
                    const next = editing.variants.map((v, i) =>
                      i === idx ? { ...v, stock: Math.max(0, Number(e.target.value) || 0) } : v
                    );
                    setEditing({
                      ...editing,
                      variants: next,
                      stock: next.reduce((s, v) => s + v.stock, 0),
                    });
                  }}
                  className="col-span-3 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15 font-mono-tabular"
                />
                <button
                  type="button"
                  aria-label={`Remove ${variant.name}`}
                  onClick={() => {
                    const next = editing.variants.filter((_, i) => i !== idx);
                    setEditing({
                      ...editing,
                      variants: next,
                      stock: next.length ? next.reduce((s, v) => s + v.stock, 0) : editing.stock,
                    });
                  }}
                  className="col-span-1 text-[#A1A8B0] hover:text-rose-400 flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Technical Specifications */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#A1A8B0]">Technical Specifications</span>
              <button
                type="button"
                onClick={() => {
                  const nextSpec: ProductSpec = { label: '', value: '' };
                  setEditing({ ...editing, specs: [...(editing.specs || []), nextSpec] });
                }}
                className="text-xs text-[#C8FF00] hover:underline"
              >
                + Add Spec
              </button>
            </div>
            {(editing.specs || []).map((spec, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  type="text"
                  placeholder="Label (e.g. Weight)"
                  value={spec.label}
                  onChange={(e) => {
                    const next = (editing.specs || []).map((s, i) =>
                      i === idx ? { ...s, label: e.target.value } : s
                    );
                    setEditing({ ...editing, specs: next });
                  }}
                  className="col-span-5 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15"
                />
                <input
                  type="text"
                  placeholder="Value (e.g. 265 g)"
                  value={spec.value}
                  onChange={(e) => {
                    const next = (editing.specs || []).map((s, i) =>
                      i === idx ? { ...s, value: e.target.value } : s
                    );
                    setEditing({ ...editing, specs: next });
                  }}
                  className="col-span-6 px-2.5 py-2 rounded-lg bg-[#07090B] border border-white/15"
                />
                <button
                  type="button"
                  aria-label="Remove spec row"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      specs: (editing.specs || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="col-span-1 text-[#A1A8B0] hover:text-rose-400 flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-5 text-xs pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
              />
              Published
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
              />
              Featured
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.bestseller}
                onChange={(e) => setEditing({ ...editing, bestseller: e.target.checked })}
              />
              Bestseller
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : isNew ? 'Create Product' : 'Save Changes'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(null)}
              className="px-5 py-2 rounded-lg border border-white/15 text-xs text-[#A1A8B0]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Product Data Table */}
      {loading && products.length === 0 ? (
        <TableSkeleton rows={6} />
      ) : pagination.items.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm text-[#A1A8B0]">No products match your search criteria.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold"
          >
            Create First Product
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/12 text-[#A1A8B0]">
                <th className="py-3 pr-4 font-medium">Product</th>
                <th className="py-3 px-3 font-medium">SKU</th>
                <th className="py-3 px-3 font-medium">Category</th>
                <th className="py-3 px-3 font-medium text-right">Price</th>
                <th className="py-3 px-3 font-medium text-right">Stock</th>
                <th className="py-3 px-3 font-medium">Visibility</th>
                <th className="py-3 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {pagination.items.map((prod) => (
                <tr key={prod.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-sm text-[#F5F7FA]">{prod.name}</p>
                    <p className="text-[11px] text-[#A1A8B0]">
                      {prod.variants?.length || 0} finish{(prod.variants?.length || 0) === 1 ? '' : 'es'}
                      {prod.featured ? ' · Featured' : ''}
                      {prod.bestseller ? ' · Bestseller' : ''}
                    </p>
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[#A1A8B0] whitespace-nowrap">
                    {prod.sku}
                  </td>
                  <td className="py-3 px-3 text-[#A1A8B0] whitespace-nowrap">{prod.categoryName}</td>
                  <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#F5F7FA] whitespace-nowrap">
                    ${prod.price.toFixed(2)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tabular whitespace-nowrap">
                    <span
                      className={
                        prod.stock <= 0
                          ? 'text-rose-300 font-semibold'
                          : prod.stock <= 15
                            ? 'text-amber-300 font-semibold'
                            : 'text-[#F5F7FA]'
                      }
                    >
                      {prod.stock}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {prod.published ? (
                      <SemanticStatusText tone="positive" label="Published" />
                    ) : (
                      <SemanticStatusText tone="neutral" label="Draft" />
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNew(false);
                          setFormError('');
                          setEditing(prod);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#C8FF00] text-[#F5F7FA] whitespace-nowrap"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(prod)}
                        aria-label={`Delete ${prod.name}`}
                        className="p-1.5 rounded-lg text-[#A1A8B0] hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
