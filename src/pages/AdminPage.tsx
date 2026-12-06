import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Boxes,
  Database,
  FolderTree,
  Lock,
  PackageCheck,
  RefreshCw,
  Settings,
  ShoppingCart,
  Tag,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import {
  deleteCategoryAdminApi,
  deleteCouponAdminApi,
  deleteProductAdminApi,
  fetchAdminOverviewApi,
  saveCategoryAdminApi,
  saveCouponAdminApi,
  saveProductAdminApi,
  saveStoreSettingsAdminApi,
  seedCatalogApi,
  updateCustomerStatusAdminApi,
  updateOrderAdminApi,
  updateProductInventoryAdminApi,
} from '../services/apiService';
import type {
  Category,
  Coupon,
  Order,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/commerce';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminInventoryTab } from '../components/admin/AdminInventoryTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminCustomersTab } from '../components/admin/AdminCustomersTab';
import { AdminCategoriesTab } from '../components/admin/AdminCategoriesTab';
import { AdminCouponsTab } from '../components/admin/AdminCouponsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { ConfirmDialog, type ConfirmDialogState } from '../components/admin/AdminShared';

type AdminTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'categories'
  | 'coupons'
  | 'settings';

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Analytics Overview',
  products: 'Products',
  inventory: 'Inventory Ledger',
  orders: 'Orders',
  customers: 'Customers',
  categories: 'Categories',
  coupons: 'Coupons',
  settings: 'Store Settings',
};

