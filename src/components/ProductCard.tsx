import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/commerce';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0]?.id || 'default');

  const isWishlisted = wishlist.includes(product.id);
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const effectiveStock = Math.min(
    product.stock,
    selectedVariant ? selectedVariant.stock : product.stock
  );

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const badgeText =
    effectiveStock <= 0
      ? 'Sold Out'
      : product.badge
        ? product.badge
        : discountPct > 0
          ? `-${discountPct}%`
          : null;

  return (
    <article className="group relative flex flex-col bg-[#151A20] border border-white/12 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25">
      {/* Visual Stage */}
      <div className="relative aspect-[4/3] w-full bg-[#101419] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <ProductVisual
            src={product.images[0]}
            svgKey={product.svgKey}
            alt={product.name}
            accentHex={selectedVariant?.colorHex}
            className="w-full h-full"
          />
        </Link>

        {/* Wishlist Action */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-3 left-3 w-9 h-9 rounded-full flex items-center justify-center border transition ${
            isWishlisted
              ? 'bg-[#C8FF00] border-[#C8FF00] text-[#07090B]'
              : 'bg-[#07090B]/70 border-white/15 text-[#F5F7FA] hover:border-white/40'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Single Restrained Status Tag */}
        {badgeText && (
          <span
            className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
              effectiveStock <= 0
                ? 'bg-[#101419]/90 text-[#A1A8B0] border border-white/15'
                : badgeText === 'New' || badgeText.startsWith('-')
                  ? 'bg-[#C8FF00] text-[#07090B]'
                  : badgeText === 'Hot'
                    ? 'bg-amber-400 text-[#07090B]'
                    : 'bg-sky-300 text-[#07090B]'
            }`}
          >
            {badgeText}
          </span>
        )}
      </div>

      {/* Product Metadata & Actions */}
      <div className={`flex-1 flex flex-col justify-between ${compact ? 'p-4' : 'p-5'}`}>
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#A1A8B0] mb-1.5">
            <span>{product.categoryName}</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular">
              <Star className="w-3 h-3 text-[#C8FF00] fill-[#C8FF00]" />
              {product.rating.toFixed(1)}
            </span>
          </div>
          <Link
            to={`/product/${product.slug}`}
            className="block font-display text-base font-semibold text-[#F5F7FA] hover:text-[#C8FF00] transition-colors truncate"
          >
            {product.name}
          </Link>

          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-sm font-semibold text-[#C8FF00]">
              ${product.price.toFixed(2)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="font-mono-tabular text-xs text-[#A1A8B0] line-through">
                ${product.compareAtPrice.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
          {/* Color Variant Swatches */}
          <div className="flex items-center gap-2" role="group" aria-label={`Color options for ${product.name}`}>
            {product.variants.slice(0, 4).map((variant) => {
              const selected = variant.id === selectedVariant?.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  aria-label={`Select ${variant.name} for ${product.name}`}
                  title={variant.name}
                  className={`w-4 h-4 rounded-full transition-transform ${
                    selected ? 'ring-2 ring-[#C8FF00] ring-offset-2 ring-offset-[#151A20] scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: variant.colorHex }}
                />
              );
            })}
          </div>

          {/* Quick Add Button */}
          <button
            type="button"
            disabled={effectiveStock <= 0}
            onClick={() => addToCart(product, selectedVariant?.id, 1, true)}
            aria-label={`Quick add ${product.name} to cart`}
            className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-[#F5F7FA] hover:bg-[#C8FF00] hover:border-[#C8FF00] hover:text-[#07090B] disabled:opacity-35 disabled:cursor-not-allowed transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
