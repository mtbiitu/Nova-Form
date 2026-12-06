import type { Coupon, DeliveryMethod, PaymentMethod, Product, ProductFilterState, StoreSettings } from '../types/commerce';

export interface QuoteLineInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface CalculatedTotals {
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  appliedCouponCode: string | null;
  couponMessage?: string;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sanitizeText(input: string, maxLen = 200): string {
  return String(input ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isCouponValid(coupon: Coupon | null | undefined, subtotal: number, now = new Date()): { valid: boolean; reason?: string } {
  if (!coupon) return { valid: false, reason: 'Coupon code not found.' };
  if (!coupon.active) return { valid: false, reason: 'This coupon is currently inactive.' };
  if (coupon.usageCount >= coupon.usageLimit) return { valid: false, reason: 'This coupon has reached its usage limit.' };
  if (coupon.expiryDate) {
    const expiry = new Date(coupon.expiryDate);
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < now.getTime()) {
      return { valid: false, reason: 'This coupon has expired.' };
    }
  }
  if (subtotal < coupon.minOrderValue) {
    return { valid: false, reason: `Minimum order of $${coupon.minOrderValue.toFixed(2)} required.` };
  }
  return { valid: true };
}

export function calculateOrderTotals(params: {
  items: Array<{ unitPrice: number; quantity: number }>;
  deliveryMethod: DeliveryMethod;
  coupon?: Coupon | null;
  settings: Pick<StoreSettings, 'standardShippingFee' | 'expressShippingFee' | 'freeShippingThreshold' | 'taxRate'>;
  now?: Date;
}): CalculatedTotals {
  const { items, deliveryMethod, coupon, settings, now } = params;
  const subtotal = roundCurrency(
    items.reduce((sum, item) => {
      const qty = Math.max(0, Math.floor(item.quantity));
      const price = Math.max(0, Number(item.unitPrice));
      return sum + price * qty;
    }, 0)
  );

  let discount = 0;
  let appliedCouponCode: string | null = null;
  let couponMessage: string | undefined;

  if (coupon) {
    const validity = isCouponValid(coupon, subtotal, now);
    if (validity.valid) {
      if (coupon.type === 'percentage') {
        discount = roundCurrency(Math.min(subtotal, subtotal * (coupon.value / 100)));
      } else {
        discount = roundCurrency(Math.min(subtotal, coupon.value));
      }
      appliedCouponCode = coupon.code;
    } else {
      couponMessage = validity.reason;
    }
  }

  const discountedSubtotal = roundCurrency(Math.max(0, subtotal - discount));
  let shippingFee = 0;
  if (discountedSubtotal > 0) {
    if (deliveryMethod === 'express') {
      shippingFee = roundCurrency(settings.expressShippingFee);
    } else {
      shippingFee = discountedSubtotal >= settings.freeShippingThreshold ? 0 : roundCurrency(settings.standardShippingFee);
    }
  }

  const tax = roundCurrency(discountedSubtotal * Math.max(0, settings.taxRate));
  const total = roundCurrency(discountedSubtotal + shippingFee + tax);

  return {
    subtotal,
    discount,
    shippingFee,
    tax,
    total,
    appliedCouponCode,
    couponMessage,
  };
}

export interface CheckoutValidationInput {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  postalCode: string;
  street: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
}

export function validateCheckoutInput(input: CheckoutValidationInput): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (sanitizeText(input.fullName, 120).length < 2) errors.fullName = 'Full name is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.email ?? '').trim())) errors.email = 'Valid email address is required.';
  if (sanitizeText(input.phone, 40).replace(/[^0-9+() -]/g, '').length < 6) errors.phone = 'Valid phone number is required.';
  if (sanitizeText(input.country, 80).length < 2) errors.country = 'Country is required.';
  if (sanitizeText(input.state, 80).length < 2) errors.state = 'State or region is required.';
  if (sanitizeText(input.city, 80).length < 2) errors.city = 'City is required.';
  if (sanitizeText(input.postalCode, 30).length < 3) errors.postalCode = 'Postal code is required.';
  if (sanitizeText(input.street, 200).length < 4) errors.street = 'Street address is required.';
  if (!['standard', 'express'].includes(input.deliveryMethod)) errors.deliveryMethod = 'Invalid delivery method.';
  if (!['cod', 'stripe', 'sslcommerz'].includes(input.paymentMethod)) errors.paymentMethod = 'Invalid payment method.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function computeInventoryDeductions(
  product: Pick<Product, 'id' | 'name' | 'stock' | 'variants'>,
  lines: Array<{ variantId?: string; quantity: number }>
): { nextStock: number; nextVariants: Product['variants']; error?: string } {
  let nextStock = Math.max(0, Math.floor(Number(product.stock) || 0));
  const nextVariants = (product.variants || []).map((v) => ({
    ...v,
    stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
  }));

  let totalQty = 0;
  for (const line of lines) {
    const qty = Math.floor(Number(line.quantity) || 0);
    if (qty < 1) {
      return { nextStock, nextVariants, error: `Invalid quantity for ${product.name}.` };
    }
    totalQty += qty;
  }

  if (totalQty > nextStock) {
    return {
      nextStock,
      nextVariants,
      error: `Insufficient stock for ${product.name}. Available: ${nextStock}`,
    };
  }

  for (const line of lines) {
    const qty = Math.floor(Number(line.quantity) || 0);
    if (nextVariants.length > 0) {
      const targetIdx = line.variantId
        ? nextVariants.findIndex((v) => v.id === line.variantId)
        : 0;
      const idx = targetIdx >= 0 ? targetIdx : 0;
      if (nextVariants[idx].stock < qty) {
        return {
          nextStock,
          nextVariants,
          error: `Insufficient stock for ${product.name} (${nextVariants[idx].name}). Available: ${nextVariants[idx].stock}`,
        };
      }
      nextVariants[idx] = {
        ...nextVariants[idx],
        stock: nextVariants[idx].stock - qty,
      };
    }
    nextStock -= qty;
  }

  return { nextStock, nextVariants };
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_SLUG_REGEX = /^[a-z0-9-]{1,160}$/;
const VALID_COUPON_REGEX = /^[A-Z0-9_-]{2,40}$/;

export function validateProductPayload(input: Partial<Product>): { valid: boolean; error?: string } {
  const name = sanitizeText(String(input.name ?? ''), 160);
  const slug = sanitizeText(String(input.slug ?? ''), 160).toLowerCase();
  const sku = sanitizeText(String(input.sku ?? ''), 64);
  const shortDesc = sanitizeText(String(input.shortDescription ?? ''), 300);
  const desc = sanitizeText(String(input.description ?? ''), 4000);
  const categoryId = sanitizeText(String(input.categoryId ?? ''), 128);
  const categoryName = sanitizeText(String(input.categoryName ?? ''), 80);

  if (name.length < 2) return { valid: false, error: 'Product name must be at least 2 characters.' };
  if (!VALID_SLUG_REGEX.test(slug)) return { valid: false, error: 'Product slug must contain lowercase letters, numbers, or hyphens.' };
  if (sku.length < 2) return { valid: false, error: 'SKU is required.' };
  if (shortDesc.length < 2) return { valid: false, error: 'Short summary is required.' };
  if (desc.length < 2) return { valid: false, error: 'Product description is required.' };
  if (!VALID_ID_REGEX.test(categoryId) || !categoryName) return { valid: false, error: 'Valid category is required.' };
  if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 6 || !String(input.images[0] || '').trim()) {
    return { valid: false, error: 'At least one product image URL is required (max 6).' };
  }
  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0 || price > 1000000) {
    return { valid: false, error: 'Price must be between 0 and 1,000,000.' };
  }
  if (input.compareAtPrice !== undefined && input.compareAtPrice !== null) {
    const cap = Number(input.compareAtPrice);
    if (!Number.isFinite(cap) || cap < 0 || cap > 1000000) {
      return { valid: false, error: 'Compare-at price must be a valid positive number.' };
    }
  }
  const stock = Number(input.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
    return { valid: false, error: 'Stock must be a non-negative integer.' };
  }
  if (!Array.isArray(input.variants) || input.variants.length > 8) {
    return { valid: false, error: 'Variants must be an array of up to 8 finishes.' };
  }
  for (const v of input.variants) {
    if (!v || !sanitizeText(v.name, 60) || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) {
      return { valid: false, error: 'Each variant must have a name and non-negative integer stock.' };
    }
  }
  return { valid: true };
}