export function AdminPage() {
  const { user, authReady, isAdmin } = useAuth();
  const { storeSettings, refreshCatalog, showToast } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [liveSettings, setLiveSettings] = useState<StoreSettings>(storeSettings);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    document.title = 'Admin Console — NOVA FORM';
  }, []);

  useEffect(() => {
    setLiveSettings(storeSettings);
  }, [storeSettings]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setLoadError('');
    try {
      const overview = await fetchAdminOverviewApi();
      setProducts(overview.products);
      setCategories(overview.categories);
      setOrders(overview.orders);
      setCustomers(overview.customers);
      setCoupons(overview.coupons);
      if (overview.settings) {
        setLiveSettings(overview.settings);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load admin records from Firestore.';
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 15).length,
    [products]
  );
  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.orderStatus === 'Pending' ||
          o.orderStatus === 'Confirmed' ||
          o.orderStatus === 'Processing'
      ).length,
    [orders]
  );

  const runConfirmedAction = async (fn: () => Promise<void>) => {
    setConfirmBusy(true);
    try {
      await fn();
      setConfirmDialog(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestSeedCatalog = () => {
    setConfirmDialog({
      open: true,
      title: 'Seed Flagship Catalog to Firestore?',
      description:
        'This will write the 12 flagship NOVA FORM products, 5 categories, default promo codes, and default store settings to Firestore.',
      confirmLabel: 'Seed Catalog',
      onConfirm: () =>
        runConfirmedAction(async () => {
          const res = await seedCatalogApi();
          await Promise.all([loadAdminData(), refreshCatalog()]);
          showToast(`Seeded ${res.seededCount} records to Firestore.`);
        }),
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-[75vh] bg-[#07090B] text-[#A1A8B0] flex items-center justify-center">
        Verifying administrator session...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#101419] border border-white/14 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/10 border border-rose-400/30 flex items-center justify-center text-rose-400">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold">Administrator Access Restricted</h1>
          <p className="text-sm text-[#A1A8B0]">
            This console requires a server-verified NOVA FORM administrator account. Client-side role changes are disabled.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/auth/signin"
              className="px-6 py-2.5 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              Sign In
            </Link>
            <Link
              to="/"
              className="px-6 py-2.5 rounded-full border border-white/20 text-sm text-[#F5F7FA]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const TABS: Array<{
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    meta?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    {
      id: 'products',
      label: 'Products',
      icon: <Boxes className="w-4 h-4 shrink-0" />,
      meta: products.length ? String(products.length) : undefined,
    },
    {
      id: 'inventory',
      label: 'Inventory',
      icon: <PackageCheck className="w-4 h-4 shrink-0" />,
      meta: lowStockCount > 0 ? `${lowStockCount} low` : undefined,
    },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ShoppingCart className="w-4 h-4 shrink-0" />,
      meta: pendingOrdersCount > 0 ? `${pendingOrdersCount} active` : undefined,
    },
    {
      id: 'customers',
      label: 'Customers',
      icon: <Users className="w-4 h-4 shrink-0" />,
      meta: customers.length ? String(customers.length) : undefined,
    },
    {
      id: 'categories',
      label: 'Categories',
      icon: <FolderTree className="w-4 h-4 shrink-0" />,
      meta: categories.length ? String(categories.length) : undefined,
    },
    {
      id: 'coupons',
      label: 'Coupons',
      icon: <Tag className="w-4 h-4 shrink-0" />,
      meta: coupons.length ? String(coupons.length) : undefined,
    },
    { id: 'settings', label: 'Store Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-[85vh] bg-[#07090B] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8">
        {/* Workspace Top Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/12 mb-7">
          <div>
            <p className="text-xs font-mono-tabular text-[#A1A8B0] mb-1">
              <span>NOVA FORM Administration</span>
              <span className="mx-2 text-white/25">/</span>
              <span className="text-[#C8FF00]">{TAB_LABELS[tab]}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Operations Console
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={loadAdminData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#F5F7FA] hover:border-[#C8FF00] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing...' : 'Refresh Data'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={requestSeedCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#C8FF00]/45 text-[#C8FF00] text-xs font-semibold hover:bg-[#C8FF00]/10 disabled:opacity-50 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Seed Catalog</span>
            </button>
          </div>
        </div>

        {/* Global Error Banner with Retry */}
        {loadError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={loadAdminData}
              className="px-3.5 py-1.5 rounded-lg border border-rose-400/40 text-rose-200 hover:bg-rose-500/20 whitespace-nowrap self-start sm:self-auto"
            >
              Retry Connection
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 lg:sticky lg:top-24 bg-[#101419] border border-white/12 rounded-xl p-2.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium transition text-left ${
                    active
                      ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                      : 'text-[#A1A8B0] hover:text-[#F5F7FA] hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    {t.icon}
                    <span className="truncate">{t.label}</span>
                  </span>
                  {t.meta && (
                    <span
                      className={`font-mono-tabular text-[11px] shrink-0 ${
                        active ? 'text-[#07090B]/80' : 'text-[#A1A8B0]'
                      }`}
                    >
                      {t.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Active Workspace Panel */}
          <main className="lg:col-span-9 min-w-0">
            {tab === 'overview' && (
              <AdminOverviewTab
                loading={loading}
                products={products}
                categories={categories}
                orders={orders}
                customers={customers}
                currency={liveSettings.currency || 'USD'}
                onSeedCatalog={requestSeedCatalog}
                onNavigateTab={(next) => setTab(next)}
              />
            )}

            {tab === 'products' && (
              <AdminProductsTab
                loading={loading}
                products={products}
                categories={categories}
                onSaveProduct={async (product, isNew) => {
                  const res = await saveProductAdminApi(product, isNew);
                  setProducts((prev) =>
                    isNew
                      ? [res.product, ...prev]
                      : prev.map((p) => (p.id === res.product.id ? res.product : p))
                  );
                  await refreshCatalog();
                  showToast(isNew ? `Created ${res.product.name}.` : `Updated ${res.product.name}.`);
                }}
                onRequestDelete={(prod) => {
                  setConfirmDialog({
                    open: true,
                    danger: true,
                    title: `Delete "${prod.name}"?`,
                    description: `SKU ${prod.sku} will be permanently removed from Firestore. Existing historical orders remain intact.`,
                    confirmLabel: 'Delete Product',
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        await deleteProductAdminApi(prod.id);
                        setProducts((prev) => prev.filter((p) => p.id !== prod.id));
                        await refreshCatalog();
                        showToast(`Deleted ${prod.name}.`, 'info');
                      }),
                  });
                }}
              />
            )}

            {tab === 'inventory' && (
              <AdminInventoryTab
                loading={loading}
                products={products}
                categories={categories}
                onSaveInventory={async (prod, payload) => {
                  const updated = await updateProductInventoryAdminApi(prod.id, payload);
                  setProducts((prev) =>
                    prev.map((p) =>
                      p.id === prod.id
                        ? { ...p, stock: updated.stock, variants: updated.variants }
                        : p
                    )
                  );
                  await refreshCatalog();
                  showToast(`Updated ${prod.name} inventory to ${updated.stock} units.`);
                }}
              />
            )}

            {tab === 'orders' && (
              <AdminOrdersTab
                loading={loading}
                orders={orders}
                onUpdateOrder={async (orderId, updates) => {
                  await updateOrderAdminApi(orderId, updates);
                  setOrders((prev) =>
                    prev.map((o) =>
                      o.id === orderId
                        ? {
                            ...o,
                            orderStatus: updates.orderStatus,
                            paymentStatus: updates.paymentStatus,
                            trackingNumber: updates.trackingNumber,
                          }
                        : o
                    )
                  );
                  showToast('Order fulfillment updated.');
                }}
                onRequestConfirmDestructiveStatus={(order, updates, onSuccess) => {
                  setConfirmDialog({
                    open: true,
                    danger: true,
                    title: `Mark ${order.orderNumber} as ${updates.orderStatus}?`,
                    description: `This changes the fulfillment state for ${order.customer.fullName} ($${order.total.toFixed(2)}) to ${updates.orderStatus}.`,
                    confirmLabel: `Confirm ${updates.orderStatus}`,
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        await updateOrderAdminApi(order.id, updates);
                        setOrders((prev) =>
                          prev.map((o) =>
                            o.id === order.id
                              ? {
                                  ...o,
                                  orderStatus: updates.orderStatus,
                                  paymentStatus: updates.paymentStatus,
                                  trackingNumber: updates.trackingNumber,
                                }
                              : o
                          )
                        );
                        onSuccess();
                        showToast(`Updated ${order.orderNumber} to ${updates.orderStatus}.`);
                      }),
                  });
                }}
              />
            )}

            {tab === 'customers' && (
              <AdminCustomersTab
                loading={loading}
                customers={customers}
                orders={orders}
                currentAdminUid={user.uid}
                onRequestToggleStatus={(cust, nextStatus) => {
                  const disabling = nextStatus === 'disabled';
                  setConfirmDialog({
                    open: true,
                    danger: disabling,
                    title: disabling
                      ? `Disable ${cust.displayName || cust.email}?`
                      : `Reactivate ${cust.displayName || cust.email}?`,
                    description: disabling
                      ? 'Disabled customers are blocked by the server from placing orders or accessing protected endpoints until reactivated.'
                      : 'This customer account will regain full checkout and account access.',
                    confirmLabel: disabling ? 'Disable Account' : 'Activate Account',
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        await updateCustomerStatusAdminApi(cust.uid, nextStatus);
                        setCustomers((prev) =>
                          prev.map((c) => (c.uid === cust.uid ? { ...c, status: nextStatus } : c))
                        );
                        showToast(`Updated ${cust.email} status to ${nextStatus}.`);
                      }),
                  });
                }}
              />
            )}

            {tab === 'categories' && (
              <AdminCategoriesTab
                loading={loading}
                categories={categories}
                products={products}
                onSaveCategory={async (cat, isNew) => {
                  const res = await saveCategoryAdminApi(cat, isNew);
                  setCategories((prev) =>
                    isNew
                      ? [...prev, res.category]
                      : prev.map((c) => (c.id === res.category.id ? res.category : c))
                  );
                  await refreshCatalog();
                  showToast(isNew ? `Created ${res.category.name}.` : `Updated ${res.category.name}.`);
                }}
                onRequestDelete={(cat, linkedCount) => {
                  setConfirmDialog({
                    open: true,
                    danger: true,
                    title: `Delete category "${cat.name}"?`,
                    description:
                      linkedCount > 0
                        ? `${linkedCount} product(s) currently reference this category. Deleting it removes the collection from storefront filters.`
                        : 'This collection will be permanently deleted from Firestore.',
                    confirmLabel: 'Delete Category',
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        await deleteCategoryAdminApi(cat.id);
                        setCategories((prev) => prev.filter((c) => c.id !== cat.id));
                        await refreshCatalog();
                        showToast(`Deleted category ${cat.name}.`, 'info');
                      }),
                  });
                }}
              />
            )}

            {tab === 'coupons' && (
              <AdminCouponsTab
                loading={loading}
                coupons={coupons}
                onSaveCoupon={async (coupon, isNew) => {
                  const res = await saveCouponAdminApi(coupon, isNew);
                  setCoupons((prev) =>
                    isNew
                      ? [res.coupon, ...prev]
                      : prev.map((c) => (c.id === res.coupon.id ? res.coupon : c))
                  );
                  showToast(isNew ? `Created coupon ${res.coupon.code}.` : `Updated ${res.coupon.code}.`);
                }}
                onRequestToggleActive={(cp) => {
                  const nextActive = !cp.active;
                  setConfirmDialog({
                    open: true,
                    danger: !nextActive,
                    title: `${nextActive ? 'Enable' : 'Disable'} coupon ${cp.code}?`,
                    description: nextActive
                      ? 'Customers will be able to apply this coupon code at checkout.'
                      : 'Customers will no longer be able to redeem this promo code.',
                    confirmLabel: nextActive ? 'Enable Coupon' : 'Disable Coupon',
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        const res = await saveCouponAdminApi({ ...cp, active: nextActive }, false);
                        setCoupons((prev) =>
                          prev.map((c) => (c.id === res.coupon.id ? res.coupon : c))
                        );
                        showToast(
                          `${res.coupon.code} is now ${nextActive ? 'active' : 'disabled'}.`
                        );
                      }),
                  });
                }}
                onRequestDelete={(cp) => {
                  setConfirmDialog({
                    open: true,
                    danger: true,
                    title: `Delete coupon "${cp.code}"?`,
                    description: 'This promo code will be permanently removed from Firestore.',
                    confirmLabel: 'Delete Coupon',
                    onConfirm: () =>
                      runConfirmedAction(async () => {
                        await deleteCouponAdminApi(cp.id);
                        setCoupons((prev) => prev.filter((c) => c.id !== cp.id));
                        showToast(`Deleted coupon ${cp.code}.`, 'info');
                      }),
                  });
                }}
              />
            )}

            {tab === 'settings' && (
              <AdminSettingsTab
                settings={liveSettings}
                onSaveSettings={async (nextSettings) => {
                  const res = await saveStoreSettingsAdminApi(nextSettings);
                  setLiveSettings(res.settings);
                  await refreshCatalog();
                  showToast('Store settings saved to Firestore.');
                }}
              />
            )}
          </main>
        </div>
      </div>

      <ConfirmDialog
        state={confirmDialog}
        busy={confirmBusy}
        onClose={() => {
          if (!confirmBusy) setConfirmDialog(null);
        }}
      />
    </div>
  );
}
