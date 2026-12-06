import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';

export function WishlistPage() {
  const { products, wishlist, toggleWishlist, moveWishlistToCart } = useStore();

  useEffect(() => {
    document.title = 'Wishlist — NOVA FORM';
  }, []);

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <div className="flex items-end justify-between gap-4 pb-8 border-b border-white/12 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">Saved Objects</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">Wishlist ({savedProducts.length})</h1>
          </div>
          <Link to="/shop" className="text-sm text-[#A1A8B0] hover:text-[#C8FF00]">
            Explore Collection →
          </Link>
        </div>

        {savedProducts.length === 0 ? (
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-12 text-center max-w-xl mx-auto">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#151A20] border border-white/10 flex items-center justify-center text-[#A1A8B0]">
              <Heart className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-semibold mb-2">No saved objects yet</h2>
            <p className="text-sm text-[#A1A8B0] mb-6">
              Save your preferred NOVA FORM pieces here. Guest wishlists automatically merge when you sign in.
            </p>
            <Link
              to="/shop"
              className="inline-flex px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              Browse Shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {savedProducts.map((product) => (
              <article
                key={product.id}
                className="bg-[#151A20] border border-white/12 rounded-xl overflow-hidden flex flex-col"
              >
                <Link to={`/product/${product.slug}`} className="aspect-[4/3] w-full block">
                  <ProductVisual
                    src={product.images[0]}
                    svgKey={product.svgKey}
                    alt={product.name}
                    className="w-full h-full"
                  />
                </Link>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-[#A1A8B0]">{product.categoryName}</p>
                    <Link
                      to={`/product/${product.slug}`}
                      className="font-display text-base font-semibold text-[#F5F7FA] hover:text-[#C8FF00] block mt-1"
                    >
                      {product.name}
                    </Link>
                    <p className="font-mono-tabular text-sm text-[#C8FF00] mt-1">
                      ${product.price.toFixed(2)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => moveWishlistToCart(product)}
                      className="flex-1 py-2.5 px-3 rounded-full bg-[#C8FF00] text-[#07090B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-40"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Move to Bag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#A1A8B0] hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
