import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  computeInventoryDeductions,
  filterAndSortProducts,
  isCouponValid,
  sanitizeText,
  validateCategoryPayload,
  validateCheckoutInput,
  validateCouponPayload,
  validateInventoryUpdatePayload,
  validateProductPayload,
  validateStoreSettingsPayload,
} from './commerce';
import type { Coupon, Product, StoreSettings } from '../types/commerce';

const mockSettings: Pick<StoreSettings, 'standardShippingFee' | 'expressShippingFee' | 'freeShippingThreshold' | 'taxRate'> = {
  standardShippingFee: 15,
  expressShippingFee: 35,
  freeShippingThreshold: 150,
  taxRate: 0.08,
};

const activeCoupon: Coupon = {
  id: 'c1',
  code: 'NOVA15',
  type: 'percentage',
  value: 15,
  minOrderValue: 100,
  usageLimit: 100,
  usageCount: 5,
  active: true,
  expiryDate: '2030-01-01T00:00:00.000Z',
};

test('calculateOrderTotals computes free standard shipping over threshold and tax accurately', () => {
  const res = calculateOrderTotals({
    items: [{ unitPrice: 249, quantity: 1 }],
    deliveryMethod: 'standard',
    settings: mockSettings,
  });
  assert.equal(res.subtotal, 249);
  assert.equal(res.discount, 0);
  assert.equal(res.shippingFee, 0);
  assert.equal(res.tax, 19.92);
  assert.equal(res.total, 268.92);
});

test('calculateOrderTotals applies percentage coupon and charges express shipping', () => {
  const res = calculateOrderTotals({
    items: [{ unitPrice: 200, quantity: 1 }],
    deliveryMethod: 'express',
    coupon: activeCoupon,
    settings: mockSettings,
    now: new Date('2026-06-01T00:00:00.000Z'),
  });
  assert.equal(res.subtotal, 200);
  assert.equal(res.discount, 30);
  assert.equal(res.shippingFee, 35);
  assert.equal(res.tax, 13.6);
  assert.equal(res.total, 218.6);
  assert.equal(res.appliedCouponCode, 'NOVA15');
});

test('isCouponValid rejects expired, inactive, and below-minimum coupons', () => {
  const expired: Coupon = { ...activeCoupon, expiryDate: '2020-01-01T00:00:00.000Z' };
  assert.equal(isCouponValid(expired, 200, new Date('2026-06-01T00:00:00.000Z')).valid, false);
  assert.equal(isCouponValid(activeCoupon, 50, new Date('2026-06-01T00:00:00.000Z')).valid, false);
  assert.equal(isCouponValid({ ...activeCoupon, active: false }, 200).valid, false);
});

