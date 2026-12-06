import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { ProductVisual } from '../components/ProductVisual';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  fetchProductReviews,
  hasUserPurchasedProduct,
  submitProductReview,
} from '../services/firestoreService';
import type { Review } from '../types/commerce';

export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const {
    products,
    storeSettings,
    addToCart,
    wishlist,
    toggleWishlist,
    recentlyViewed,
    trackProductView,
    showToast,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    document.title = `${product.name} — NOVA FORM`;
    setActiveImageIdx(0);
    setSelectedVariantId(product.variants[0]?.id || 'default');
    setQuantity(1);
    setZoomed(false);
    trackProductView(product.id);
    fetchProductReviews(product.id).then(setReviews).catch(() => undefined);
  }, [product, trackProductView]);

  if (!product) {
    return (
      <div className="min-h-[70vh] bg-[#07090B] text-[#F5F7FA] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display text-2xl font-bold mb-2">Object not found</h1>
        <p className="text-sm text-[#A1A8B0] mb-6">
          This product may have been archived or moved.
        </p>
        <Link
          to="/shop"
          className="px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const effectiveStock = Math.min(
    product.stock,
    selectedVariant ? selectedVariant.stock : product.stock
  );
  const isWishlisted = wishlist.includes(product.id);
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const gallery = product.images.length > 0 ? product.images : [''];
  const relatedProducts = products
    .filter((p) => p.published && p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);
  const recentObjects = recentlyViewed
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  const handleBuyNow = () => {
    const ok = addToCart(product, selectedVariant?.id, quantity, false);
    if (ok) navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified account to post a review.', 'error');
      return;
    }
    if (!reviewTitle.trim() || !reviewComment.trim()) {
      showToast('Please add both a review headline and comment.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const verifiedPurchase = await hasUserPurchasedProduct(user.uid, product.id);
      const saved = await submitProductReview({
        productId: product.id,
        userId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Verified Member',
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
        verifiedPurchase,
      });
      setReviews((prev) => [saved, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      showToast('Review published.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription,
    sku: product.sku,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: product.currency,
      availability: effectiveStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="bg-[#07090B] text-[#F5F7FA]">
      <script type="application/ld+json">{JSON.stringify(productSchema)}</script>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#A1A8B0] mb-8 flex items-center gap-2">
          <Link to="/" className="hover:text-[#F5F7FA]">Discover</Link>
          <span>/</span>
          <Link to={`/shop?category=${encodeURIComponent(product.categoryId)}`} className="hover:text-[#F5F7FA]">
            {product.categoryName}
          </Link>
          <span>/</span>
          <span className="text-[#F5F7FA]">{product.name}</span>
        </nav>

        {/* Contiguous Gallery + Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#101419] border border-white/12 group">
              <div
                onClick={() => setZoomed((z) => !z)}
                className={`w-full h-full cursor-zoom-in transition-transform duration-300 ${
                  zoomed ? 'scale-125 cursor-zoom-out' : 'scale-100'
                }`}
              >
                <ProductVisual
                  src={gallery[activeImageIdx]}
                  svgKey={product.svgKey}
                  alt={product.name}
                  accentHex={selectedVariant?.colorHex}
                  priority
                  className="w-full h-full"
                />
              </div>
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? 'Reset zoom' : 'Zoom product image'}
                className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-[#07090B]/80 border border-white/15 text-xs text-[#F5F7FA] inline-flex items-center gap-1.5"
              >
                <ZoomIn className="w-3.5 h-3.5 text-[#C8FF00]" />
                <span>{zoomed ? 'Reset' : 'Zoom'}</span>
              </button>
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-3">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1} of ${product.name}`}
                    className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border transition ${
                      activeImageIdx === idx
                        ? 'border-[#C8FF00]'
                        : 'border-white/12 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <ProductVisual
                      src={imgUrl}
                      svgKey={product.svgKey}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase Module */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4 mb-2">
                <span className="text-xs font-medium tracking-[0.16em] text-[#C8FF00] uppercase">
                  {product.categoryName} · {product.sku}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F7FA]">
                {product.name}
              </h1>

              <div className="mt-3 flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-[#C8FF00] fill-[#C8FF00]" />
                  <span className="font-mono-tabular text-sm font-semibold">{product.rating.toFixed(1)}</span>
                  <span className="text-xs text-[#A1A8B0]">({reviews.length || product.reviewCount} reviews)</span>
                </div>
                <span className="text-xs text-[#A1A8B0]">·</span>
                <span className={`text-xs font-medium ${effectiveStock > 0 ? 'text-[#C8FF00]' : 'text-rose-400'}`}>
                  {effectiveStock > 0 ? `In Stock (${effectiveStock} available)` : 'Out of Stock'}
                </span>
              </div>

              <div className="mt-5 flex items-baseline gap-3">
                <span className="font-mono-tabular text-3xl font-bold text-[#F5F7FA]">
                  ${product.price.toFixed(2)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <>
                    <span className="font-mono-tabular text-lg text-[#A1A8B0] line-through">
                      ${product.compareAtPrice.toFixed(2)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#C8FF00] text-[#07090B] text-xs font-bold">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#A1A8B0] leading-relaxed">
              {product.description}
            </p>

            {/* Color Variants */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="text-[#A1A8B0]">Finish</span>
                <span className="text-[#F5F7FA] font-medium">{selectedVariant?.name}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((variant) => {
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition ${
                        active
                          ? 'border-[#C8FF00] bg-[#151A20] text-[#F5F7FA]'
                          : 'border-white/15 bg-[#101419] text-[#A1A8B0] hover:text-[#F5F7FA]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                      <span>{variant.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & CTAs */}
            <div className="pt-2 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-white/15 rounded-full bg-[#101419] h-12 px-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-30"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-mono-tabular text-sm">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= effectiveStock}
                    onClick={() => setQuantity((q) => Math.min(effectiveStock, q + 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-30"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={effectiveStock <= 0}
                  onClick={() => addToCart(product, selectedVariant?.id, quantity, true)}
                  className="flex-1 h-12 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-40 transition"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{effectiveStock > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  className={`w-12 h-12 rounded-full border flex items-center justify-center transition ${
                    isWishlisted
                      ? 'bg-[#C8FF00] border-[#C8FF00] text-[#07090B]'
                      : 'border-white/20 text-[#F5F7FA] hover:border-white/40'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                disabled={effectiveStock <= 0}
                onClick={handleBuyNow}
                className="w-full h-12 rounded-full border border-white/20 text-[#F5F7FA] text-sm font-semibold hover:border-[#C8FF00] hover:text-[#C8FF00] disabled:opacity-40 transition"
              >
                Buy Now
              </button>
            </div>

            {/* Shipping & Returns Summary */}
            <div className="pt-4 border-t border-white/10 space-y-3 text-xs text-[#A1A8B0]">
              <div className="flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#C8FF00] shrink-0 mt-0.5" />
                <p>
                  Complimentary global standard shipping on orders over ${storeSettings.freeShippingThreshold}. Express 2-day air available.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <RotateCcw className="w-4 h-4 text-[#C8FF00] shrink-0 mt-0.5" />
                <p>30-day studio trial and effortless returns in original packaging.</p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#C8FF00] shrink-0 mt-0.5" />
                <p>Backed by NOVA FORM 2-year hardware replacement warranty.</p>
              </div>
            </div>

            {/* Technical Specs */}
            {product.specs && product.specs.length > 0 && (
              <div className="pt-6 border-t border-white/10">
                <h2 className="font-display text-base font-semibold mb-3">
                  Technical Specifications
                </h2>
                <dl className="divide-y divide-white/10 border border-white/12 rounded-xl bg-[#101419]">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                      <dt className="text-[#A1A8B0]">{spec.label}</dt>
                      <dd className="text-[#F5F7FA] font-mono-tabular text-right">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-20 pt-14 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <h2 className="font-display text-2xl font-bold">Customer Reviews</h2>
            <p className="text-sm text-[#A1A8B0]">
              Verified impressions from NOVA FORM owners around the world.
            </p>

            <form
              onSubmit={handleReviewSubmit}
              className="bg-[#101419] border border-white/12 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold">Write a Review</h3>
              <div>
                <label htmlFor="review-rating" className="block text-xs text-[#A1A8B0] mb-1.5">
                  Rating
                </label>
                <select
                  id="review-rating"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                >
                  <option value={5}>5 Stars — Exceptional</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <div>
                <label htmlFor="review-title" className="block text-xs text-[#A1A8B0] mb-1.5">
                  Headline
                </label>
                <input
                  id="review-title"
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summarize your experience"
                  className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                />
              </div>
              <div>
                <label htmlFor="review-comment" className="block text-xs text-[#A1A8B0] mb-1.5">
                  Comment
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share build quality, acoustics, or daily impressions..."
                  className="w-full px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-xs font-semibold hover:brightness-105 disabled:opacity-50"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="bg-[#101419] border border-white/12 rounded-xl p-8 text-center text-sm text-[#A1A8B0]">
                No reviews recorded yet for this object. Be the first to share your experience.
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-[#151A20] border border-white/12 rounded-xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#F5F7FA]">{rev.authorName}</span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#C8FF00]">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-xs text-[#C8FF00]">
                      {'★'.repeat(rev.rating)}
                    </span>
                  </div>
                  <h4 className="font-medium text-sm text-[#F5F7FA]">{rev.title}</h4>
                  <p className="text-sm text-[#A1A8B0] leading-relaxed">{rev.comment}</p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-20 pt-14 border-t border-white/10">
            <h2 className="font-display text-2xl font-bold mb-8">Related Objects</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} compact />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recentObjects.length > 0 && (
          <section className="mt-16 pt-12 border-t border-white/10">
            <h2 className="font-display text-xl font-bold mb-6">Recently Viewed</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {recentObjects.map((p) => (
                <ProductCard key={p.id} product={p} compact />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
