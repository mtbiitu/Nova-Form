import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { ProductVisual } from '../components/ProductVisual';
import { useStore } from '../context/StoreContext';
import { lookupCouponByCode } from '../services/firestoreService';
import type { Coupon } from '../types/commerce';
import { calculateOrderTotals, isCouponValid } from '../utils/commerce';

export function CartPage() {
  const {
    cart,
    products,
    storeSettings,
    couponCode,
    setCouponCode,
    updateCartQuantity,
    changeCartVariant,
    removeFromCart,
  } = useStore();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState(couponCode || '');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    document.title = 'Shopping Bag — NOVA FORM';
  }, []);

  useEffect(() => {
    if (couponCode) {
      lookupCouponByCode(couponCode).then((c) => {
        if (c) setAppliedCoupon(c);
      });
    }
  }, [couponCode]);

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const totals = calculateOrderTotals({
    items: cart.map((i) => ({ unitPrice: i.price, quantity: i.quantity })),
    deliveryMethod: 'standard',
    coupon: appliedCoupon,
    settings: storeSettings,
  });

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned) {
      setAppliedCoupon(null);
      setCouponCode(null);
      setCouponFeedback(null);
      return;
    }
    const found = await lookupCouponByCode(cleaned);
    const check = isCouponValid(found, subtotal);
    if (!check.valid || !found) {
      setAppliedCoupon(null);
      setCouponCode(null);
      setCouponFeedback({ text: check.reason || 'Invalid coupon code.', ok: false });
      return;
    }
    setAppliedCoupon(found);
    setCouponCode(found.code);
    setCouponFeedback({
      text: `Applied ${found.code} (${found.type === 'percentage' ? `${found.value}% off` : `$${found.value} off`}).`,
      ok: true,
    });
  };

  return (
    <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-8">Shopping Bag</h1>

        {cart.length === 0 ? (
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-12 text-center max-w-xl mx-auto">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#151A20] border border-white/10 flex items-center justify-center text-[#A1A8B0]">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-semibold mb-2">Your bag is currently empty</h2>
            <p className="text-sm text-[#A1A8B0] mb-6">
              Add objects from the NOVA FORM collection to calculate shipping and proceed to checkout.
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              <span>Continue Shopping</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Cart Lines */}
            <div className="lg:col-span-8 space-y-4">
              {cart.map((item) => {
                const fullProd = products.find((p) => p.id === item.productId);
                return (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="bg-[#151A20] border border-white/12 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      className="w-24 h-24 rounded-lg overflow-hidden bg-[#101419] border border-white/10 shrink-0"
                    >
                      <ProductVisual
                        src={item.image}
                        svgKey={item.svgKey}
                        alt={item.name}
                        accentHex={item.colorHex}
                        className="w-full h-full"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-display text-base font-semibold text-[#F5F7FA] hover:text-[#C8FF00]"
                      >
                        {item.name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A8B0]">
                        {fullProd && fullProd.variants.length > 1 ? (
                          <select
                            aria-label={`Variant for ${item.name}`}
                            value={item.variantId}
                            onChange={(e) =>
                              changeCartVariant(item.productId, item.variantId, e.target.value)
                            }
                            className="bg-[#101419] border border-white/15 rounded px-2.5 py-1 text-xs text-[#F5F7FA]"
                          >
                            {fullProd.variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span>{item.variantName}</span>
                        )}
                        <span className="font-mono-tabular">${item.price.toFixed(2)} each</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 self-end sm:self-center">
                      <div className="inline-flex items-center border border-white/15 rounded-full bg-[#101419]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name}`}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.variantId, item.quantity - 1)
                          }
                          className="w-9 h-9 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono-tabular text-sm">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.name}`}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.variantId, item.quantity + 1)
                          }
                          className="w-9 h-9 flex items-center justify-center text-[#A1A8B0] hover:text-[#F5F7FA]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="font-mono-tabular text-base font-semibold w-24 text-right">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.variantId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-2 text-[#A1A8B0] hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2">
                <Link to="/shop" className="text-sm text-[#A1A8B0] hover:text-[#C8FF00]">
                  ← Continue Shopping
                </Link>
              </div>
            </div>

            {/* Summary */}
            <aside className="lg:col-span-4 bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold">Order Summary</h2>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label htmlFor="cart-coupon-input" className="text-xs text-[#A1A8B0] block">
                  Promo Code (try NOVA15 or WELCOME20)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="cart-coupon-input"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="NOVA15"
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] uppercase"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold hover:border-[#C8FF00] hover:text-[#C8FF00] transition"
                  >
                    Apply
                  </button>
                </div>
                {couponFeedback && (
                  <p className={`text-xs ${couponFeedback.ok ? 'text-[#C8FF00]' : 'text-rose-400'}`}>
                    {couponFeedback.text}
                  </p>
                )}
              </form>

              <dl className="space-y-3 pt-4 border-t border-white/10 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#A1A8B0]">Subtotal</dt>
                  <dd className="font-mono-tabular">${totals.subtotal.toFixed(2)}</dd>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-[#C8FF00]">
                    <dt>Discount ({totals.appliedCouponCode})</dt>
                    <dd className="font-mono-tabular">-${totals.discount.toFixed(2)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#A1A8B0]">Estimated Shipping</dt>
                  <dd className="font-mono-tabular">
                    {totals.shippingFee === 0 ? 'Complimentary' : `$${totals.shippingFee.toFixed(2)}`}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A1A8B0]">Estimated Tax ({Math.round(storeSettings.taxRate * 100)}%)</dt>
                  <dd className="font-mono-tabular">${totals.tax.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-white/10 text-base font-bold">
                  <dt>Estimated Total</dt>
                  <dd className="font-mono-tabular text-[#C8FF00]">${totals.total.toFixed(2)}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full py-3.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-105 transition"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
