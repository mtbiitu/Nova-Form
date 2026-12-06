import { auth } from '../lib/firebase';
import type {
  Category,
  Coupon,
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/commerce';

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required. Please sign in.');
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function apiRequest<T>(url: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const baseHeaders = authenticated
    ? await getAuthHeader()
    : { 'Content-Type': 'application/json' };
  const res = await fetch(url, {
    ...options,
    headers: {
      ...baseHeaders,
      ...(options.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function placeVerifiedOrderApi(payload: {
  quoteSignature: string;
  verificationToken: string;
  idempotencyKey: string;
  paymentMethod: PaymentMethod;
  customer: { fullName: string; email: string; phone: string };
  shippingAddress: { country: string; state: string; city: string; postalCode: string; street: string };
}): Promise<{ order: Order; duplicate?: boolean }> {
  return apiRequest('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelPendingOrderApi(orderId: string): Promise<{ cancelled: boolean; orderId: string }> {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
  });
}

export async function createPaymentSessionApi(payload: {
  quoteSignature: string;
  idempotencyKey: string;
  paymentMethod: PaymentMethod;
  customer: { fullName: string; email: string; phone: string };
  shippingAddress: { country: string; state: string; city: string; postalCode: string; street: string };
}) {
  return apiRequest<{
    orderNumber?: string;
    paymentMethod?: PaymentMethod;
    paymentStatus?: PaymentStatus;
    verificationToken?: string;
    gatewayUrl?: string;
    duplicate?: boolean;
    order?: Order;
  }>('/api/payments/create-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function verifyPaymentSessionApi(verificationToken: string) {
  return apiRequest<{ verified: boolean; paymentStatus: PaymentStatus; orderNumber: string }>(
    '/api/payments/verify',
    {
      method: 'POST',
      body: JSON.stringify({ verificationToken }),
    }
  );
}

// ---------------------------------------------------------------------------
// Admin Protected Backend APIs
// ---------------------------------------------------------------------------
export async function fetchAdminOverviewApi(): Promise<{
  products: Product[];
  categories: Category[];
  orders: Order[];
  customers: UserProfile[];
  coupons: Coupon[];
  settings: StoreSettings;
}> {
  return apiRequest('/api/admin/overview', { method: 'GET' });
}

export async function seedCatalogApi(): Promise<{ seededCount: number }> {
  return apiRequest('/api/admin/seed', { method: 'POST' });
}

export async function saveProductAdminApi(product: Product, isNew: boolean): Promise<{ product: Product }> {
  if (isNew) {
    return apiRequest('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(product),
    });
  }
  return apiRequest(`/api/admin/products/${encodeURIComponent(product.id)}`, {
    method: 'PUT',
    body: JSON.stringify(product),
  });
}

export async function deleteProductAdminApi(productId: string): Promise<void> {
  await apiRequest(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
}

export async function updateProductInventoryAdminApi(
  productId: string,
  payload: { stock?: number; variants?: Product['variants'] }
): Promise<{ id: string; stock: number; variants: Product['variants'] }> {
  return apiRequest(`/api/admin/products/${encodeURIComponent(productId)}/inventory`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function saveCategoryAdminApi(cat: Category, isNew: boolean): Promise<{ category: Category }> {
  if (isNew) {
    return apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    });
  }
  return apiRequest(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
    method: 'PUT',
    body: JSON.stringify(cat),
  });
}

export async function deleteCategoryAdminApi(categoryId: string): Promise<void> {
  await apiRequest(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
    method: 'DELETE',
  });
}

export async function updateOrderAdminApi(
  orderId: string,
  updates: { orderStatus: OrderStatus; paymentStatus: PaymentStatus; trackingNumber: string | null }
): Promise<void> {
  await apiRequest(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function updateCustomerStatusAdminApi(uid: string, status: 'active' | 'disabled'): Promise<void> {
  await apiRequest(`/api/admin/customers/${encodeURIComponent(uid)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function saveCouponAdminApi(coupon: Coupon, isNew: boolean): Promise<{ coupon: Coupon }> {
  if (isNew) {
    return apiRequest('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(coupon),
    });
  }
  return apiRequest(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
    method: 'PUT',
    body: JSON.stringify(coupon),
  });
}

export async function deleteCouponAdminApi(couponId: string): Promise<void> {
  await apiRequest(`/api/admin/coupons/${encodeURIComponent(couponId)}`, {
    method: 'DELETE',
  });
}

export async function saveStoreSettingsAdminApi(settings: StoreSettings): Promise<{ settings: StoreSettings }> {
  return apiRequest('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export type { DeliveryMethod };
