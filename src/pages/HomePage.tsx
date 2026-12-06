import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Compass, Gem, Globe, Play, ShieldCheck } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';

export function HomePage() {
  const { products, categories, catalogLoading } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');

  useEffect(() => {
    document.title = 'NOVA FORM — Objects for the Next Everyday';
  }, []);

  const featuredProducts = products.filter((p) => p.published && p.featured).slice(0, 3);
  const bestSellers = products.filter((p) => p.published && p.bestseller).slice(0, 4);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setNewsletterStatus('error');
      setNewsletterMessage('Please enter a valid email address.');
      return;
    }
    setNewsletterStatus('loading');
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned, source: 'homepage' }),
      });
      const data = (await res.json()) as { duplicate?: boolean; error?: string };
      if (res.status === 409 || data.duplicate) {
        setNewsletterStatus('error');
        setNewsletterMessage('You are already subscribed with this email address.');
        return;
      }
      if (!res.ok) {
        setNewsletterStatus('error');
        setNewsletterMessage(data.error || 'Could not complete subscription.');
        return;
      }
      setNewsletterStatus('success');
      setNewsletterMessage('Welcome to NOVA FORM. Release dispatches will arrive in your inbox.');
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus('error');
      setNewsletterMessage('Network error while subscribing.');
    }
  };

  return (
    <div className="bg-[#07090B] text-[#F5F7FA] nf-noise">
      {/* Section 1: Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 nf-hero-glow pointer-events-none" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-5 space-y-6"
            >
              <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.75rem] font-bold leading-[1.05] tracking-tight text-balance">
                Objects for the next{' '}
                <span className="text-[#C8FF00] italic font-semibold">everyday.</span>
              </h1>
              <p className="text-base sm:text-lg text-[#A1A8B0] max-w-md leading-relaxed">
                Considered technology. Extraordinary form.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105 transition whitespace-nowrap"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/20 text-[#F5F7FA] text-sm font-medium hover:border-white/45 transition whitespace-nowrap"
                >
                  <span>Our Philosophy</span>
                  <Play className="w-3.5 h-3.5 fill-current" />
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7"
            >
              <div className="relative rounded-2xl overflow-hidden border border-white/12 bg-[#0D1116]">
                <img
                  src="/assets/studio/hero-trio.png"
                  alt="NOVA FORM flagship trio: Nova Headphones Pro, Speaker One cube, and sculptural Aurora desk lamp"
                  className="w-full h-[300px] sm:h-[380px] lg:h-[430px] object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07090B]/60 via-transparent to-transparent pointer-events-none" />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Section 2: Brand Benefits */}
      <section className="bg-[#0B0E12] border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10">
            <div className="py-5 md:px-6 flex items-center justify-center gap-3 text-center">
              <Gem className="w-4 h-4 text-[#C8FF00] shrink-0" />
              <span className="text-xs sm:text-sm font-medium tracking-wide text-[#F5F7FA]">
                Designed With Intent
              </span>
            </div>
            <div className="py-5 md:px-6 flex items-center justify-center gap-3 text-center">
              <Globe className="w-4 h-4 text-[#C8FF00] shrink-0" />
              <span className="text-xs sm:text-sm font-medium tracking-wide text-[#F5F7FA]">
                Global Shipping
              </span>
            </div>
            <div className="py-5 md:px-6 flex items-center justify-center gap-3 text-center">
              <ShieldCheck className="w-4 h-4 text-[#C8FF00] shrink-0" />
              <span className="text-xs sm:text-sm font-medium tracking-wide text-[#F5F7FA]">
                2-Year Warranty
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Featured Collection */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-3 space-y-5">
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00]">
              Featured Collection
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
              The future, in your{' '}
              <span className="text-[#C8FF00] italic font-semibold">hands.</span>
            </h2>
            <p className="text-sm text-[#A1A8B0] leading-relaxed">
              Discover precision-milled designs that balance acoustic clarity, tactile restraint, and everyday endurance.
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/20 text-sm font-medium text-[#F5F7FA] hover:border-[#C8FF00] hover:text-[#C8FF00] transition"
            >
              <span>Shop all products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {catalogLoading && featuredProducts.length === 0
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-80 rounded-xl bg-[#151A20] border border-white/10 animate-pulse" />
                ))
              : featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
          </div>
        </div>
      </section>

      {/* Section 4: Shop by Category */}
      <section className="border-t border-white/10 bg-[#0B0E12]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">
                Categories
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Shop by Category
              </h2>
            </div>
            <Link to="/shop" className="text-sm text-[#A1A8B0] hover:text-[#C8FF00] inline-flex items-center gap-1.5">
              <span>Browse full catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {categories.map((cat) => {
              const count = products.filter((p) => p.published && p.categoryId === cat.id).length;
              return (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.id)}`}
                  className="group bg-[#151A20] border border-white/12 rounded-xl overflow-hidden hover:border-[#C8FF00]/60 transition"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <ProductVisual
                      src={cat.image}
                      svgKey={cat.id === 'accessories' ? 'charging-dock' : cat.id === 'lifestyle' ? 'travel-case' : undefined}
                      alt={cat.name}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#F5F7FA] group-hover:text-[#C8FF00] transition">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-[#A1A8B0] font-mono-tabular">
                        {count} objects
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#A1A8B0] group-hover:text-[#C8FF00] group-hover:translate-x-0.5 transition" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 5: Editorial Showcase */}
      <section className="border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-5">
              <h2 className="font-display text-3xl sm:text-5xl font-bold leading-[1.08] text-balance">
                Less noise.{' '}
                <span className="text-[#C8FF00] italic font-semibold block">More meaning.</span>
              </h2>
              <p className="text-sm sm:text-base text-[#A1A8B0] leading-relaxed">
                Thoughtful design for a more inspired life. Every curve is milled to eliminate visual and acoustic distraction.
              </p>
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/20 text-sm font-medium text-[#F5F7FA] hover:border-[#C8FF00] hover:text-[#C8FF00] transition"
              >
                <span>Explore the story</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-white/12 bg-[#101419]">
                <img
                  src="/assets/studio/editorial-macro.png"
                  alt="Macro view of NOVA FORM anodized aluminum acoustic housing"
                  loading="lazy"
                  className="w-full h-[240px] sm:h-[300px] object-cover object-center"
                />
              </div>
            </div>

            <div className="lg:col-span-2 grid grid-cols-3 lg:grid-cols-1 gap-6 lg:pl-6 lg:border-l lg:border-white/12">
              <div>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#C8FF00]">100K+</p>
                <p className="text-xs text-[#A1A8B0] mt-1">Happy Customers</p>
              </div>
              <div>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#C8FF00]">50+</p>
                <p className="text-xs text-[#A1A8B0] mt-1">Countries Shipped</p>
              </div>
              <div>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#C8FF00]">4.9 ★</p>
                <p className="text-xs text-[#A1A8B0] mt-1">Customer Rating</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Best Sellers */}
      <section className="border-t border-white/10 bg-[#0B0E12]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">
                Most Requested
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Best Sellers
              </h2>
            </div>
            <Link
              to="/shop?sort=popularity"
              className="text-sm text-[#A1A8B0] hover:text-[#C8FF00] inline-flex items-center gap-1.5"
            >
              <span>View all best sellers</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: Newsletter */}
      <section className="border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-24">
          <div className="bg-[#101419] border border-white/14 rounded-2xl p-8 sm:p-12 lg:p-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-lg space-y-3">
              <div className="inline-flex items-center gap-2 text-xs text-[#C8FF00]">
                <Compass className="w-4 h-4" />
                <span>Studio Dispatches</span>
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-balance">
                Get closer to what&apos;s next.
              </h2>
              <p className="text-sm text-[#A1A8B0]">
                Early access to limited hardware runs, acoustic research notes, and private studio releases.
              </p>
            </div>

            <div className="w-full lg:w-auto lg:min-w-[420px]">
              <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="home-newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="home-newsletter-email"
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 px-5 py-3.5 rounded-full bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] placeholder:text-[#A1A8B0] focus:outline-none focus:border-[#C8FF00]"
                />
                <button
                  type="submit"
                  disabled={newsletterStatus === 'loading'}
                  className="px-7 py-3.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105 disabled:opacity-50 transition whitespace-nowrap"
                >
                  {newsletterStatus === 'loading' ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
              {newsletterMessage && (
                <p
                  className={`mt-3 text-xs flex items-center gap-1.5 ${
                    newsletterStatus === 'success' ? 'text-[#C8FF00]' : 'text-rose-400'
                  }`}
                >
                  {newsletterStatus === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{newsletterMessage}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
