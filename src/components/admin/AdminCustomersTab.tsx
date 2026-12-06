import React, { useMemo, useState } from 'react';
import { Eye, MapPin, Search, ShieldAlert, UserCheck, X } from 'lucide-react';
import type { Order, UserProfile } from '../../types/commerce';
import { paginateItems, parseFirestoreDate } from '../../utils/adminAnalytics';
import { roundCurrency } from '../../utils/commerce';
import { PaginationBar, SemanticStatusText, TableSkeleton } from './AdminShared';

type CustomerSortKey = 'spend' | 'orders' | 'name';

export function AdminCustomersTab({
  loading,
  customers,
  orders,
  currentAdminUid,
  onRequestToggleStatus,
}: {
  loading: boolean;
  customers: UserProfile[];
  orders: Order[];
  currentAdminUid?: string;
  onRequestToggleStatus: (customer: UserProfile, nextStatus: 'active' | 'disabled') => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [sortBy, setSortBy] = useState<CustomerSortKey>('spend');
  const [page, setPage] = useState(1);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const customerStats = useMemo(() => {
    const map = new Map<string, { orderCount: number; lifetimeSpend: number; custOrders: Order[] }>();
    for (const o of orders) {
      const prev = map.get(o.userId) || { orderCount: 0, lifetimeSpend: 0, custOrders: [] };
      prev.orderCount += 1;
      if (o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded') {
        prev.lifetimeSpend = roundCurrency(prev.lifetimeSpend + (Number(o.total) || 0));
      }
      prev.custOrders.push(o);
      map.set(o.userId, prev);
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      const status = c.status === 'disabled' ? 'disabled' : 'active';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (q) {
        const hay = `${c.displayName} ${c.email} ${c.uid} ${c.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const sa = customerStats.get(a.uid) || { orderCount: 0, lifetimeSpend: 0 };
      const sb = customerStats.get(b.uid) || { orderCount: 0, lifetimeSpend: 0 };
      if (sortBy === 'orders') return sb.orderCount - sa.orderCount || sb.lifetimeSpend - sa.lifetimeSpend;
      if (sortBy === 'name') return (a.displayName || a.email).localeCompare(b.displayName || b.email);
      return sb.lifetimeSpend - sa.lifetimeSpend || sb.orderCount - sa.orderCount;
    });
  }, [customers, search, statusFilter, sortBy, customerStats]);

  const pagination = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.uid === selectedUid) || null,
    [customers, selectedUid]
  );

  const selectedOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    const list = customerStats.get(selectedCustomer.uid)?.custOrders || [];
    return [...list].sort((a, b) => {
      const da = parseFirestoreDate(a.createdAt)?.getTime() || 0;
      const db = parseFirestoreDate(b.createdAt)?.getTime() || 0;
      return db - da;
    });
  }, [selectedCustomer, customerStats]);

  return (
    <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Customers ({filtered.length})</h2>
          <p className="text-xs text-[#A1A8B0] mt-0.5">
            Review verified accounts, lifetime spend, saved addresses, and account access controls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#A1A8B0] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search customers"
              placeholder="Name, email, or UID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
            />
          </div>
          <select
            aria-label="Filter customers by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'disabled');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
          >
            <option value="all">All Accounts</option>
            <option value="active">Active Only</option>
            <option value="disabled">Disabled Only</option>
          </select>
          <select
            aria-label="Sort customers"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CustomerSortKey)}
            className="px-3 py-2 rounded-lg bg-[#07090B] border border-white/15 text-xs"
          >
            <option value="spend">Sort: Lifetime Spend</option>
            <option value="orders">Sort: Order Count</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>
      </div>

      {/* Customer Inspector */}
      {selectedCustomer && (
        <div className="p-5 rounded-xl bg-[#151A20] border border-[#C8FF00]/45 space-y-5 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#C8FF00] font-semibold">
                Customer Inspector
              </p>
              <h3 className="font-display text-lg font-semibold text-[#F5F7FA] mt-0.5">
                {selectedCustomer.displayName || 'Unnamed Account'}
              </h3>
              <p className="text-[#A1A8B0] font-mono-tabular mt-0.5">
                {selectedCustomer.email} · UID: {selectedCustomer.uid}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUid(null)}
              aria-label="Close customer inspector"
              className="p-1.5 rounded-lg text-[#A1A8B0] hover:text-[#F5F7FA]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-3">
              <div className="p-3.5 rounded-lg bg-[#07090B] border border-white/10 space-y-1.5">
                <p className="text-[11px] text-[#A1A8B0] font-medium">Account Summary</p>
                <div className="flex justify-between">
                  <span className="text-[#A1A8B0]">Status</span>
                  {selectedCustomer.status === 'disabled' ? (
                    <SemanticStatusText tone="danger" label="Disabled" />
                  ) : (
                    <SemanticStatusText tone="positive" label="Active" />
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A1A8B0]">Phone</span>
                  <span className="font-mono-tabular text-[#F5F7FA]">
                    {selectedCustomer.phone || 'Not provided'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A1A8B0]">Orders Placed</span>
                  <span className="font-mono-tabular text-[#F5F7FA]">
                    {selectedOrders.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A1A8B0]">Net Lifetime Spend</span>
                  <span className="font-mono-tabular font-semibold text-[#C8FF00]">
                    ${(customerStats.get(selectedCustomer.uid)?.lifetimeSpend || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#07090B] border border-white/10 space-y-2">
                <p className="text-[11px] text-[#A1A8B0] font-medium flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C8FF00]" />
                  <span>Saved Addresses ({selectedCustomer.addresses?.length || 0})</span>
                </p>
                {!selectedCustomer.addresses || selectedCustomer.addresses.length === 0 ? (
                  <p className="text-[#A1A8B0]">No saved shipping addresses.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedCustomer.addresses.map((addr) => (
                      <div key={addr.id} className="p-2.5 rounded bg-[#101419] border border-white/8">
                        <p className="font-medium text-[#F5F7FA]">
                          {addr.label} {addr.isDefault ? '(Default)' : ''}
                        </p>
                        <p className="text-[#A1A8B0] mt-0.5">
                          {addr.street}, {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 p-3.5 rounded-lg bg-[#07090B] border border-white/10 space-y-2.5">
              <p className="text-[11px] text-[#A1A8B0] font-medium">
                Order History ({selectedOrders.length})
              </p>
              {selectedOrders.length === 0 ? (
                <p className="text-[#A1A8B0] py-4">This customer has not placed any orders yet.</p>
              ) : (
                <div className="divide-y divide-white/8">
                  {selectedOrders.slice(0, 8).map((ord) => (
                    <div key={ord.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-tabular font-semibold text-[#F5F7FA]">
                          {ord.orderNumber}
                        </p>
                        <p className="text-[#A1A8B0]">
                          {parseFirestoreDate(ord.createdAt)?.toLocaleDateString('en-US') || '—'} ·{' '}
                          {ord.items.length} items · {ord.orderStatus}
                        </p>
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#C8FF00]">
                        ${ord.total.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {loading && customers.length === 0 ? (
        <TableSkeleton rows={6} />
      ) : pagination.items.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#A1A8B0]">
          No customer accounts match your criteria.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/12 text-[#A1A8B0]">
                <th className="py-3 pr-4 font-medium">Customer</th>
                <th className="py-3 px-3 font-medium">Email</th>
                <th className="py-3 px-3 font-medium text-right">Orders</th>
                <th className="py-3 px-3 font-medium text-right">Lifetime Spend</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {pagination.items.map((cust) => {
                const stats = customerStats.get(cust.uid) || { orderCount: 0, lifetimeSpend: 0 };
                const isDisabled = cust.status === 'disabled';
                const isSelf = cust.uid === currentAdminUid;
                const isSelected = cust.uid === selectedUid;

                return (
                  <tr
                    key={cust.uid}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#C8FF00]/[0.05]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="py-3 pr-4">
                      <p className="font-medium text-sm text-[#F5F7FA]">
                        {cust.displayName || 'Customer Account'}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-mono-tabular text-[#C8FF00]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#A1A8B0]">{cust.uid}</p>
                    </td>
                    <td className="py-3 px-3 text-[#A1A8B0]">{cust.email}</td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[#F5F7FA]">
                      {stats.orderCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#C8FF00]">
                      ${stats.lifetimeSpend.toFixed(2)}
                    </td>
                    <td className="py-3 px-3">
                      {isDisabled ? (
                        <SemanticStatusText tone="danger" label="Disabled" />
                      ) : (
                        <SemanticStatusText tone="positive" label="Active" />
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedUid(isSelected ? null : cust.uid)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 hover:border-[#C8FF00] text-[#F5F7FA] whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isSelected ? 'Close' : 'Inspect'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelf && !isDisabled}
                          title={
                            isSelf && !isDisabled
                              ? 'You cannot disable your own administrator account'
                              : undefined
                          }
                          onClick={() =>
                            onRequestToggleStatus(cust, isDisabled ? 'active' : 'disabled')
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border whitespace-nowrap disabled:opacity-35 ${
                            isDisabled
                              ? 'border-[#C8FF00]/50 text-[#C8FF00] hover:bg-[#C8FF00]/10'
                              : 'border-rose-400/35 text-rose-300 hover:bg-rose-500/10'
                          }`}
                        >
                          {isDisabled ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Disable</span>
                            </>
                          )}
                        </button>
                      </div>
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
  );
}
