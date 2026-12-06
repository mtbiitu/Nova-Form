import React, { useEffect, useMemo, useState } from 'react';
import { Eye, MapPin, Package, Search, Truck, X } from 'lucide-react';
import type { Order, OrderStatus, PaymentStatus } from '../../types/commerce';
import { paginateItems, parseFirestoreDate } from '../../utils/adminAnalytics';
import { PaginationBar, SemanticStatusText, TableSkeleton } from './AdminShared';

type OrderSortKey = 'newest' | 'highest' | 'lowest';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Refunded',
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  'Pending',
  'COD Pending',
  'Paid',
  'Failed',
  'Refunded',
];

function getOrderStatusTone(status: OrderStatus): 'positive' | 'warning' | 'danger' | 'neutral' {
  if (status === 'Delivered' || status === 'Confirmed') return 'positive';
  if (status === 'Pending' || status === 'Processing' || status === 'Shipped') return 'warning';
  if (status === 'Cancelled' || status === 'Refunded') return 'danger';
  return 'neutral';
}

function getPaymentStatusTone(status: PaymentStatus): 'positive' | 'warning' | 'danger' | 'neutral' {
  if (status === 'Paid') return 'positive';
  if (status === 'Pending' || status === 'COD Pending') return 'warning';
  if (status === 'Failed' || status === 'Refunded') return 'danger';
  return 'neutral';
}

