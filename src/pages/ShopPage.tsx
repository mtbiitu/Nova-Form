import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { ProductFilterState, SortOption } from '../types/commerce';
import { filterAndSortProducts } from '../utils/commerce';

const COLOR_FILTERS = ['all', 'Obsidian', 'Titanium', 'Silver', 'Cobalt', 'Volt', 'Graphite'];

export function ShopPage() {
  const { products, categories, catalogLoading } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'all';
  const initialSort = (searchParams.get('sort') as SortOption) || 'newest';
  const initialSearch = searchParams.get('q') || '';
  const featuredOnly = searchParams.get('featured') === '1';

  const [filters, setFilters] = useState<ProductFilterState>({
    category: initialCategory,
    search: initialSearch,
    minPrice: 0,
    maxPrice: 500,
    color: 'all',
    inStockOnly: false,
    minRating: 0,
    sort: initialSort,
  });

  const [visibleCount, setVisibleCount] = useState(8);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    document.title = 'Shop All Objects — NOVA FORM';
  }, []);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      category: searchParams.get('category') || 'all',
      sort: (searchParams.get('sort') as SortOption) || prev.sort,
      search: searchParams.get('q') ?? prev.search,
    }));
  }, [searchParams]);

  const filteredProducts = useMemo(() => {
    let base = filterAndSortProducts(products, filters, false);
    if (featuredOnly) base = base.filter((p) => p.featured);
    return base;
  }, [products, filters, featuredOnly]);

  const displayedProducts = filteredProducts.slice(0, visibleCount);

  const clearAllFilters = () => {
    setFilters({
      category: 'all',
      search: '',
      minPrice: 0,
      maxPrice: 500,
      color: 'all',
      inStockOnly: false,
      minRating: 0,
      sort: 'newest',
    });
    setSearchParams({});
  };

  const activeChips: Array<{ label: string; clear: () => void }> = [];
  if (filters.category !== 'all') {
    const catName = categories.find((c) => c.id === filters.category)?.name || filters.category;
    activeChips.push({
      label: `Category: ${catName}`,
      clear: () => {
        setFilters((f) => ({ ...f, category: 'all' }));
        searchParams.delete('category');
        setSearchParams(searchParams);
      },
    });
  }
  if (filters.search.trim()) {
    activeChips.push({
      label: `Search: "${filters.search.trim()}"`,
      clear: () => setFilters((f) => ({ ...f, search: '' })),
    });
  }
  if (filters.maxPrice < 500 || filters.minPrice > 0) {
    activeChips.push({
      label: `Price: $${filters.minPrice}–$${filters.maxPrice}`,
      clear: () => setFilters((f) => ({ ...f, minPrice: 0, maxPrice: 500 })),
    });
  }
  if (filters.color !== 'all') {
    activeChips.push({
      label: `Finish: ${filters.color}`,
      clear: () => setFilters((f) => ({ ...f, color: 'all' })),
    });
  }
  if (filters.inStockOnly) {
    activeChips.push({
      label: 'In Stock Only',
      clear: () => setFilters((f) => ({ ...f, inStockOnly: false })),
    });
  }
  if (filters.minRating > 0) {
    activeChips.push({
      label: `Rating: ${filters.minRating}+ ★`,
      clear: () => setFilters((f) => ({ ...f, minRating: 0 })),
    });
  }
  if (featuredOnly) {
    activeChips.push({
      label: 'Featured Collection',
      clear: () => {
        searchParams.delete('featured');
        setSearchParams(searchParams);
      },
    });
  }

  return (
    <div className="min-h-screen bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/12">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">
              NOVA FORM Catalog
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">
              {featuredOnly ? 'Featured Collection' : 'All Objects'}
            </h1>
            <p className="text-sm text-[#A1A8B0] mt-2">
              Showing {filteredProducts.length} considered studio objects.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#A1A8B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="shop-search-input" className="sr-only">
                Filter products by keyword
              </label>
              <input
                id="shop-search-input"
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="Search objects..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#101419] border border-white/15 text-sm text-[#F5F7FA] placeholder:text-[#A1A8B0] focus:outline-none focus:border-[#C8FF00]"
              />
            </div>

            <label htmlFor="shop-sort-select" className="sr-only">
              Sort products
            </label>
            <select
              id="shop-sort-select"
              aria-label="Sort objects"
              value={filters.sort}
              onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))}
              className="pl-4 pr-8 py-2.5 rounded-full bg-[#101419] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
            >
              <option value="newest">Sort: Featured / Newest</option>
              <option value="popularity">Sort: Popularity</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#151A20] border border-white/15 text-sm"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#C8FF00]" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="pt-5 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#151A20] border border-white/15 text-xs text-[#F5F7FA] hover:border-[#C8FF00] transition"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3 text-[#C8FF00]" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs text-[#C8FF00] hover:underline ml-2"
            >
              Clear all filters
            </button>
          </div>
        )}

        <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Filters */}
          <aside
            className={`lg:col-span-3 space-y-6 bg-[#101419] border border-white/12 rounded-xl p-5 ${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <div>
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#A1A8B0] mb-3">
                Category
              </h2>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, category: 'all' }))}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                    filters.category === 'all'
                      ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                      : 'text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/5'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, category: cat.id }))}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                      filters.category === cat.id
                        ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                        : 'text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/5'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="price-range-slider" className="text-xs font-semibold tracking-wider uppercase text-[#A1A8B0]">
                  Max Price
                </label>
                <span className="font-mono-tabular text-xs text-[#C8FF00]">${filters.maxPrice}</span>
              </div>
              <input
                id="price-range-slider"
                type="range"
                min={30}
                max={500}
                step={10}
                value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: Number(e.target.value) }))}
                className="w-full accent-[#C8FF00]"
              />
            </div>

            <div className="pt-4 border-t border-white/10">
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#A1A8B0] mb-3">
                Finish / Color
              </h2>
              <div className="flex flex-wrap gap-2">
                {COLOR_FILTERS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, color }))}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      filters.color === color
                        ? 'bg-[#C8FF00] text-[#07090B] border-[#C8FF00] font-semibold'
                        : 'bg-[#151A20] text-[#A1A8B0] border-white/12 hover:text-[#F5F7FA]'
                    }`}
                  >
                    {color === 'all' ? 'All' : color}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10">
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#A1A8B0] mb-3">
                Minimum Rating
              </h2>
              <div className="flex gap-2">
                {[0, 4, 4.5, 4.8].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, minRating: r }))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border transition ${
                      filters.minRating === r
                        ? 'bg-[#C8FF00] text-[#07090B] border-[#C8FF00] font-semibold'
                        : 'bg-[#151A20] text-[#A1A8B0] border-white/12'
                    }`}
                  >
                    {r === 0 ? 'All' : `${r}+ ★`}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10">
              <label className="flex items-center gap-2.5 text-sm text-[#F5F7FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.inStockOnly}
                  onChange={(e) => setFilters((f) => ({ ...f, inStockOnly: e.target.checked }))}
                  className="w-4 h-4 accent-[#C8FF00]"
                />
                <span>In stock only</span>
              </label>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {catalogLoading && products.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-80 rounded-xl bg-[#151A20] border border-white/10 animate-pulse" />
                ))}
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="bg-[#101419] border border-white/12 rounded-2xl p-12 text-center">
                <h2 className="font-display text-xl font-semibold mb-2">No objects match those filters</h2>
                <p className="text-sm text-[#A1A8B0] mb-6">
                  Adjust your price ceiling, finish, or search query to view available NOVA FORM hardware.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {displayedProducts.map((product) => (
                    <ProductCard key={product.id} product={product} compact />
                  ))}
                </div>

                {visibleCount < filteredProducts.length && (
                  <div className="mt-10 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + 8)}
                      className="px-7 py-3 rounded-full border border-white/20 text-sm font-medium text-[#F5F7FA] hover:border-[#C8FF00] hover:text-[#C8FF00] transition"
                    >
                      Load More Objects ({filteredProducts.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
