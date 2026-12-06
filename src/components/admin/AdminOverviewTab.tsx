import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Database } from 'lucide-react';
import type { Category, Order, Product, UserProfile } from '../../types/commerce';
import {
  computeAdminKPIs,
  computeCategoryRevenue,
  computePipelineBreakdown,
  computeRevenueSeries,
  computeTopProducts,
} from '../../utils/adminAnalytics';
import { SemanticStatusText, TableSkeleton } from './AdminShared';

export function AdminOverviewTab({
  loading,
  products,
  categories,
  orders,
  customers,
  currency,
  onSeedCatalog,
  onNavigateTab,
}: {
  loading: boolean;
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: UserProfile[];
  currency: string;
  onSeedCatalog: () => void;
  onNavigateTab: (tab: 'inventory' | 'orders' | 'products') => void;
}) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const kpis = useMemo(
    () => computeAdminKPIs(orders, products, customers),
    [orders, products, customers]
  );
  const series = useMemo(
    () => computeRevenueSeries(orders, rangeDays),
    [orders, rangeDays]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryRevenue(orders, products, categories),
    [orders, products, categories]
  );
  const pipeline = useMemo(() => computePipelineBreakdown(orders), [orders]);
  const topProducts = useMemo(
    () => computeTopProducts(orders, products).slice(0, 6),
    [orders, products]
  );
  const alertProducts = useMemo(
    () => [...products].filter((p) => p.stock <= 15).sort((a, b) => a.stock - b.stock),
    [products]
  );

  const maxRev = Math.max(100, ...series.map((d) => d.revenue));
  const maxCatRev = Math.max(100, ...categoryBreakdown.map((c) => c.revenue));
  const activeHover = hoverIdx !== null ? series[hoverIdx] : null;
  const periodRevenue = series.reduce((s, d) => s + d.revenue, 0);
  const periodOrders = series.reduce((s, d) => s + d.orderCount, 0);

  if (loading && products.length === 0 && orders.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[#101419] border border-white/10 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#101419] border border-white/10 animate-pulse" />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {products.length === 0 && (
        <div className="p-5 rounded-xl bg-[#101419] border border-[#C8FF00]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm">
            <p className="font-semibold text-[#C8FF00]">Firestore catalog is currently empty</p>
            <p className="text-xs text-[#A1A8B0] mt-0.5">
              Seed the 12 flagship NOVA FORM products, 5 categories, promo codes, and default store settings.
            </p>
          </div>
          <button
            type="button"
            onClick={onSeedCatalog}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C8FF00] text-[#07090B] text-xs font-semibold shrink-0 whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            <span>Seed Catalog Now</span>
          </button>
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#101419] border border-white/12 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A1A8B0]">Net Revenue</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#C8FF00]">
            ${kpis.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#A1A8B0] font-mono-tabular">
            Paid: ${kpis.paidRevenue.toFixed(2)} · {currency}
          </p>
        </div>

        <div className="bg-[#101419] border border-white/12 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A1A8B0]">Average Order Value</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA]">
            ${kpis.averageOrderValue.toFixed(2)}
          </p>
          <p className="text-[11px] text-[#A1A8B0] font-mono-tabular">
            Delivered: {kpis.deliveredOrdersCount}
          </p>
        </div>

        <div className="bg-[#101419] border border-white/12 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A1A8B0]">Total Orders</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA]">
            {kpis.totalOrders}
          </p>
          <p className="text-[11px] text-[#A1A8B0] font-mono-tabular">
            Active queue: {kpis.pendingFulfillmentCount}
          </p>
        </div>

        <div className="bg-[#101419] border border-white/12 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A1A8B0]">Customers</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#F5F7FA]">
            {kpis.totalCustomersCount}
          </p>
          <p className="text-[11px] text-[#A1A8B0] font-mono-tabular">
            Active: {kpis.activeCustomersCount}
          </p>
        </div>

        <div className="bg-[#101419] border border-white/12 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A1A8B0]">Inventory Health</p>
          <p
            className={`font-mono-tabular text-2xl font-bold ${
              kpis.outOfStockCount > 0
                ? 'text-rose-300'
                : kpis.lowStockCount > 0
                  ? 'text-amber-300'
                  : 'text-[#C8FF00]'
            }`}
          >
            {kpis.totalStockUnits} units
          </p>
          <p className="text-[11px] text-[#A1A8B0] font-mono-tabular">
            {kpis.lowStockCount} low · {kpis.outOfStockCount} out
          </p>
        </div>
      </div>

      {/* Revenue Over Time SVG Chart + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#101419] border border-white/12 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
                Revenue Trend
              </h2>
              <p className="text-xs text-[#A1A8B0] font-mono-tabular mt-0.5">
                {activeHover
                  ? `${activeHover.label}: $${activeHover.revenue.toFixed(2)} (${activeHover.orderCount} orders)`
                  : `Last ${rangeDays} days: $${periodRevenue.toFixed(2)} across ${periodOrders} orders`}
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-[#07090B] border border-white/12 self-start">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRangeDays(d)}
                  className={`px-3 py-1 rounded-md text-xs font-mono-tabular transition whitespace-nowrap ${
                    rangeDays === d
                      ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                      : 'text-[#A1A8B0] hover:text-[#F5F7FA]'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 640 210"
              className="w-full h-52 min-w-[460px]"
              role="img"
              aria-label={`Revenue trend for last ${rangeDays} days`}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
                const y = 172 - pct * 144;
                const val = Math.round(maxRev * pct);
                return (
                  <g key={pct}>
                    <line
                      x1="48"
                      y1={y}
                      x2="628"
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="42"
                      y={y + 4}
                      textAnchor="end"
                      fill="#A1A8B0"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      ${val}
                    </text>
                  </g>
                );
              })}

              {series.map((pt, idx) => {
                const plotWidth = 576;
                const slotW = plotWidth / series.length;
                const barW = Math.max(6, Math.min(28, slotW * 0.62));
                const x = 52 + idx * slotW + (slotW - barW) / 2;
                const barH = pt.revenue > 0 ? Math.max(4, (pt.revenue / maxRev) * 144) : 2;
                const y = 172 - barH;
                const isHovered = hoverIdx === idx;
                const showTick =
                  series.length <= 7 ||
                  idx === 0 ||
                  idx === series.length - 1 ||
                  idx % Math.ceil(series.length / 6) === 0;

                return (
                  <g
                    key={pt.dateKey}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={52 + idx * slotW}
                      y={24}
                      width={slotW}
                      height={152}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={3}
                      fill={
                        pt.revenue > 0
                          ? isHovered
                            ? '#D8FF4D'
                            : '#C8FF00'
                          : 'rgba(255,255,255,0.12)'
                      }
                    />
                    {showTick && (
                      <text
                        x={x + barW / 2}
                        y="194"
                        textAnchor="middle"
                        fill={isHovered ? '#F5F7FA' : '#A1A8B0'}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#101419] border border-white/12 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Revenue by Category</h2>
            <span className="text-xs text-[#A1A8B0] font-mono-tabular">Units / Sales</span>
          </div>
          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[#A1A8B0]">No category metrics yet.</p>
          ) : (
            <div className="space-y-3.5 pt-1">
              {categoryBreakdown.slice(0, 6).map((cat) => {
                const widthPct =
                  cat.revenue > 0 ? Math.max(6, Math.round((cat.revenue / maxCatRev) * 100)) : 2;
                return (
                  <div key={cat.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F5F7FA]">{cat.categoryName}</span>
                      <span className="font-mono-tabular text-[#A1A8B0]">
                        ${cat.revenue.toFixed(0)} · {cat.unitsSold} sold
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#151A20] overflow-hidden border border-white/8">
                      <div
                        className="h-full bg-[#C8FF00] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Order Fulfillment Pipeline */}
      <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Fulfillment Pipeline</h2>
            <p className="text-xs text-[#A1A8B0]">Order count and gross value per stage</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C8FF00] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Manage Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {pipeline.map((stage) => (
            <div
              key={stage.status}
              className="p-3.5 rounded-lg bg-[#151A20] border border-white/10 space-y-1"
            >
              <p className="text-xs text-[#A1A8B0]">{stage.status}</p>
              <p className="font-mono-tabular text-lg font-bold text-[#F5F7FA]">
                {stage.count}
              </p>
              <p className="font-mono-tabular text-[11px] text-[#C8FF00]">
                ${stage.revenue.toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Actionable Inventory Alerts & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Low & Out-of-Stock Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs text-[#C8FF00] hover:underline whitespace-nowrap shrink-0"
            >
              Open Inventory
            </button>
          </div>
          {alertProducts.length === 0 ? (
            <p className="text-xs text-[#A1A8B0]">All catalog products have healthy inventory levels (&gt;15 units).</p>
          ) : (
            <div className="divide-y divide-white/8">
              {alertProducts.slice(0, 6).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5F7FA] truncate">{p.name}</p>
                    <p className="font-mono-tabular text-[#A1A8B0]">{p.sku}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {p.stock <= 0 ? (
                      <SemanticStatusText tone="danger" label="Out of stock (0)" />
                    ) : (
                      <SemanticStatusText tone="warning" label={`${p.stock} left`} />
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigateTab('inventory')}
                      className="px-2.5 py-1 rounded-md border border-white/15 text-[#F5F7FA] hover:border-[#C8FF00]"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#101419] border border-white/12 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Top Products by Sales</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs text-[#C8FF00] hover:underline whitespace-nowrap shrink-0"
            >
              All Products
            </button>
          </div>
          {topProducts.length === 0 ? (
            <p className="text-xs text-[#A1A8B0]">No products in Firestore catalog yet.</p>
          ) : (
            <div className="divide-y divide-white/8">
              {topProducts.map((p) => (
                <div key={p.productId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5F7FA] truncate">{p.name}</p>
                    <p className="font-mono-tabular text-[#A1A8B0]">
                      {p.sku} · ${p.price.toFixed(2)} · Stock: {p.stock}
                    </p>
                  </div>
                  <div className="text-right font-mono-tabular shrink-0">
                    <p className="font-semibold text-[#C8FF00]">${p.revenue.toFixed(2)}</p>
                    <p className="text-[#A1A8B0]">{p.unitsSold} units sold</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {alertProducts.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-[#A1A8B0]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            Inventory valuation across {products.length} SKUs: ${kpis.inventoryValuation.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      )}
    </div>
  );
}