export function AdminOrdersTab({
  loading,
  orders,
  onUpdateOrder,
  onRequestConfirmDestructiveStatus,
}: {
  loading: boolean;
  orders: Order[];
  onUpdateOrder: (
    orderId: string,
    updates: { orderStatus: OrderStatus; paymentStatus: PaymentStatus; trackingNumber: string | null }
  ) => Promise<void>;
  onRequestConfirmDestructiveStatus: (
    order: Order,
    updates: { orderStatus: OrderStatus; paymentStatus: PaymentStatus; trackingNumber: string | null },
    onSuccess: () => void
  ) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<OrderSortKey>('newest');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending');
  const [draftPayment, setDraftPayment] = useState<PaymentStatus>('Pending');
  const [draftTracking, setDraftTracking] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedId) || null,
    [orders, selectedId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setDraftStatus(selectedOrder.orderStatus);
    setDraftPayment(selectedOrder.paymentStatus);
    setDraftTracking(selectedOrder.trackingNumber || '');
    setFormError('');
  }, [selectedOrder]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'highest') return b.total - a.total;
      if (sortBy === 'lowest') return a.total - b.total;
      const dtA = parseFirestoreDate(a.createdAt)?.getTime() || 0;
      const dtB = parseFirestoreDate(b.createdAt)?.getTime() || 0;
      return dtB - dtA;
    });
  }, [orders, search, statusFilter, paymentFilter, sortBy]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const handleSaveInspector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setFormError('');

    const payload = {
      orderStatus: draftStatus,
      paymentStatus: draftPayment,
      trackingNumber: draftTracking.trim() || null,
    };

    const isBecomingDestructive =
      (draftStatus === 'Cancelled' || draftStatus === 'Refunded') &&
      selectedOrder.orderStatus !== draftStatus;

    if (isBecomingDestructive) {
      onRequestConfirmDestructiveStatus(selectedOrder, payload, () => {
        setFormError('');
      });
      return;
    }

    setSaving(true);
    try {
      await onUpdateOrder(selectedOrder.id, payload);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save order changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold">Orders ({filtered.length})</h2>
            <p className="text-xs text-[#A1A8B0] mt-0.5">
              Inspect line items, track fulfillment stages, verify payments, and issue tracking numbers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search orders"
                placeholder="Order #, name, or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
              />
            </div>
            <select
              aria-label="Filter orders by fulfillment status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
            >
              <option value="all">All Order Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter orders by payment status"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
            >
              <option value="all">All Payments</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort orders"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as OrderSortKey)}
              className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
            >
              <option value="newest">Sort: Newest</option>
              <option value="highest">Sort: Highest Value</option>
              <option value="lowest">Sort: Lowest Value</option>
            </select>
          </div>
        </div>

        {/* Order Inspector Panel */}
        {selectedOrder && (
          <div className="p-5 rounded-xl bg-[#151A20] border border-[#C8FF00]/45 space-y-5 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#C8FF00] font-semibold">
                  Order Inspector
                </p>
                <h3 className="font-mono-tabular text-lg font-bold text-[#F5F7FA] mt-0.5">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-[#A1A8B0] mt-0.5">
                  Placed{' '}
                  {parseFirestoreDate(selectedOrder.createdAt)?.toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  }) || '—'}{' '}
                  · {selectedOrder.paymentMethod.toUpperCase()} · {selectedOrder.deliveryMethod} shipping
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close order inspector"
                className="p-1.5 rounded-lg text-[#A1A8B0] hover:text-[#F5F7FA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-400/40 text-rose-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Customer & Shipping + Line Items */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg bg-[#07090B] border border-white/10 space-y-1">
                    <p className="text-[11px] text-[#A1A8B0] font-medium">Customer</p>
                    <p className="font-semibold text-[#F5F7FA] text-sm">
                      {selectedOrder.customer.fullName}
                    </p>
                    <p className="text-[#A1A8B0] break-all">{selectedOrder.customer.email}</p>
                    <p className="font-mono-tabular text-[#A1A8B0]">{selectedOrder.customer.phone}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#07090B] border border-white/10 space-y-1">
                    <p className="text-[11px] text-[#A1A8B0] font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#C8FF00]" />
                      <span>Shipping Destination</span>
                    </p>
                    <p className="text-[#F5F7FA]">{selectedOrder.shippingAddress.street}</p>
                    <p className="text-[#A1A8B0]">
                      {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state}{' '}
                      {selectedOrder.shippingAddress.postalCode}
                    </p>
                    <p className="text-[#A1A8B0]">{selectedOrder.shippingAddress.country}</p>
                  </div>
                </div>

                <div className="rounded-lg bg-[#07090B] border border-white/10 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between text-[#A1A8B0]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Package className="w-3.5 h-3.5" />
                      Line Items ({selectedOrder.items.length})
                    </span>
                    {selectedOrder.couponCode && (
                      <span className="font-mono-tabular text-[#C8FF00]">
                        Promo: {selectedOrder.couponCode}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-white/8">
                    {selectedOrder.items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.variantId}-${idx}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#F5F7FA] truncate">{item.name}</p>
                          <p className="text-[#A1A8B0] font-mono-tabular">
                            {item.variantName} · ${item.unitPrice.toFixed(2)} × {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono-tabular font-semibold text-[#F5F7FA] shrink-0">
                          ${item.lineTotal.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="px-3.5 py-3 border-t border-white/10 bg-white/[0.02] space-y-1 font-mono-tabular">
                    <div className="flex justify-between text-[#A1A8B0]">
                      <span>Subtotal</span>
                      <span>${selectedOrder.subtotal.toFixed(2)}</span>
                    </div>
                    {selectedOrder.discount > 0 && (
                      <div className="flex justify-between text-[#C8FF00]">
                        <span>Discount</span>
                        <span>-${selectedOrder.discount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#A1A8B0]">
                      <span>Shipping</span>
                      <span>${selectedOrder.shippingFee.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[#A1A8B0]">
                      <span>Tax</span>
                      <span>${selectedOrder.tax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-[#F5F7FA] pt-1 border-t border-white/10">
                      <span>Total</span>
                      <span className="text-[#C8FF00]">${selectedOrder.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fulfillment & Tracking Controls */}
              <form
                onSubmit={handleSaveInspector}
                className="lg:col-span-5 p-4 rounded-lg bg-[#07090B] border border-white/10 space-y-4 self-start"
              >
                <div className="flex items-center gap-2 text-[#F5F7FA] font-semibold text-sm">
                  <Truck className="w-4 h-4 text-[#C8FF00]" />
                  <span>Fulfillment & Payment Control</span>
                </div>

                <div>
                  <label className="block text-[#A1A8B0] mb-1">Order Fulfillment Status</label>
                  <select
                    aria-label={`Order status for ${selectedOrder.orderNumber}`}
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 rounded-lg bg-[#101419] border border-white/15 text-sm text-[#F5F7FA]"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#A1A8B0] mb-1">Payment Status</label>
                  <select
                    aria-label={`Payment status for ${selectedOrder.orderNumber}`}
                    value={draftPayment}
                    onChange={(e) => setDraftPayment(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 rounded-lg bg-[#101419] border border-white/15 text-sm text-[#F5F7FA]"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#A1A8B0] mb-1">Carrier Tracking Number</label>
                  <input
                    type="text"
                    placeholder="e.g. DHL-994201831"
                    value={draftTracking}
                    onChange={(e) => setDraftTracking(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#101419] border border-white/15 text-sm font-mono-tabular text-[#F5F7FA]"
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
                  >
                    {saving ? 'Saving...' : 'Save Order Update'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setSelectedId(null)}
                    className="px-4 py-2 rounded-lg border border-white/15 text-xs text-[#A1A8B0]"
                  >
                    Close
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Orders Table */}
        {loading && orders.length === 0 ? (
          <TableSkeleton rows={6} />
        ) : pagination.items.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#A1A8B0]">
            No orders match your current search or filter criteria.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/12 text-[#A1A8B0]">
                  <th className="py-3 pr-4 font-medium">Order</th>
                  <th className="py-3 px-3 font-medium">Customer</th>
                  <th className="py-3 px-3 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Payment</th>
                  <th className="py-3 px-3 font-medium">Fulfillment</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 pl-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {pagination.items.map((ord) => {
                  const dateObj = parseFirestoreDate(ord.createdAt);
                  const isSelected = ord.id === selectedId;
                  return (
                    <tr
                      key={ord.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#C8FF00]/[0.05]' : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      <td className="py-3 pr-4">
                        <p className="font-mono-tabular font-semibold text-sm text-[#F5F7FA]">
                          {ord.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#A1A8B0]">
                          {ord.items.length} item{ord.items.length === 1 ? '' : 's'} ·{' '}
                          {ord.deliveryMethod}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-[#F5F7FA] font-medium">{ord.customer.fullName}</p>
                        <p className="text-[11px] text-[#A1A8B0]">{ord.customer.email}</p>
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-[#A1A8B0] whitespace-nowrap">
                        {dateObj
                          ? dateObj.toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <SemanticStatusText
                          tone={getPaymentStatusTone(ord.paymentStatus)}
                          label={ord.paymentStatus}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <SemanticStatusText
                          tone={getOrderStatusTone(ord.orderStatus)}
                          label={ord.orderStatus}
                        />
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#C8FF00] whitespace-nowrap">
                        ${ord.total.toFixed(2)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedId(isSelected ? null : ord.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap ${
                            isSelected
                              ? 'border-[#C8FF00] text-[#C8FF00]'
                              : 'border-white/15 text-[#F5F7FA] hover:border-[#C8FF00]'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isSelected ? 'Close' : 'Inspect'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar pagination={pagination} onPageChange={setPage} />
      </div>
    </div>
  );
}
