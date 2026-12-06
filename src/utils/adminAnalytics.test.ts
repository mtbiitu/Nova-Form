import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdminKPIs,
  computeCategoryRevenue,
  computePipelineBreakdown,
  computeRevenueSeries,
  computeTopProducts,
  paginateItems,
  parseFirestoreDate,
} from './adminAnalytics';
import type { Category, Order, Product, UserProfile } from '../types/commerce';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'Nova Headphones Pro',
    slug: 'nova-headphones-pro',
    description: 'Studio ANC',
    shortDescription: 'ANC over-ear',
    categoryId: 'audio',
    categoryName: 'Audio',
    images: ['/a.png'],
    price: 250,
    currency: 'USD',
    sku: 'NF-AUD-01',
    stock: 10,
    variants: [{ id: 'obsidian', name: 'Obsidian', colorHex: '#111', skuSuffix: 'OBS', stock: 10 }],
    rating: 4.9,
    reviewCount: 50,
    featured: true,
    bestseller: true,
    published: true,
  },
  {
    id: 'p2',
    name: 'Nova Aurora Lamp',
    slug: 'nova-aurora-lamp',
    description: 'Ambient luminaire',
    shortDescription: 'Desk lamp',
    categoryId: 'lighting',
    categoryName: 'Lighting',
    images: ['/b.png'],
    price: 100,
    currency: 'USD',
    sku: 'NF-LGT-01',
    stock: 0,
    variants: [{ id: 'gunmetal', name: 'Gunmetal', colorHex: '#222', skuSuffix: 'GUN', stock: 0 }],
    rating: 4.8,
    reviewCount: 25,
    featured: false,
    bestseller: false,
    published: true,
  },
];

const sampleCategories: Category[] = [
  { id: 'audio', name: 'Audio', slug: 'audio', active: true, sortOrder: 1 },
  { id: 'lighting', name: 'Lighting', slug: 'lighting', active: true, sortOrder: 2 },
];

const sampleCustomers: UserProfile[] = [
  { uid: 'u1', email: 'a@nova.test', displayName: 'Aria', status: 'active' },
  { uid: 'u2', email: 'b@nova.test', displayName: 'Bram', status: 'disabled' },
];

const sampleOrders: Order[] = [
  {
    id: 'o1',
    orderNumber: 'NF-2026-100001',
    userId: 'u1',
    customer: { fullName: 'Aria', email: 'a@nova.test', phone: '123456' },
    items: [
      {
        productId: 'p1',
        name: 'Nova Headphones Pro',
        slug: 'nova-headphones-pro',
        image: '/a.png',
        variantId: 'obsidian',
        variantName: 'Obsidian',
        unitPrice: 250,
        quantity: 2,
        lineTotal: 500,
      },
    ],
    shippingAddress: { country: 'US', state: 'CA', city: 'SF', postalCode: '94107', street: '500 Studio' },
    deliveryMethod: 'standard',
    paymentMethod: 'stripe',
    paymentStatus: 'Paid',
    orderStatus: 'Delivered',
    subtotal: 500,
    discount: 0,
    shippingFee: 0,
    tax: 40,
    total: 540,
    idempotencyKey: 'k1',
    createdAt: '2026-12-04T12:00:00.000Z',
  },
  {
    id: 'o2',
    orderNumber: 'NF-2026-100002',
    userId: 'u1',
    customer: { fullName: 'Aria', email: 'a@nova.test', phone: '123456' },
    items: [
      {
        productId: 'p2',
        name: 'Nova Aurora Lamp',
        slug: 'nova-aurora-lamp',
        image: '/b.png',
        variantId: 'gunmetal',
        variantName: 'Gunmetal',
        unitPrice: 100,
        quantity: 1,
        lineTotal: 100,
      },
    ],
    shippingAddress: { country: 'US', state: 'CA', city: 'SF', postalCode: '94107', street: '500 Studio' },
    deliveryMethod: 'standard',
    paymentMethod: 'cod',
    paymentStatus: 'COD Pending',
    orderStatus: 'Cancelled',
    subtotal: 100,
    discount: 0,
    shippingFee: 15,
    tax: 8,
    total: 123,
    idempotencyKey: 'k2',
    createdAt: '2026-12-05T10:00:00.000Z',
  },
];

test('paginateItems clamps pages cleanly and calculates bounds', () => {
  const items = [1, 2, 3, 4, 5, 6, 7];
  const p1 = paginateItems(items, 1, 3);
  assert.deepEqual(p1.items, [1, 2, 3]);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 3);

  const pOverflow = paginateItems(items, 99, 3);
  assert.equal(pOverflow.page, 3);
  assert.deepEqual(pOverflow.items, [7]);

  const empty = paginateItems([], 2, 5);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.startIndex, 0);
});

test('parseFirestoreDate handles ISO strings and Firestore timestamp shapes', () => {
  assert.equal(parseFirestoreDate('2026-12-05T10:00:00.000Z')?.getUTCFullYear(), 2026);
  assert.equal(parseFirestoreDate({ seconds: 1700000000 })?.getUTCFullYear(), 2023);
  assert.equal(parseFirestoreDate('not-a-date'), null);
});

test('computeAdminKPIs excludes cancelled revenue and counts stock/customer alerts accurately', () => {
  const kpis = computeAdminKPIs(sampleOrders, sampleProducts, sampleCustomers);
  assert.equal(kpis.totalRevenue, 540);
  assert.equal(kpis.paidRevenue, 540);
  assert.equal(kpis.averageOrderValue, 540);
  assert.equal(kpis.totalOrders, 2);
  assert.equal(kpis.deliveredOrdersCount, 1);
  assert.equal(kpis.activeCustomersCount, 1);
  assert.equal(kpis.totalStockUnits, 10);
  assert.equal(kpis.inventoryValuation, 2500);
  assert.equal(kpis.lowStockCount, 1);
  assert.equal(kpis.outOfStockCount, 1);
});

test('computeRevenueSeries, computeCategoryRevenue, computePipelineBreakdown, and computeTopProducts compute accurate metrics', () => {
  const series = computeRevenueSeries(sampleOrders, 7, new Date('2026-12-05T15:00:00.000Z'));
  assert.equal(series.length, 7);
  const dec4 = series.find((p) => p.dateKey === '2026-12-04');
  assert.equal(dec4?.revenue, 540);
  assert.equal(dec4?.orderCount, 1);
  const dec5 = series.find((p) => p.dateKey === '2026-12-05');
  assert.equal(dec5?.revenue, 0); // cancelled excluded

  const cats = computeCategoryRevenue(sampleOrders, sampleProducts, sampleCategories);
  assert.equal(cats[0].categoryId, 'audio');
  assert.equal(cats[0].unitsSold, 2);
  assert.equal(cats[0].revenue, 500);

  const pipeline = computePipelineBreakdown(sampleOrders);
  assert.equal(pipeline.find((s) => s.status === 'Delivered')?.count, 1);
  assert.equal(pipeline.find((s) => s.status === 'Cancelled')?.count, 1);

  const top = computeTopProducts(sampleOrders, sampleProducts);
  assert.equal(top[0].productId, 'p1');
  assert.equal(top[0].unitsSold, 2);
  assert.equal(top[0].revenue, 500);
});