export function validateInventoryUpdatePayload(input: {
  stock?: unknown;
  variants?: Array<{ id?: unknown; name?: unknown; colorHex?: unknown; skuSuffix?: unknown; stock?: unknown }>;
}): { valid: boolean; error?: string } {
  if (input.variants !== undefined) {
    if (!Array.isArray(input.variants) || input.variants.length > 8) {
      return { valid: false, error: 'Variants must be an array of up to 8 finishes.' };
    }
    for (const v of input.variants) {
      const qty = Number(v?.stock);
      if (!v || !sanitizeText(String(v.name ?? ''), 60) || !Number.isInteger(qty) || qty < 0 || qty > 1000000) {
        return { valid: false, error: 'Each variant must have a name and a non-negative integer stock (max 1,000,000).' };
      }
    }
  }
  if (input.stock !== undefined) {
    const stock = Number(input.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
      return { valid: false, error: 'Stock must be a non-negative integer (max 1,000,000).' };
    }
  }
  if (input.stock === undefined && input.variants === undefined) {
    return { valid: false, error: 'Provide stock or variants to update inventory.' };
  }
  return { valid: true };
}

export function validateCategoryPayload(input: { id?: string; name?: string; slug?: string }): { valid: boolean; error?: string } {
  const name = sanitizeText(String(input.name ?? ''), 80);
  const slug = sanitizeText(String(input.slug ?? ''), 80).toLowerCase();
  if (name.length < 1) return { valid: false, error: 'Category name is required.' };
  if (!VALID_SLUG_REGEX.test(slug) || slug.length > 80) {
    return { valid: false, error: 'Category slug must use lowercase letters, numbers, or hyphens.' };
  }
  return { valid: true };
}

