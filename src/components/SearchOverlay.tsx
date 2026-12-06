import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Clock, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from './ProductVisual';

export function SearchOverlay() {
  const {
    products,
    categories,
    isSearchOpen,
    setIsSearchOpen,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useStore();
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSearchOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isSearchOpen, setIsSearchOpen]);

  const matches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.published)
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, queryText]);

  const submitSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    addRecentSearch(clean);
    setIsSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
  };

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Search NOVA FORM objects"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSearchOpen(false)}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-2xl bg-[#101419] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch(queryText);
              }}
              className="flex items-center gap-3 px-5 py-4 border-b border-white/10"
            >
              <Search className="w-5 h-5 text-[#C8FF00] shrink-0" />
              <label htmlFor="overlay-search-input" className="sr-only">
                Search products or categories
              </label>
              <input
                id="overlay-search-input"
                ref={inputRef}
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search headphones, watches, ambient lighting..."
                className="flex-1 bg-transparent text-[#F5F7FA] placeholder:text-[#A1A8B0] text-base focus:outline-none"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  aria-label="Clear search query"
                  className="text-xs text-[#A1A8B0] hover:text-[#F5F7FA] px-2 py-1"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="Close search"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </form>

            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-6">
              {/* Live Results */}
              {queryText.trim() ? (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-[#A1A8B0]">
                      Matching Objects ({matches.length})
                    </span>
                    {matches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => submitSearch(queryText)}
                        className="text-xs text-[#C8FF00] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>View all results</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {matches.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm text-[#F5F7FA] mb-1">
                        No objects found for "{queryText}"
                      </p>
                      <p className="text-xs text-[#A1A8B0]">
                        Try searching by product name, SKU, or category such as Audio or Lighting.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {matches.map((item) => (
                        <Link
                          key={item.id}
                          to={`/product/${item.slug}`}
                          onClick={() => {
                            addRecentSearch(queryText);
                            setIsSearchOpen(false);
                          }}
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-[#151A20] border border-white/10 hover:border-[#C8FF00]/50 transition group"
                        >
                          <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0">
                            <ProductVisual
                              src={item.images[0]}
                              svgKey={item.svgKey}
                              alt={item.name}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#F5F7FA] truncate group-hover:text-[#C8FF00]">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#A1A8B0]">
                              {item.categoryName} · <span className="font-mono-tabular text-[#C8FF00]">${item.price}</span>
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Recent Searches */}
                  {recentSearches.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-medium text-[#A1A8B0]">Recent Searches</span>
                        <button
                          type="button"
                          onClick={clearRecentSearches}
                          className="text-xs text-[#A1A8B0] hover:text-[#F5F7FA]"
                        >
                          Clear history
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => setQueryText(term)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#151A20] border border-white/12 text-xs text-[#F5F7FA] hover:border-[#C8FF00]/50 transition"
                          >
                            <Clock className="w-3 h-3 text-[#A1A8B0]" />
                            <span>{term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Browse Categories */}
                  <div>
                    <p className="text-xs font-medium text-[#A1A8B0] mb-2.5">Browse by Category</p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          to={`/shop?category=${encodeURIComponent(cat.id)}`}
                          onClick={() => setIsSearchOpen(false)}
                          className="px-3.5 py-1.5 rounded-full bg-[#151A20] border border-white/12 text-xs font-medium text-[#F5F7FA] hover:border-[#C8FF00] hover:text-[#C8FF00] transition"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
