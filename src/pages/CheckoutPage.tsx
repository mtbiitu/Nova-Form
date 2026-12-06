import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  createPaymentSessionApi,
  placeVerifiedOrderApi,
  verifyPaymentSessionApi,
} from '../services/apiService';
import type { DeliveryMethod, Order, PaymentMethod } from '../types/commerce';
import { validateCheckoutInput } from '../utils/commerce';

interface ServerQuoteResponse {
  items: Array<{
    productId: string;
    name: string;
    slug: string;
    image: string;
    variantId: string;
    variantName: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  deliveryMethod: DeliveryMethod;
  totals: {
    subtotal: number;
    discount: number;
    shippingFee: number;
    tax: number;
    total: number;
    appliedCouponCode: string | null;
    couponMessage?: string;
  };
  quoteSignature: string;
}

export function CheckoutPage() {
  const { user, profile, accountDisabled, signInWithGoogle, resendVerificationEmail, refreshVerificationStatus } = useAuth();
  const { cart, storeSettings, couponCode, setCouponCode, clearCart, refreshCatalog, showToast } = useStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [country, setCountry] = useState('United States');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [street, setStreet] = useState('');

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [providerStatus, setProviderStatus] = useState({ stripeConfigured: false, sslcommerzConfigured: false });

  const [promoInput, setPromoInput] = useState(couponCode || '');
  const [quote, setQuote] = useState<ServerQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [idempotencyKey] = useState(() => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    document.title = 'Checkout — NOVA FORM';
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { paymentProviders?: { stripeConfigured?: boolean; sslcommerzConfigured?: boolean } }) => {
        if (d.paymentProviders) {
          setProviderStatus({
            stripeConfigured: Boolean(d.paymentProviders.stripeConfigured),
            sslcommerzConfigured: Boolean(d.paymentProviders.sslcommerzConfigured),
          });
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (profile) {
      if (!fullName && profile.displayName) setFullName(profile.displayName);
      if (!email && profile.email) setEmail(profile.email);
      if (!phone && profile.phone) setPhone(profile.phone);
      const defAddr = profile.addresses?.find((a) => a.isDefault) || profile.addresses?.[0];
      if (defAddr && !street) {
        setCountry(defAddr.country);
        setState(defAddr.state);
        setCity(defAddr.city);
        setPostalCode(defAddr.postalCode);
        setStreet(defAddr.street);
      }
    } else if (user) {
      if (!fullName && user.displayName) setFullName(user.displayName);
      if (!email && user.email) setEmail(user.email);
    }
  }, [profile, user, fullName, email, phone, street]);

  const fetchServerQuote = async (overrideCoupon?: string) => {
    if (cart.length === 0) return;
    setQuoteLoading(true);
    setErrorMsg('');
    try {
      const token = user ? await user.getIdToken() : undefined;
      const res = await fetch('/api/checkout/quote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          deliveryMethod,
          couponCode: overrideCoupon ?? promoInput,
        }),
      });
      const data = (await res.json()) as ServerQuoteResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to verify checkout pricing.');
        return;
      }
      setQuote(data);
      if (data.totals.appliedCouponCode) {
        setCouponCode(data.totals.appliedCouponCode);
      }
    } catch {
      setErrorMsg('Network error calculating server totals.');
    } finally {
      setQuoteLoading(false);
    }
  };

  useEffect(() => {
    if (step === 5) {
      fetchServerQuote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, deliveryMethod]);

  const validateCurrentStep = (): boolean => {
    setErrorMsg('');
    if (step === 1) {
      if (fullName.trim().length < 2) {
        setErrorMsg('Please enter your full name.');
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg('Please enter a valid email address.');
        return false;
      }
      if (phone.replace(/[^0-9+() -]/g, '').length < 6) {
        setErrorMsg('Please enter a valid phone number.');
        return false;
      }
    }
    if (step === 2) {
      if (!country.trim() || !state.trim() || !city.trim() || !postalCode.trim() || !street.trim()) {
        setErrorMsg('Please complete all shipping address fields.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => (s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : s));
  };

  const handlePlaceOrder = async () => {
    if (!user || !user.emailVerified || accountDisabled) {
      setErrorMsg('Please sign in with a verified, active account to place your order.');
      return;
    }
    if (!quote) {
      await fetchServerQuote();
      return;
    }
    const validation = validateCheckoutInput({
      fullName,
      email,
      phone,
      country,
      state,
      city,
      postalCode,
      street,
      deliveryMethod,
      paymentMethod,
    });
    if (!validation.valid) {
      setErrorMsg(Object.values(validation.errors)[0] || 'Check form fields.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const sessionJson = await createPaymentSessionApi({
        quoteSignature: quote.quoteSignature,
        idempotencyKey,
        paymentMethod,
        customer: { fullName, email, phone },
        shippingAddress: { country, state, city, postalCode, street },
      });

      if (sessionJson.duplicate && sessionJson.order) {
        setConfirmedOrder(sessionJson.order);
        clearCart();
        setStep(6);
        return;
      }

      if (sessionJson.gatewayUrl) {
        window.location.assign(sessionJson.gatewayUrl);
        return;
      }

      if (!sessionJson.verificationToken || !sessionJson.orderNumber) {
        setErrorMsg('Payment authorization session could not be initialized.');
        return;
      }

      const verifyJson = await verifyPaymentSessionApi(sessionJson.verificationToken);
      if (!verifyJson.verified) {
        setErrorMsg('Payment verification was not completed.');
        return;
      }

      const { order: finalOrder } = await placeVerifiedOrderApi({
        quoteSignature: quote.quoteSignature,
        verificationToken: sessionJson.verificationToken,
        idempotencyKey,
        paymentMethod,
        customer: { fullName, email, phone },
        shippingAddress: { country, state, city, postalCode, street },
      });

      setConfirmedOrder(finalOrder);
      clearCart();
      await refreshCatalog();
      setStep(6);
      showToast(`Order ${finalOrder.orderNumber} confirmed.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0 && step !== 6) {
    return (
      <div className="min-h-[70vh] bg-[#07090B] text-[#F5F7FA] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display text-2xl font-bold mb-2">No items in checkout</h1>
        <p className="text-sm text-[#A1A8B0] mb-6">Add objects to your shopping bag first.</p>
        <Link to="/shop" className="px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold">
          Explore Shop
        </Link>
      </div>
    );
  }

  const STEP_LABELS = ['Customer', 'Shipping', 'Delivery', 'Payment', 'Review', 'Confirmed'];

  return (
    <div className="min-h-[85vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        {/* Progress Header */}
        <div className="mb-10">
          <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-2">
            Encrypted Server-Verified Checkout
          </p>
          <h1 className="font-display text-3xl font-bold mb-6">
            {step === 6 ? 'Order Confirmed' : 'Complete Your Order'}
          </h1>

          <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {STEP_LABELS.map((label, idx) => {
              const sNum = idx + 1;
              const active = step === sNum;
              const done = step > sNum;
              return (
                <li
                  key={label}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                    active
                      ? 'border-[#C8FF00] bg-[#151A20] text-[#F5F7FA]'
                      : done
                        ? 'border-[#C8FF00]/40 bg-[#101419] text-[#C8FF00]'
                        : 'border-white/10 bg-[#101419] text-[#A1A8B0]'
                  }`}
                >
                  <span className="font-mono-tabular">{sNum}.</span>
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-400/40 text-sm text-rose-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Step 6: Order Confirmation */}
        {step === 6 && confirmedOrder ? (
          <div className="bg-[#101419] border border-[#C8FF00]/40 rounded-2xl p-6 sm:p-10 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-[#C8FF00]/15 text-[#C8FF00] flex items-center justify-center shrink-0">
                <PackageCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-[#C8FF00] font-semibold uppercase tracking-wider">
                  Order Received
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                  Order {confirmedOrder.orderNumber}
                </h2>
                <p className="text-sm text-[#A1A8B0] mt-1">
                  Payment status: <strong className="text-[#F5F7FA]">{confirmedOrder.paymentStatus}</strong> · Estimated delivery:{' '}
                  {confirmedOrder.deliveryMethod === 'express' ? '2–3 business days' : '5–7 business days'}.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/10 text-sm">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A8B0] mb-2">
                  Shipping To
                </h3>
                <p className="font-medium text-[#F5F7FA]">{confirmedOrder.customer.fullName}</p>
                <p className="text-[#A1A8B0]">{confirmedOrder.shippingAddress.street}</p>
                <p className="text-[#A1A8B0]">
                  {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state}{' '}
                  {confirmedOrder.shippingAddress.postalCode}
                </p>
                <p className="text-[#A1A8B0]">{confirmedOrder.shippingAddress.country}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A8B0] mb-2">
                  Server-Verified Totals
                </h3>
                <dl className="space-y-1.5">
                  <div className="flex justify-between">
                    <dt className="text-[#A1A8B0]">Subtotal</dt>
                    <dd className="font-mono-tabular">${confirmedOrder.subtotal.toFixed(2)}</dd>
                  </div>
                  {confirmedOrder.discount > 0 && (
                    <div className="flex justify-between text-[#C8FF00]">
                      <dt>Discount</dt>
                      <dd className="font-mono-tabular">-${confirmedOrder.discount.toFixed(2)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-[#A1A8B0]">Shipping</dt>
                    <dd className="font-mono-tabular">${confirmedOrder.shippingFee.toFixed(2)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#A1A8B0]">Tax</dt>
                    <dd className="font-mono-tabular">${confirmedOrder.tax.toFixed(2)}</dd>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-white/10 font-bold text-[#C8FF00]">
                    <dt>Total</dt>
                    <dd className="font-mono-tabular">${confirmedOrder.total.toFixed(2)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/shop"
                className="px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
              >
                Continue Shopping
              </Link>
              {user && (
                <Link
                  to="/account"
                  className="px-6 py-3 rounded-full border border-white/20 text-sm font-medium text-[#F5F7FA]"
                >
                  View My Orders
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 sm:p-8">
            {/* Step 1: Customer Information */}
            {step === 1 && (
              <div className="space-y-5 max-w-xl">
                <h2 className="font-display text-xl font-semibold">Step 1: Customer Information</h2>
                <div>
                  <label htmlFor="chk-name" className="block text-xs text-[#A1A8B0] mb-1.5">Full Name</label>
                  <input
                    id="chk-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aria Mercer"
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
                  />
                </div>
                <div>
                  <label htmlFor="chk-email" className="block text-xs text-[#A1A8B0] mb-1.5">Email Address</label>
                  <input
                    id="chk-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aria@studio.com"
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
                  />
                </div>
                <div>
                  <label htmlFor="chk-phone" className="block text-xs text-[#A1A8B0] mb-1.5">Phone Number</label>
                  <input
                    id="chk-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 415 555 0192"
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
                  />
                </div>
              </div>
            )}

            {/* Step 2: Shipping Address */}
            {step === 2 && (
              <div className="space-y-5 max-w-2xl">
                <h2 className="font-display text-xl font-semibold">Step 2: Shipping Address</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="chk-country" className="block text-xs text-[#A1A8B0] mb-1.5">Country</label>
                    <input
                      id="chk-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-state" className="block text-xs text-[#A1A8B0] mb-1.5">State / Region</label>
                    <input
                      id="chk-state"
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="California"
                      className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-city" className="block text-xs text-[#A1A8B0] mb-1.5">City</label>
                    <input
                      id="chk-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="San Francisco"
                      className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-postal" className="block text-xs text-[#A1A8B0] mb-1.5">Postal Code</label>
                    <input
                      id="chk-postal"
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="94107"
                      className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="chk-street" className="block text-xs text-[#A1A8B0] mb-1.5">Street Address</label>
                  <input
                    id="chk-street"
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="450 Howard Street, Suite 300"
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Delivery Method */}
            {step === 3 && (
              <div className="space-y-4 max-w-xl">
                <h2 className="font-display text-xl font-semibold">Step 3: Delivery Method</h2>
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('standard')}
                  className={`w-full p-5 rounded-xl border text-left flex items-center justify-between transition ${
                    deliveryMethod === 'standard'
                      ? 'border-[#C8FF00] bg-[#151A20]'
                      : 'border-white/15 bg-[#07090B]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Truck className="w-5 h-5 text-[#C8FF00] mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm">Standard Tracked Courier (5–7 Days)</p>
                      <p className="text-xs text-[#A1A8B0] mt-0.5">
                        Free on orders over ${storeSettings.freeShippingThreshold}.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold">
                    ${storeSettings.standardShippingFee.toFixed(2)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMethod('express')}
                  className={`w-full p-5 rounded-xl border text-left flex items-center justify-between transition ${
                    deliveryMethod === 'express'
                      ? 'border-[#C8FF00] bg-[#151A20]'
                      : 'border-white/15 bg-[#07090B]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Truck className="w-5 h-5 text-[#C8FF00] mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm">Express Priority Air (2–3 Days)</p>
                      <p className="text-xs text-[#A1A8B0] mt-0.5">
                        Insured air dispatch with signature confirmation.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold">
                    ${storeSettings.expressShippingFee.toFixed(2)}
                  </span>
                </button>
              </div>
            )}

            {/* Step 4: Payment Method */}
            {step === 4 && (
              <div className="space-y-4 max-w-2xl">
                <h2 className="font-display text-xl font-semibold">Step 4: Payment Method</h2>
                <p className="text-xs text-[#A1A8B0]">
                  No raw card details are collected or stored on NOVA FORM servers. Online payment gateways operate only when server credentials are configured.
                </p>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between ${
                      paymentMethod === 'cod' ? 'border-[#C8FF00] bg-[#151A20]' : 'border-white/15 bg-[#07090B]'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">Cash on Delivery (COD)</p>
                      <p className="text-xs text-[#A1A8B0]">
                        Pay upon physical courier delivery. Recorded with status &ldquo;COD Pending&rdquo;.
                      </p>
                    </div>
                    <span className="text-xs text-[#C8FF00] font-medium">Active</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('stripe')}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between ${
                      paymentMethod === 'stripe' ? 'border-[#C8FF00] bg-[#151A20]' : 'border-white/15 bg-[#07090B]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <CreditCard className="w-4 h-4 text-[#A1A8B0] mt-1" />
                      <div>
                        <p className="font-semibold text-sm">Stripe Card Checkout</p>
                        <p className="text-xs text-[#A1A8B0]">
                          {providerStatus.stripeConfigured
                            ? 'Live server-side Stripe PaymentIntents enabled.'
                            : 'Awaiting STRIPE_SECRET_KEY in server environment variables.'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-[#A1A8B0]">
                      {providerStatus.stripeConfigured ? 'Live' : 'Unconfigured'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('sslcommerz')}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between ${
                      paymentMethod === 'sslcommerz' ? 'border-[#C8FF00] bg-[#151A20]' : 'border-white/15 bg-[#07090B]'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">SSLCommerz Gateway</p>
                      <p className="text-xs text-[#A1A8B0]">
                        {providerStatus.sslcommerzConfigured
                          ? 'Server-side SSLCommerz session initialized.'
                          : 'Awaiting SSLCOMMERZ_STORE_ID & SSLCOMMERZ_STORE_PASS in server env.'}
                      </p>
                    </div>
                    <span className="text-xs text-[#A1A8B0]">
                      {providerStatus.sslcommerzConfigured ? 'Configured' : 'Unconfigured'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: Order Review */}
            {step === 5 && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-semibold">Step 5: Review & Confirm</h2>
                  <div className="flex items-center gap-2 text-xs text-[#C8FF00]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Totals & inventory verified on server</span>
                  </div>
                </div>

                {quoteLoading || !quote ? (
                  <div className="py-10 text-center text-sm text-[#A1A8B0]">
                    Verifying inventory and calculating server totals...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-7 space-y-3">
                      {quote.items.map((it) => (
                        <div
                          key={`${it.productId}-${it.variantId}`}
                          className="p-4 rounded-xl bg-[#07090B] border border-white/10 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-medium text-sm">{it.name}</p>
                            <p className="text-xs text-[#A1A8B0]">
                              {it.variantName} · Qty {it.quantity} × ${it.unitPrice.toFixed(2)}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold">
                            ${it.lineTotal.toFixed(2)}
                          </span>
                        </div>
                      ))}

                      <div className="pt-2 flex gap-2">
                        <label htmlFor="chk-promo" className="sr-only">Coupon code</label>
                        <input
                          id="chk-promo"
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value)}
                          placeholder="Promo code (e.g. NOVA15)"
                          className="flex-1 px-4 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm uppercase"
                        />
                        <button
                          type="button"
                          onClick={() => fetchServerQuote(promoInput)}
                          className="px-5 py-2.5 rounded-xl border border-white/20 text-xs font-semibold hover:border-[#C8FF00]"
                        >
                          Apply
                        </button>
                      </div>
                      {quote.totals.couponMessage && (
                        <p className="text-xs text-rose-400">{quote.totals.couponMessage}</p>
                      )}
                    </div>

                    <div className="lg:col-span-5 bg-[#07090B] border border-white/12 rounded-xl p-5 space-y-4">
                      <dl className="space-y-2.5 text-sm">
                        <div className="flex justify-between">
                          <dt className="text-[#A1A8B0]">Subtotal</dt>
                          <dd className="font-mono-tabular">${quote.totals.subtotal.toFixed(2)}</dd>
                        </div>
                        {quote.totals.discount > 0 && (
                          <div className="flex justify-between text-[#C8FF00]">
                            <dt>Discount ({quote.totals.appliedCouponCode})</dt>
                            <dd className="font-mono-tabular">-${quote.totals.discount.toFixed(2)}</dd>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <dt className="text-[#A1A8B0]">Shipping ({deliveryMethod})</dt>
                          <dd className="font-mono-tabular">
                            {quote.totals.shippingFee === 0 ? 'Free' : `$${quote.totals.shippingFee.toFixed(2)}`}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#A1A8B0]">Tax</dt>
                          <dd className="font-mono-tabular">${quote.totals.tax.toFixed(2)}</dd>
                        </div>
                        <div className="flex justify-between pt-3 border-t border-white/10 text-base font-bold text-[#C8FF00]">
                          <dt>Final Total</dt>
                          <dd className="font-mono-tabular">${quote.totals.total.toFixed(2)}</dd>
                        </div>
                      </dl>

                      {(!user || !user.emailVerified || accountDisabled) && (
                        <div className="p-4 rounded-xl bg-[#151A20] border border-amber-400/40 space-y-3 text-xs">
                          {accountDisabled ? (
                            <p className="text-rose-300">
                              This customer account has been disabled. Contact support to restore order privileges.
                            </p>
                          ) : !user ? (
                            <>
                              <p className="text-[#F5F7FA] font-medium">
                                Sign in to complete your verified order &amp; sync order tracking.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await signInWithGoogle();
                                    } catch (err) {
                                      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
                                    }
                                  }}
                                  className="px-4 py-2 rounded-full bg-[#F5F7FA] text-[#07090B] font-semibold"
                                >
                                  Continue with Google
                                </button>
                                <Link
                                  to="/auth/signin"
                                  className="px-4 py-2 rounded-full border border-white/20 text-[#F5F7FA]"
                                >
                                  Sign In / Register
                                </Link>
                              </div>
                            </>
                          ) : (
                            <>
                              <p className="text-amber-200 font-medium">
                                Verify your email ({user.email}) before placing an order.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await refreshVerificationStatus();
                                    showToast(ok ? 'Email verified!' : 'Still waiting for email verification.', ok ? 'success' : 'info');
                                  }}
                                  className="px-3.5 py-1.5 rounded-full bg-[#C8FF00] text-[#07090B] font-semibold"
                                >
                                  Refresh Verification Status
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await resendVerificationEmail();
                                      showToast('Verification email sent.');
                                    } catch (err) {
                                      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend.');
                                    }
                                  }}
                                  className="px-3.5 py-1.5 rounded-full border border-white/20 text-[#F5F7FA]"
                                >
                                  Resend Email
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={submitting || !user || !user.emailVerified || accountDisabled}
                        onClick={handlePlaceOrder}
                        className="w-full py-3.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-50"
                      >
                        <Lock className="w-4 h-4" />
                        <span>{submitting ? 'Confirming Order...' : 'Place Order'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step Navigation */}
            <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4 | 5) : s))}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/15 text-sm text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-30"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              {step < 5 && (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