export function validateCouponPayload(input: Partial<Coupon>): { valid: boolean; error?: string } {
  const code = sanitizeText(String(input.code ?? ''), 40).toUpperCase();
  if (!VALID_COUPON_REGEX.test(code)) {
    return { valid: false, error: 'Coupon code must be 2–40 uppercase letters, digits, hyphens, or underscores.' };
  }
  if (input.type !== 'percentage' && input.type !== 'fixed') {
    return { valid: false, error: 'Coupon type must be percentage or fixed.' };
  }
  const val = Number(input.value);
  if (!Number.isFinite(val) || val <= 0 || val > 100000 || (input.type === 'percentage' && val > 100)) {
    return { valid: false, error: 'Coupon discount value is out of range.' };
  }
  const minVal = Number(input.minOrderValue ?? 0);
  if (!Number.isFinite(minVal) || minVal < 0) {
    return { valid: false, error: 'Minimum order value must be 0 or greater.' };
  }
  const limit = Number(input.usageLimit);
  if (!Number.isInteger(limit) || limit < 1) {
    return { valid: false, error: 'Usage limit must be at least 1.' };
  }
  return { valid: true };
}

export function validateStoreSettingsPayload(input: Partial<StoreSettings>): { valid: boolean; error?: string } {
  const storeName = sanitizeText(String(input.storeName ?? ''), 100);
  const currency = sanitizeText(String(input.currency ?? ''), 10);
  const contactEmail = sanitizeText(String(input.contactEmail ?? ''), 200);
  if (storeName.length < 1) return { valid: false, error: 'Store name is required.' };
  if (currency.length < 3) return { valid: false, error: 'Valid currency code is required.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return { valid: false, error: 'Valid contact email is required.' };
  const std = Number(input.standardShippingFee);
  const exp = Number(input.expressShippingFee);
  const free = Number(input.freeShippingThreshold);
  const tax = Number(input.taxRate);
  if (!Number.isFinite(std) || std < 0 || !Number.isFinite(exp) || exp < 0 || !Number.isFinite(free) || free < 0) {
    return { valid: false, error: 'Shipping fees and thresholds must be zero or positive.' };
  }
  if (!Number.isFinite(tax) || tax < 0 || tax > 0.5) {
    return { valid: false, error: 'Tax rate must be between 0 and 0.50.' };
  }
  return { valid: true };
}

export function filterAndSortProducts(products: Product[], filters: ProductFilterState, includeUnpublished = false): Product[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (!includeUnpublished && !p.published) return false;
    if (filters.category && filters.category !== 'all' && p.categoryId !== filters.category && p.categoryName.toLowerCase() !== filters.category.toLowerCase()) {
      return false;
    }
    if (p.price < filters.minPrice || p.price > filters.maxPrice) return false;
    if (filters.inStockOnly && p.stock <= 0) return false;
    if (p.rating < filters.minRating) return false;
    if (filters.color && filters.color !== 'all') {
      const hasColor = p.variants.some((v) => v.name.toLowerCase().includes(filters.color.toLowerCase()));
      if (!hasColor) return false;
    }
    if (q) {
      const hay = `${p.name} ${p.shortDescription} ${p.categoryName} ${p.sku}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'popularity':
      sorted.sort((a, b) => (b.bestseller ? 1 : 0) - (a.bestseller ? 1 : 0) || b.reviewCount - a.reviewCount);
      break;
    case 'newest':
    default:
      sorted.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
      break;
  }
  return sorted;
}

export function buildOrderNumber(date = new Date()): string {
  const y = date.getUTCFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `NF-${y}-${rand}`;
}

export function toDeterministicId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || 'item';
}
