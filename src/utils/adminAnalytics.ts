import type { Category, Order, OrderStatus, Product, UserProfile } from '../types/commerce';
import { roundCurrency } from './commerce';

export interface PaginationResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(items: T[], requestedPage: number, pageSize: number): PaginationResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(totalPages, Math.max(1, Math.floor(requestedPage) || 1));
  const startIndex = (page - 1) * safeSize;
  const endIndex = Math.min(totalItems, startIndex + safeSize);
  return {
    items: items.slice(startIndex, endIndex),
    page,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : startIndex + 1,
    endIndex,
  };
}

export function parseFirestoreDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object') {
    const obj = value as { seconds?: number; _seconds?: number; toDate?: () => Date };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const secs = typeof obj.seconds === 'number' ? obj.seconds : obj._seconds;
    if (typeof secs === 'number') {
      const d = new Date(secs * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export interface AdminKPIs {
  totalRevenue: number;
  paidRevenue: number;
  averageOrderValue: number;
  totalOrders: number;
  pendingFulfillmentCount: number;
  deliveredOrdersCount: number;
  activeCustomersCount: number;
  totalCustomersCount: number;
  totalStockUnits: number;
  inventoryValuation: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export function computeAdminKPIs(
  orders: Order[],
  products: Product[],
  customers: UserProfile[]
): AdminKPIs {
  const validOrders = orders.filter(
    (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded'
  );
  const totalRevenue = roundCurrency(
    validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  );
  const paidRevenue = roundCurrency(
    validOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  );
  const averageOrderValue =
    validOrders.length > 0 ? roundCurrency(totalRevenue / validOrders.length) : 0;

  const pendingFulfillmentCount = orders.filter(
    (o) =>
      o.orderStatus === 'Pending' ||
      o.orderStatus === 'Confirmed' ||
      o.orderStatus === 'Processing'
  ).length;
  const deliveredOrdersCount = orders.filter((o) => o.orderStatus === 'Delivered').length;

  const activeCustomersCount = customers.filter((c) => c.status !== 'disabled').length;
  const totalStockUnits = products.reduce(
    (sum, p) => sum + Math.max(0, Math.floor(Number(p.stock) || 0)),
    0
  );
  const inventoryValuation = roundCurrency(
    products.reduce(
      (sum, p) => sum + Math.max(0, Number(p.price) || 0) * Math.max(0, Number(p.stock) || 0),
      0
    )
  );
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 15).length;
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;

  return {
    totalRevenue,
    paidRevenue,
    averageOrderValue,
    totalOrders: orders.length,
    pendingFulfillmentCount,
    deliveredOrdersCount,
    activeCustomersCount,
    totalCustomersCount: customers.length,
    totalStockUnits,
    inventoryValuation,
    lowStockCount,
    outOfStockCount,
  };
}

export interface RevenuePoint {
  dateKey: string;
  label: string;
  revenue: number;
  orderCount: number;
}

export function computeRevenueSeries(
  orders: Order[],
  days: 7 | 14 | 30,
  now = new Date()
): RevenuePoint[] {
  const buckets = new Map<string, RevenuePoint>();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(end.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    buckets.set(key, { dateKey: key, label, revenue: 0, orderCount: 0 });
  }

  for (const order of orders) {
    if (order.orderStatus === 'Cancelled' || order.orderStatus === 'Refunded') continue;
    const dt = parseFirestoreDate(order.createdAt);
    if (!dt) continue;
    const key = dt.toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.revenue = roundCurrency(bucket.revenue + (Number(order.total) || 0));
      bucket.orderCount += 1;
    }
  }

  return Array.from(buckets.values());
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  productCount: number;
  unitsSold: number;
  revenue: number;
}

export function computeCategoryRevenue(
  orders: Order[],
  products: Product[],
  categories: Category[]
): CategoryBreakdownItem[] {
  const map = new Map<string, CategoryBreakdownItem>();

  for (const cat of categories) {
    map.set(cat.id, {
      categoryId: cat.id,
      categoryName: cat.name,
      productCount: 0,
      unitsSold: 0,
      revenue: 0,
    });
  }

  const productToCategory = new Map<string, { id: string; name: string }>();
  for (const prod of products) {
    const catId = prod.categoryId || 'uncategorized';
    const catName = prod.categoryName || 'Uncategorized';
    productToCategory.set(prod.id, { id: catId, name: catName });
    if (!map.has(catId)) {
      map.set(catId, {
        categoryId: catId,
        categoryName: catName,
        productCount: 0,
        unitsSold: 0,
        revenue: 0,
      });
    }
    map.get(catId)!.productCount += 1;
  }

  for (const ord of orders) {
    if (ord.orderStatus === 'Cancelled' || ord.orderStatus === 'Refunded') continue;
    for (const item of ord.items || []) {
      const catInfo = productToCategory.get(item.productId) || {
        id: 'other',
        name: 'Other',
      };
      if (!map.has(catInfo.id)) {
        map.set(catInfo.id, {
          categoryId: catInfo.id,
          categoryName: catInfo.name,
          productCount: 0,
          unitsSold: 0,
          revenue: 0,
        });
      }
      const entry = map.get(catInfo.id)!;
      entry.unitsSold += Math.max(0, Math.floor(Number(item.quantity) || 0));
      entry.revenue = roundCurrency(entry.revenue + (Number(item.lineTotal) || 0));
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold || b.productCount - a.productCount
  );
}

export interface PipelineStageMetric {
  status: OrderStatus;
  count: number;
  revenue: number;
}

export function computePipelineBreakdown(orders: Order[]): PipelineStageMetric[] {
  const stages: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
    'Refunded',
  ];
  return stages.map((status) => {
    const matching = orders.filter((o) => o.orderStatus === status);
    return {
      status,
      count: matching.length,
      revenue: roundCurrency(matching.reduce((s, o) => s + (Number(o.total) || 0), 0)),
    };
  });
}

export interface TopProductPerformance {
  productId: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  unitsSold: number;
  revenue: number;
}

export function computeTopProducts(orders: Order[], products: Product[]): TopProductPerformance[] {
  const salesMap = new Map<string, { units: number; revenue: number }>();
  for (const ord of orders) {
    if (ord.orderStatus === 'Cancelled' || ord.orderStatus === 'Refunded') continue;
    for (const item of ord.items || []) {
      const prev = salesMap.get(item.productId) || { units: 0, revenue: 0 };
      prev.units += Math.max(0, Math.floor(Number(item.quantity) || 0));
      prev.revenue = roundCurrency(prev.revenue + (Number(item.lineTotal) || 0));
      salesMap.set(item.productId, prev);
    }
  }

  return products
    .map((p) => {
      const stats = salesMap.get(p.id) || { units: 0, revenue: 0 };
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        price: p.price,
        stock: p.stock,
        unitsSold: stats.units,
        revenue: stats.revenue,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold || b.price - a.price);
}
