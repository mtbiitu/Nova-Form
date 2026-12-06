export interface ProductVariant {
  id: string;
  name: string;
  colorHex: string;
  skuSuffix: string;
  stock: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  categoryId: string;
  categoryName: string;
  images: string[];
  svgKey?: string;
  price: number;
  compareAtPrice?: number | null;
  currency: string;
  sku: string;
  stock: number;
  variants: ProductVariant[];
  specs?: ProductSpec[];
  rating: number;
  reviewCount: number;
  featured: boolean;
  bestseller: boolean;
  published: boolean;
  badge?: string | null;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  active: boolean;
  sortOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  svgKey?: string;
  variantId: string;
  variantName: string;
  colorHex: string;
  price: number;
  quantity: number;
  maxStock: number;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  postalCode: string;
  street: string;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  addresses?: Address[];
  status: 'active' | 'disabled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DeliveryMethod = 'standard' | 'express';
export type PaymentMethod = 'cod' | 'stripe' | 'sslcommerz';
export type PaymentStatus = 'Pending' | 'COD Pending' | 'Paid' | 'Failed' | 'Refunded';
export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Refunded';

export interface OrderItem {
  productId: string;
  name: string;
  slug: string;
  image: string;
  variantId: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
  };
  items: OrderItem[];
  shippingAddress: {
    country: string;
    state: string;
    city: string;
    postalCode: string;
    street: string;
  };
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  couponCode?: string | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  trackingNumber?: string | null;
  idempotencyKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderValue: number;
  expiryDate?: string | null;
  usageLimit: number;
  usageCount: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt?: unknown;
}

export interface StoreSettings {
  id: string;
  storeName: string;
  tagline?: string;
  currency: string;
  standardShippingFee: number;
  expressShippingFee: number;
  freeShippingThreshold: number;
  taxRate: number;
  contactEmail: string;
  supportPhone?: string;
  socialLinks?: {
    instagram?: string;
    x?: string;
    youtube?: string;
  };
  policies?: {
    shipping?: string;
    returns?: string;
    privacy?: string;
    terms?: string;
  };
  updatedAt?: unknown;
}

export type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity' | 'rating';

export interface ProductFilterState {
  category: string;
  search: string;
  minPrice: number;
  maxPrice: number;
  color: string;
  inStockOnly: boolean;
  minRating: number;
  sort: SortOption;
}
