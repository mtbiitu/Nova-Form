import { useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { JOURNAL_ARTICLES } from '../data/seedCatalog';

export function StudioPage() {
  useEffect(() => {
    document.title = 'Design Philosophy & Studio — NOVA FORM';
  }, []);

  return (
    <div className="bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00]">NOVA FORM Studio</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight text-balance">
              Considered technology. <span className="text-[#C8FF00] italic">Extraordinary form.</span>
            </h1>
            <p className="text-base text-[#A1A8B0] leading-relaxed">
              We design everyday hardware as permanent architectural objects—milled from recycled aerospace aluminum, borosilicate glass, and sapphire crystal so each piece grows quieter and more essential with time.
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              <span>Explore Objects</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-6">
            <img
              src="/assets/studio/editorial-macro.png"
              alt="NOVA FORM precision aluminum casing"
              className="w-full rounded-2xl border border-white/12 object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-white/12">
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-2">
            <p className="font-mono-tabular text-xs text-[#C8FF00]">01. Material Permanence</p>
            <h2 className="font-display text-lg font-semibold">Solid Anodized Alloy</h2>
            <p className="text-sm text-[#A1A8B0]">
              Bead-blasted 6061-T6 aluminum and Grade 5 titanium resist fingerprints, micro-scratches, and thermal warping.
            </p>
          </div>
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-2">
            <p className="font-mono-tabular text-xs text-[#C8FF00]">02. Acoustic Calm</p>
            <h2 className="font-display text-lg font-semibold">Reference Transducers</h2>
            <p className="text-sm text-[#A1A8B0]">
              Planar-magnetic drivers and force-cancelling borosilicate enclosures reproduce natural space without artificial bass bloat.
            </p>
          </div>
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-2">
            <p className="font-mono-tabular text-xs text-[#C8FF00]">03. Serviceability</p>
            <h2 className="font-display text-lg font-semibold">2-Year Direct Warranty</h2>
            <p className="text-sm text-[#A1A8B0]">
              Modular ear cushions, replaceable batteries, and standardized USB-C power ensure long multi-year lifespans.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function JournalPage() {
  useEffect(() => {
    document.title = 'Journal — NOVA FORM';
  }, []);

  return (
    <div className="bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">Editorial</p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold">NOVA FORM Journal</h1>
          <p className="text-sm sm:text-base text-[#A1A8B0] mt-3">
            Essays on industrial design, acoustics, circadian lighting, and material research.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {JOURNAL_ARTICLES.map((art) => (
            <article key={art.slug} className="bg-[#151A20] border border-white/12 rounded-2xl overflow-hidden flex flex-col">
              <img
                src={art.image}
                alt={art.title}
                loading="lazy"
                className="w-full h-56 object-cover"
              />
              <div className="p-6 flex-1 flex flex-col space-y-3">
                <div className="flex items-center gap-2 text-xs text-[#A1A8B0]">
                  <span className="text-[#C8FF00]">{art.category}</span>
                  <span>·</span>
                  <span>{art.date}</span>
                  <span>·</span>
                  <span>{art.readTime}</span>
                </div>
                <h2 className="font-display text-xl font-bold">{art.title}</h2>
                <p className="text-sm text-[#A1A8B0] leading-relaxed">{art.excerpt}</p>
                <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-[#A1A8B0] leading-relaxed">
                  {art.body.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SearchResultsPage() {
  const { products, addRecentSearch } = useStore();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';

  useEffect(() => {
    document.title = q ? `Search: ${q} — NOVA FORM` : 'Search — NOVA FORM';
  }, [q]);

  const results = useMemo(() => {
    const clean = q.trim().toLowerCase();
    if (!clean) return products.filter((p) => p.published);
    return products.filter(
      (p) =>
        p.published &&
        (p.name.toLowerCase().includes(clean) ||
          p.categoryName.toLowerCase().includes(clean) ||
          p.shortDescription.toLowerCase().includes(clean) ||
          p.sku.toLowerCase().includes(clean))
    );
  }, [products, q]);

  return (
    <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <div className="max-w-2xl mb-10 space-y-4">
          <h1 className="font-display text-3xl font-bold">Search Objects</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) addRecentSearch(q.trim());
            }}
            className="relative"
          >
            <Search className="w-5 h-5 text-[#C8FF00] absolute left-4 top-1/2 -translate-y-1/2" />
            <label htmlFor="page-search-input" className="sr-only">Search catalog</label>
            <input
              id="page-search-input"
              type="text"
              value={q}
              onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {})}
              placeholder="Search by object name, category, or SKU..."
              className="w-full pl-12 pr-4 py-3.5 rounded-full bg-[#101419] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
            />
          </form>
          <p className="text-xs text-[#A1A8B0]">
            {results.length} matching object{results.length === 1 ? '' : 's'}
            {q ? ` for "${q}"` : ''}.
          </p>
        </div>

        {results.length === 0 ? (
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-12 text-center">
            <h2 className="font-display text-xl font-semibold mb-2">No objects found</h2>
            <p className="text-sm text-[#A1A8B0] mb-6">
              Try searching for Audio, Headphones, Watch, Lamp, or Speaker.
            </p>
            <Link to="/shop" className="px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold">
              Browse Full Catalog
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} compact />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PolicyPage() {
  const { type } = useParams<{ type: string }>();
  const { storeSettings } = useStore();

  const policyMap: Record<string, { title: string; body: string }> = {
    shipping: {
      title: 'Shipping Information',
      body:
        storeSettings.policies?.shipping ||
        'Complimentary global standard shipping on qualifying orders. Tracked dispatch within 24 business hours.',
    },
    returns: {
      title: 'Returns & 2-Year Warranty',
      body:
        storeSettings.policies?.returns ||
        '30-day studio trial returns and a 2-year hardware replacement warranty on every NOVA FORM object.',
    },
    privacy: {
      title: 'Privacy Policy',
      body:
        storeSettings.policies?.privacy ||
        'Personal details are strictly isolated per customer account and used exclusively to fulfill orders.',
    },
    terms: {
      title: 'Terms & Conditions',
      body:
        storeSettings.policies?.terms ||
        'All product pricing and inventory counts are validated server-side prior to order confirmation.',
    },
  };

  const entry = policyMap[type || 'shipping'] || policyMap.shipping;

  useEffect(() => {
    document.title = `${entry.title} — NOVA FORM`;
  }, [entry.title]);

  return (
    <div className="min-h-[65vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6">
        <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00]">NOVA FORM Policies</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold">{entry.title}</h1>
        <div className="bg-[#101419] border border-white/12 rounded-2xl p-8 text-sm sm:text-base text-[#A1A8B0] leading-relaxed space-y-4">
          <p>{entry.body}</p>
          <p>
            Questions? Contact our studio support team at{' '}
            <a href={`mailto:${storeSettings.contactEmail}`} className="text-[#C8FF00] hover:underline">
              {storeSettings.contactEmail}
            </a>{' '}
            or call {storeSettings.supportPhone}.
          </p>
        </div>
      </div>
    </div>
  );
}
