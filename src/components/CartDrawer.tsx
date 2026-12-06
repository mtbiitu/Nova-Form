import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from './ProductVisual';

export function CartDrawer() {
  const {
    cart,
    products,
    storeSettings,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    changeCartVariant,
    removeFromCart,
  } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isCartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCartOpen, setIsCartOpen]);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const freeThreshold = storeSettings.freeShippingThreshold;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const progressPct = Math.min(100, (subtotal / Math.max(1, freeThreshold)) * 100);

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative z-10 w-full max-w-md bg-[#0D1116] border-l border-white/15 h-full flex flex-col"
          >
            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#C8FF00]" />
                <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
                  Shopping Bag ({cart.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="Close shopping bag"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            {cart.length > 0 && (
              <div className="px-6 py-3 bg-[#101419] border-b border-white/10">
                <p className="text-xs text-[#A1A8B0] mb-2">
                  {remainingForFree === 0
                    ? 'Complimentary global standard shipping unlocked.'
                    : `Add $${remainingForFree.toFixed(2)} more for complimentary standard shipping.`}
                </p>
                <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C8FF00] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-14 h-14 rounded-full bg-[#151A20] border border-white/10 flex items-center justify-center text-[#A1A8B0] mb-4">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <p className="font-display text-base font-medium text-[#F5F7FA] mb-1">
                    Your bag is empty
                  </p>
                  <p className="text-sm text-[#A1A8B0] mb-6 max-w-xs">
                    Explore considered audio, wearables, and architectural lighting objects.
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setIsCartOpen(false)}
                    className="px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105 transition"
                  >
                    Explore Shop
                  </Link>
                </div>
              ) : (
                cart.map((item) => {
                  const fullProd = products.find((p) => p.id === item.productId);
                  return (
                    <div
                      key={`${item.productId}-${item.variantId}`}
                      className="flex gap-4 pb-5 border-b border-white/10 last:border-b-0"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="w-20 h-20 rounded-lg overflow-hidden bg-[#151A20] border border-white/10 shrink-0"
                      >
                        <ProductVisual
                          src={item.image}
                          svgKey={item.svgKey}
                          alt={item.name}
                          accentHex={item.colorHex}
                          className="w-full h-full"
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/product/${item.slug}`}
                            onClick={() => setIsCartOpen(false)}
                            className="font-medium text-sm text-[#F5F7FA] hover:text-[#C8FF00] truncate"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            aria-label={`Remove ${item.name} from bag`}
                            className="text-[#A1A8B0] hover:text-rose-400 transition p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {fullProd && fullProd.variants.length > 1 ? (
                          <select
                            aria-label={`Change variant for ${item.name}`}
                            value={item.variantId}
                            onChange={(e) =>
                              changeCartVariant(item.productId, item.variantId, e.target.value)
                            }
                            className="mt-1 bg-[#151A20] border border-white/15 rounded text-xs text-[#A1A8B0] px-2 py-1 focus:outline-none focus:border-[#C8FF00]"
                          >
                            {fullProd.variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-xs text-[#A1A8B0] mt-0.5">{item.variantName}</p>
                        )}

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center border border-white/15 rounded-full bg-[#151A20]">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.name}`}
                              onClick={() =>
                                updateCartQuantity(item.productId, item.variantId, item.quantity - 1)
                              }
                              className="w-8 h-8 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-mono-tabular text-[#F5F7FA]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.name}`}
                              onClick={() =>
                                updateCartQuantity(item.productId, item.variantId, item.quantity + 1)
                              }
                              className="w-8 h-8 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="font-mono-tabular text-sm font-semibold text-[#F5F7FA]">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Actions */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-white/10 bg-[#101419] space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#A1A8B0]">Estimated Subtotal</span>
                  <span className="font-mono-tabular text-lg font-semibold text-[#C8FF00]">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
                <p className="text-xs text-[#A1A8B0]">
                  Taxes, coupons, and final shipping are verified server-side at checkout.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={() => setIsCartOpen(false)}
                    className="py-3 px-4 rounded-full border border-white/20 text-center text-sm font-medium text-[#F5F7FA] hover:border-white/40 transition"
                  >
                    View Bag
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="py-3 px-4 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-105 transition"
                  >
                    <span>Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