test('validateCheckoutInput rejects missing fields and accepts complete checkout form', () => {
  const invalid = validateCheckoutInput({
    fullName: 'A',
    email: 'bad',
    phone: '12',
    country: '',
    state: '',
    city: '',
    postalCode: '',
    street: '',
    deliveryMethod: 'standard',
    paymentMethod: 'cod',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);

  const valid = validateCheckoutInput({
    fullName: 'Aria Mercer',
    email: 'aria@example.com',
    phone: '+1 415 555 0199',
    country: 'United States',
    state: 'CA',
    city: 'San Francisco',
    postalCode: '94107',
    street: '450 Howard Street',
    deliveryMethod: 'standard',
    paymentMethod: 'cod',
  });
  assert.equal(valid.valid, true);
});

test('computeInventoryDeductions deducts both product stock and individual variant stocks safely', () => {
  const product = {
    id: 'headphones',
    name: 'Nova Headphones Pro',
    stock: 10,
    variants: [
      { id: 'obsidian', name: 'Obsidian', colorHex: '#111', skuSuffix: 'OBS', stock: 6 },
      { id: 'volt', name: 'Volt', colorHex: '#C8FF00', skuSuffix: 'VLT', stock: 4 },
    ],
  };

  const ok = computeInventoryDeductions(product, [
    { variantId: 'obsidian', quantity: 2 },
    { variantId: 'volt', quantity: 3 },
  ]);
  assert.equal(ok.error, undefined);
  assert.equal(ok.nextStock, 5);
  assert.equal(ok.nextVariants[0].stock, 4);
  assert.equal(ok.nextVariants[1].stock, 1);

  const fail = computeInventoryDeductions(product, [{ variantId: 'volt', quantity: 5 }]);
  assert.ok(fail.error?.includes('Insufficient stock'));
});

test('server-side product, category, coupon, and store settings validators reject bad inputs', () => {
  assert.equal(validateProductPayload({ name: 'X' }).valid, false);
  assert.equal(
    validateProductPayload({
      name: 'Nova Studio Lamp',
      slug: 'nova-studio-lamp',
      sku: 'NF-LGT-99',
      shortDescription: 'Minimal aluminum desk lamp.',
      description: 'CNC aluminum luminaire for architectural workspaces.',
      categoryId: 'lighting',
      categoryName: 'Lighting',
      images: ['/assets/studio/desk-light.png'],
      price: 129,
      stock: 12,
      variants: [{ id: 'obsidian', name: 'Obsidian', colorHex: '#111', skuSuffix: 'OBS', stock: 12 }],
    }).valid,
    true
  );

  assert.equal(validateCategoryPayload({ name: 'Audio', slug: 'BAD SLUG!' }).valid, false);
  assert.equal(validateCategoryPayload({ name: 'Audio', slug: 'audio' }).valid, true);

  assert.equal(validateCouponPayload({ code: 'NOVA15', type: 'percentage', value: 150, usageLimit: 10 }).valid, false);
  assert.equal(validateCouponPayload({ code: 'NOVA15', type: 'percentage', value: 15, minOrderValue: 50, usageLimit: 10 }).valid, true);

  assert.equal(validateStoreSettingsPayload({ storeName: 'NOVA FORM', currency: 'USD', contactEmail: 'studio@novaform.design', standardShippingFee: 15, expressShippingFee: 35, freeShippingThreshold: 150, taxRate: 0.9 }).valid, false);
  assert.equal(validateStoreSettingsPayload({ storeName: 'NOVA FORM', currency: 'USD', contactEmail: 'studio@novaform.design', standardShippingFee: 15, expressShippingFee: 35, freeShippingThreshold: 150, taxRate: 0.08 }).valid, true);

  assert.equal(validateInventoryUpdatePayload({}).valid, false);
  assert.equal(validateInventoryUpdatePayload({ stock: -2 }).valid, false);
  assert.equal(validateInventoryUpdatePayload({ variants: [{ id: 'v1', name: 'Obsidian', stock: 12 }] }).valid, true);
});

test('filterAndSortProducts filters by category, stock, search, and sorts by price', () => {
  const sample: Product[] = [
    {
      id: 'p1',
      name: 'Nova Headphones Pro',
      slug: 'nova-headphones-pro',
      description: 'Studio ANC',
      shortDescription: 'ANC over-ear',
      categoryId: 'audio',
      categoryName: 'Audio',
      images: ['/a.png'],
      price: 249,
      currency: 'USD',
      sku: 'NF-AUD-01',
      stock: 10,
      variants: [{ id: 'v1', name: 'Obsidian', colorHex: '#151A20', skuSuffix: 'OBS', stock: 10 }],
      rating: 4.9,
      reviewCount: 120,
      featured: true,
      bestseller: true,
      published: true,
    },
    {
      id: 'p2',
      name: 'Nova Buds Air',
      slug: 'nova-buds-air',
      description: 'Earbuds',
      shortDescription: 'Open-fit buds',
      categoryId: 'audio',
      categoryName: 'Audio',
      images: ['/b.png'],
      price: 89,
      currency: 'USD',
      sku: 'NF-AUD-02',
      stock: 0,
      variants: [{ id: 'v2', name: 'Titanium', colorHex: '#A1A8B0', skuSuffix: 'TIT', stock: 0 }],
      rating: 4.5,
      reviewCount: 40,
      featured: false,
      bestseller: false,
      published: true,
    },
  ];
  const out = filterAndSortProducts(sample, {
    category: 'audio',
    search: 'nova',
    minPrice: 0,
    maxPrice: 500,
    color: 'all',
    inStockOnly: true,
    minRating: 4,
    sort: 'price-asc',
  });
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'p1');
});

test('sanitizeText strips unsafe brackets and trims length', () => {
  assert.equal(sanitizeText('  <script>Nova</script>  ', 50), 'scriptNova/script');
});
