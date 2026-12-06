import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Heart,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { ProductVisual } from '../components/ProductVisual';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { cancelPendingOrderApi } from '../services/apiService';
import { fetchCustomerOrders } from '../services/firestoreService';
import type { Address, Order } from '../types/commerce';

type AccountTab = 'overview' | 'orders' | 'wishlist' | 'profile' | 'addresses' | 'security';

export function AccountPage() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    accountDisabled,
    resendVerificationEmail,
    refreshVerificationStatus,
    saveProfileDetails,
    changeUserPassword,
    logout,
  } = useAuth();
  const { products, wishlist, moveWishlistToCart, toggleWishlist, showToast } = useStore();

  const [tab, setTab] = useState<AccountTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newAddress, setNewAddress] = useState<Omit<Address, 'id'>>({
    label: 'Home',
    fullName: '',
    phone: '',
    country: 'United States',
    state: '',
    city: '',
    postalCode: '',
    street: '',
    isDefault: false,
  });

  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [passMsg, setPassMsg] = useState('');

  useEffect(() => {
    document.title = 'My Account — NOVA FORM';
  }, []);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || accountDisabled) return;
    setOrdersLoading(true);
    fetchCustomerOrders(user.uid)
      .then(setOrders)
      .catch(() => undefined)
      .finally(() => setOrdersLoading(false));
  }, [authReady, user, accountDisabled]);

  if (!authReady) {
    return (
      <div className="min-h-[70vh] bg-[#07090B] text-[#A1A8B0] flex items-center justify-center">
        Loading account...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth/signin" replace />;
  }

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const isPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfileDetails({
        displayName: displayName.trim() || 'Nova Member',
        phone: phone.trim(),
        addresses: profile?.addresses ?? [],
      });
      showToast('Personal information saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.street.trim() || !newAddress.city.trim() || !newAddress.country.trim()) {
      showToast('Complete required address fields.', 'error');
      return;
    }
    const existing = profile?.addresses ?? [];
    if (existing.length >= 5) {
      showToast('Maximum 5 saved addresses allowed.', 'error');
      return;
    }
    const created: Address = { ...newAddress, id: `addr_${Date.now()}` };
    const updated: Address[] = created.isDefault
      ? [...existing.map((a) => ({ ...a, isDefault: false })), created]
      : [...existing, created];
    try {
      await saveProfileDetails({
        displayName: profile?.displayName || user.displayName || 'Nova Member',
        phone: profile?.phone || '',
        addresses: updated,
      });
      setNewAddress({
        label: 'Studio',
        fullName: '',
        phone: '',
        country: 'United States',
        state: '',
        city: '',
        postalCode: '',
        street: '',
        isDefault: false,
      });
      showToast('Shipping address saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.', 'error');
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    const updated = (profile?.addresses ?? []).filter((a) => a.id !== addrId);
    try {
      await saveProfileDetails({
        displayName: profile?.displayName || user.displayName || 'Nova Member',
        phone: profile?.phone || '',
        addresses: updated,
      });
      showToast('Address removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove address.', 'error');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await cancelPendingOrderApi(orderId);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, orderStatus: 'Cancelled' } : o))
      );
      if (selectedOrder?.id === orderId) {
        setSelectedOrder({ ...selectedOrder, orderStatus: 'Cancelled' });
      }
      showToast('Order cancelled.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel order.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg('');
    if (nextPass.length < 6) {
      setPassMsg('New password must be at least 6 characters.');
      return;
    }
    try {
      await changeUserPassword(currPass, nextPass);
      setCurrPass('');
      setNextPass('');
      setPassMsg('Password updated successfully.');
    } catch (err) {
      setPassMsg(err instanceof Error ? err.message : 'Could not update password.');
    }
  };

  const NAV_ITEMS: Array<{ id: AccountTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'orders', label: 'My Orders', icon: <Package className="w-4 h-4" /> },
    { id: 'wishlist', label: 'Wishlist', icon: <Heart className="w-4 h-4" /> },
    { id: 'profile', label: 'Personal Info', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'addresses', label: 'Saved Addresses', icon: <MapPin className="w-4 h-4" /> },
    { id: 'security', label: 'Change Password', icon: <KeyRound className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-[80vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        {accountDisabled && (
          <div className="mb-8 p-4 rounded-xl bg-rose-500/10 border border-rose-400/40 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-rose-200">Account Disabled</p>
              <p className="text-[#A1A8B0]">
                This customer account has been disabled by an administrator. Protected actions such as checkout and profile updates are restricted.
              </p>
            </div>
          </div>
        )}

        {!user.emailVerified && (
          <div className="mb-8 p-4 rounded-xl bg-amber-500/10 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <p className="font-semibold text-amber-200">Email verification required for synced data</p>
                <p className="text-[#A1A8B0]">
                  Check your inbox ({user.email}) or sign in with Google for instant verification.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const verified = await refreshVerificationStatus();
                    if (verified) {
                      showToast('Email verified. Account sync enabled.');
                    } else {
                      showToast('Verification not detected yet. Check your inbox.', 'info');
                    }
                  } catch {
                    showToast('Could not refresh verification status.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-full border border-amber-300/60 text-amber-200 text-xs font-semibold"
              >
                Refresh Status
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await resendVerificationEmail();
                    showToast('Verification email resent.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to send.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-full bg-amber-300 text-[#07090B] text-xs font-semibold"
              >
                Resend Verification
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-white/12 mb-8">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-1">
              Customer Workspace
            </p>
            <h1 className="font-display text-3xl font-bold">
              Welcome, {profile?.displayName || user.displayName || user.email}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#C8FF00]/50 text-[#C8FF00] text-xs font-semibold hover:bg-[#C8FF00]/10"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Console</span>
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/20 text-xs font-medium text-[#A1A8B0] hover:text-[#F5F7FA]"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 bg-[#101419] border border-white/12 rounded-2xl p-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSelectedOrder(null);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                  tab === item.id
                    ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                    : 'text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/5'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </aside>

          {/* Content Pane */}
          <div className="lg:col-span-9 space-y-6">
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#151A20] border border-white/12 rounded-xl p-5">
                    <p className="text-xs text-[#A1A8B0]">Total Orders</p>
                    <p className="font-mono-tabular text-2xl font-bold text-[#C8FF00] mt-1">
                      {orders.length}
                    </p>
                  </div>
                  <div className="bg-[#151A20] border border-white/12 rounded-xl p-5">
                    <p className="text-xs text-[#A1A8B0]">Saved Wishlist</p>
                    <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA] mt-1">
                      {savedProducts.length}
                    </p>
                  </div>
                  <div className="bg-[#151A20] border border-white/12 rounded-xl p-5">
                    <p className="text-xs text-[#A1A8B0]">Saved Addresses</p>
                    <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA] mt-1">
                      {profile?.addresses?.length ?? 0}
                    </p>
                  </div>
                </div>

                <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs text-[#C8FF00] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="text-sm text-[#A1A8B0]">
                      No orders placed under this account yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {orders.slice(0, 3).map((ord) => (
                        <div
                          key={ord.id}
                          className="p-4 rounded-xl bg-[#151A20] border border-white/10 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-mono-tabular text-sm font-semibold">{ord.orderNumber}</p>
                            <p className="text-xs text-[#A1A8B0]">
                              {ord.items.length} item(s) · {ord.orderStatus} · {ord.paymentStatus}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono-tabular text-sm font-bold text-[#C8FF00]">
                              ${ord.total.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTab('orders');
                                setSelectedOrder(ord);
                              }}
                              className="text-xs text-[#F5F7FA] underline"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-5">
                {selectedOrder ? (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(null)}
                        className="text-xs text-[#C8FF00] hover:underline"
                      >
                        ← Back to My Orders
                      </button>
                      {selectedOrder.orderStatus === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(selectedOrder.id)}
                          className="px-4 py-1.5 rounded-full border border-rose-400/50 text-xs text-rose-300 hover:bg-rose-500/10"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                      <div>
                        <h2 className="font-mono-tabular text-xl font-bold">{selectedOrder.orderNumber}</h2>
                        <p className="text-xs text-[#A1A8B0] mt-1">
                          Status: {selectedOrder.orderStatus} · Payment: {selectedOrder.paymentStatus}
                          {selectedOrder.trackingNumber && ` · Tracking: ${selectedOrder.trackingNumber}`}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-xl font-bold text-[#C8FF00]">
                        ${selectedOrder.total.toFixed(2)}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {selectedOrder.items.map((it, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-[#151A20] flex justify-between text-sm">
                          <span>
                            {it.name} ({it.variantName}) × {it.quantity}
                          </span>
                          <span className="font-mono-tabular">${it.lineTotal.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs text-[#A1A8B0] pt-2 border-t border-white/10">
                      Shipping to: {selectedOrder.customer.fullName}, {selectedOrder.shippingAddress.street},{' '}
                      {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.country}
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="font-display text-xl font-semibold">My Orders</h2>
                    {ordersLoading ? (
                      <p className="text-sm text-[#A1A8B0]">Loading your orders...</p>
                    ) : orders.length === 0 ? (
                      <div className="py-10 text-center space-y-4">
                        <p className="text-sm text-[#A1A8B0]">You haven&apos;t placed any orders yet.</p>
                        <Link
                          to="/shop"
                          className="inline-flex px-5 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-xs font-semibold"
                        >
                          Shop Objects
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-4 rounded-xl bg-[#151A20] border border-white/10 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div>
                              <p className="font-mono-tabular text-sm font-semibold">{ord.orderNumber}</p>
                              <p className="text-xs text-[#A1A8B0] mt-0.5">
                                {ord.items.length} item(s) · {ord.orderStatus} · {ord.paymentStatus}
                              </p>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="font-mono-tabular text-sm font-bold text-[#C8FF00]">
                                ${ord.total.toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(ord)}
                                className="px-4 py-1.5 rounded-full border border-white/20 text-xs hover:border-[#C8FF00]"
                              >
                                Order Details
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === 'wishlist' && (
              <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-5">
                <h2 className="font-display text-xl font-semibold">Saved Wishlist</h2>
                {savedProducts.length === 0 ? (
                  <p className="text-sm text-[#A1A8B0]">No saved objects in your wishlist.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {savedProducts.map((prod) => (
                      <div
                        key={prod.id}
                        className="p-4 rounded-xl bg-[#151A20] border border-white/10 flex items-center gap-4"
                      >
                        <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                          <ProductVisual src={prod.images[0]} svgKey={prod.svgKey} alt={prod.name} className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{prod.name}</p>
                          <p className="font-mono-tabular text-xs text-[#C8FF00]">${prod.price.toFixed(2)}</p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => moveWishlistToCart(prod)}
                              className="px-3 py-1 rounded-full bg-[#C8FF00] text-[#07090B] text-[11px] font-semibold"
                            >
                              Move to Bag
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(prod.id)}
                              className="px-3 py-1 rounded-full border border-white/15 text-[11px] text-[#A1A8B0]"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'profile' && (
              <form
                onSubmit={handleSaveProfile}
                className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-5 max-w-xl"
              >
                <h2 className="font-display text-xl font-semibold">Personal Information</h2>
                <div>
                  <label className="block text-xs text-[#A1A8B0] mb-1.5">Email</label>
                  <input
                    type="text"
                    disabled
                    value={user.email || ''}
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B]/60 border border-white/10 text-sm text-[#A1A8B0]"
                  />
                </div>
                <div>
                  <label htmlFor="acc-name" className="block text-xs text-[#A1A8B0] mb-1.5">Full Name</label>
                  <input
                    id="acc-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                  />
                </div>
                <div>
                  <label htmlFor="acc-phone" className="block text-xs text-[#A1A8B0] mb-1.5">Phone Number</label>
                  <input
                    id="acc-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            )}

            {tab === 'addresses' && (
              <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-6">
                <h2 className="font-display text-xl font-semibold">Saved Addresses</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(profile?.addresses ?? []).map((addr) => (
                    <div key={addr.id} className="p-4 rounded-xl bg-[#151A20] border border-white/10 flex justify-between gap-3">
                      <div className="text-xs space-y-1">
                        <p className="font-semibold text-sm text-[#F5F7FA]">
                          {addr.label} {addr.isDefault ? '· Default' : ''}
                        </p>
                        <p className="text-[#A1A8B0]">{addr.street}</p>
                        <p className="text-[#A1A8B0]">
                          {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                        <p className="text-[#A1A8B0]">{addr.country}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        aria-label={`Delete ${addr.label} address`}
                        className="text-[#A1A8B0] hover:text-rose-400 self-start"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddAddress} className="pt-5 border-t border-white/10 space-y-4">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#C8FF00]" />
                    <span>Add New Shipping Address</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Label (e.g. Studio)"
                      value={newAddress.label}
                      onChange={(e) => setNewAddress((a) => ({ ...a, label: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Country"
                      value={newAddress.country}
                      onChange={(e) => setNewAddress((a) => ({ ...a, country: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="State / Region"
                      value={newAddress.state}
                      onChange={(e) => setNewAddress((a) => ({ ...a, state: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="City"
                      value={newAddress.city}
                      onChange={(e) => setNewAddress((a) => ({ ...a, city: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Postal Code"
                      value={newAddress.postalCode}
                      onChange={(e) => setNewAddress((a) => ({ ...a, postalCode: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Street Address"
                      value={newAddress.street}
                      onChange={(e) => setNewAddress((a) => ({ ...a, street: e.target.value }))}
                      className="px-3.5 py-2.5 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-xs font-semibold"
                  >
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {tab === 'security' && (
              <div className="bg-[#101419] border border-white/12 rounded-2xl p-6 space-y-4 max-w-xl">
                <h2 className="font-display text-xl font-semibold">Change Password</h2>
                {!isPasswordProvider ? (
                  <p className="text-sm text-[#A1A8B0]">
                    Your account is authenticated via Google Sign-In. Password management is handled through your Google account.
                  </p>
                ) : (
                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div>
                      <label htmlFor="curr-pass" className="block text-xs text-[#A1A8B0] mb-1.5">Current Password</label>
                      <input
                        id="curr-pass"
                        type="password"
                        value={currPass}
                        onChange={(e) => setCurrPass(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-pass" className="block text-xs text-[#A1A8B0] mb-1.5">New Password</label>
                      <input
                        id="new-pass"
                        type="password"
                        value={nextPass}
                        onChange={(e) => setNextPass(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm"
                      />
                    </div>
                    {passMsg && (
                      <p className="text-xs text-[#C8FF00] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{passMsg}</span>
                      </p>
                    )}
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
                    >
                      Update Password
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
