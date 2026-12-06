import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_STORE_SETTINGS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from '../data/seedCatalog';
import type {
  CartItem,
  Category,
  Coupon,
  Order,
  Product,
  Review,
  StoreSettings,
  UserProfile,
} from '../types/commerce';
import { computeInventoryDeductions, toDeterministicId } from '../utils/commerce';

export async function fetchPublishedProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(60));
    const snap = await getDocs(q);
    if (snap.empty) return SEED_PRODUCTS;
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product);
  } catch (error) {
    console.warn('Using fallback catalog while Firestore is unavailable:', error);
    return SEED_PRODUCTS;
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActiveCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) return SEED_CATEGORIES;
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Category)
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  } catch {
    return SEED_CATEGORIES;
  }
}

export async function fetchAllCategoriesAdmin(): Promise<Category[]> {
  const path = 'categories';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Category);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'storeSettings/default';
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'default'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    return { ...DEFAULT_STORE_SETTINGS, ...snap.data() } as StoreSettings;
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function fetchProductReviews(productId: string): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('productId', '==', productId), limit(30));
    const snap = await getDocs(q);
    const seedFallback = SEED_REVIEWS.filter((r) => r.productId === productId);
    if (snap.empty) return seedFallback;
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Review);
  } catch {
    return SEED_REVIEWS.filter((r) => r.productId === productId);
  }
}

export async function hasUserPurchasedProduct(uid: string, productId: string): Promise<boolean> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.some((d) => {
      const ord = d.data() as Order;
      return (
        ord.orderStatus !== 'Cancelled' &&
        ord.items?.some((it) => it.productId === productId)
      );
    });
  } catch {
    return false;
  }
}

export async function submitProductReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<Review> {
  const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `reviews/${id}`;
  try {
    const payload = {
      ...review,
      id,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'reviews', id), payload);
    return { ...review, id, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupCouponByCode(code: string): Promise<Coupon | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  try {
    const q = query(collection(db, 'coupons'), where('code', '==', normalized), where('active', '==', true), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return { id: snap.docs[0].id, ...snap.docs[0].data() } as Coupon;
    }
  } catch {
    // Fallback to seed coupons if not seeded yet
  }
  return SEED_COUPONS.find((c) => c.code === normalized && c.active) ?? null;
}

export async function ensureUserProfile(uid: string, email: string, displayName: string): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const newProfile: UserProfile = {
      uid,
      email,
      displayName: displayName || email.split('@')[0] || 'Nova Member',
      phone: '',
      addresses: [],
      status: 'active',
    };
    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Pick<UserProfile, 'displayName' | 'phone' | 'addresses'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const existing = snap.data() as UserProfile;
    await setDoc(ref, {
      ...existing,
      displayName: updates.displayName,
      phone: updates.phone ?? '',
      addresses: (updates.addresses ?? []).slice(0, 5),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncCartToFirestore(uid: string, items: CartItem[], couponCode?: string | null): Promise<void> {
  const path = `carts/${uid}`;
  try {
    await setDoc(doc(db, 'carts', uid), {
      userId: uid,
      items: items.slice(0, 30),
      couponCode: couponCode ?? null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCartFromFirestore(uid: string): Promise<{ items: CartItem[]; couponCode: string | null } | null> {
  const path = `carts/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'carts', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { items?: CartItem[]; couponCode?: string | null };
    return { items: data.items ?? [], couponCode: data.couponCode ?? null };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncWishlistToFirestore(uid: string, productIds: string[]): Promise<void> {
  const path = `wishlists/${uid}`;
  try {
    await setDoc(doc(db, 'wishlists', uid), {
      userId: uid,
      productIds: productIds.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadWishlistFromFirestore(uid: string): Promise<string[] | null> {
  const path = `wishlists/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'wishlists', uid));
    if (!snap.exists()) return null;
    return (snap.data() as { productIds?: string[] }).productIds ?? [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function commitOrderTransaction(order: Omit<Order, 'createdAt' | 'updatedAt'>): Promise<Order> {
  const orderPath = `orders/${order.id}`;
  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'orders', order.id);
      const existingOrder = await tx.get(orderRef);
      if (existingOrder.exists()) {
        return; // Idempotent guard
      }

      const grouped = new Map<string, Array<{ variantId?: string; quantity: number }>>();
      for (const item of order.items) {
        const arr = grouped.get(item.productId) || [];
        arr.push({ variantId: item.variantId, quantity: item.quantity });
        grouped.set(item.productId, arr);
      }

      const productReads = await Promise.all(
        Array.from(grouped.keys()).map(async (productId) => {
          const pRef = doc(db, 'products', productId);
          const pSnap = await tx.get(pRef);
          return { productId, pRef, pSnap };
        })
      );

      let couponSnapData: { ref: ReturnType<typeof doc>; data: Coupon } | null = null;
      if (order.couponCode) {
        const couponRef = doc(db, 'coupons', order.couponCode.toLowerCase());
        const couponSnap = await tx.get(couponRef);
        if (couponSnap.exists()) {
          couponSnapData = { ref: couponRef, data: couponSnap.data() as Coupon };
        }
      }

      for (const { productId, pRef, pSnap } of productReads) {
        if (pSnap.exists()) {
          const pData = pSnap.data() as Product;
          const deduction = computeInventoryDeductions(pData, grouped.get(productId) || []);
          if (deduction.error) {
            throw new Error(deduction.error);
          }
          tx.update(pRef, {
            stock: deduction.nextStock,
            variants: deduction.nextVariants,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (couponSnapData && couponSnapData.data.active && couponSnapData.data.usageCount < couponSnapData.data.usageLimit) {
        tx.update(couponSnapData.ref, {
          usageCount: couponSnapData.data.usageCount + 1,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(orderRef, {
        ...order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    return {
      ...order,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
  } catch (error) {
    try {
      const qFallback = query(collection(db, path), where('userId', '==', uid), limit(50));
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
    } catch {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}

export async function cancelPendingOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const ref = doc(db, 'orders', orderId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Order;
    if (data.orderStatus !== 'Pending') {
      throw new Error('Only pending orders can be cancelled.');
    }
    await setDoc(ref, {
      ...data,
      orderStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveNewsletterToFirestore(email: string, source = 'homepage'): Promise<'subscribed' | 'duplicate'> {
  const id = toDeterministicId(email);
  const path = `newsletterSubscribers/${id}`;
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), {
      id,
      email: email.trim().toLowerCase(),
      source,
      subscribedAt: serverTimestamp(),
    });
    return 'subscribed';
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied') || msg.includes('already-exists')) {
      return 'duplicate';
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations (protected by firestore.rules isAdmin())
// ---------------------------------------------------------------------------
export async function seedCatalogToFirestore(): Promise<{ seededCount: number }> {
  const batch = writeBatch(db);
  try {
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const prod of SEED_PRODUCTS) {
      const { svgKey: _omitSvg, ...cleanProd } = prod;
      void _omitSvg;
      batch.set(doc(db, 'products', prod.id), {
        ...cleanProd,
        images: prod.images.length > 0 ? prod.images : [`/assets/studio/${prod.id}.png`],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const coupon of SEED_COUPONS) {
      batch.set(doc(db, 'coupons', coupon.id), {
        ...coupon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'storeSettings', 'default'), {
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { seededCount: SEED_PRODUCTS.length + SEED_CATEGORIES.length + SEED_COUPONS.length + 1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/seed');
  }
}

export async function upsertProductAdmin(product: Product, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const { svgKey: _omit, ...rest } = product;
    void _omit;
    const ref = doc(db, 'products', product.id);
    if (isNew) {
      await setDoc(ref, {
        ...rest,
        images: rest.images.length ? rest.images : ['/assets/studio/headphones-pro.png'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      const createdAt = existing.exists() ? existing.data().createdAt : serverTimestamp();
      await setDoc(ref, {
        ...rest,
        images: rest.images.length ? rest.images : ['/assets/studio/headphones-pro.png'],
        createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCategoryAdmin(cat: Category, isNew: boolean): Promise<void> {
  const path = `categories/${cat.id}`;
  try {
    const ref = doc(db, 'categories', cat.id);
    const existing = isNew ? null : await getDoc(ref);
    await setDoc(ref, {
      ...cat,
      createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategoryAdmin(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: Pick<Order, 'orderStatus' | 'paymentStatus' | 'trackingNumber'>
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const ref = doc(db, 'orders', orderId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await setDoc(ref, {
      ...snap.data(),
      orderStatus: updates.orderStatus,
      paymentStatus: updates.paymentStatus,
      trackingNumber: updates.trackingNumber ?? null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCustomerStatusAdmin(uid: string, status: 'active' | 'disabled'): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await setDoc(ref, {
      ...snap.data(),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllCouponsAdmin(): Promise<Coupon[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCouponAdmin(coupon: Coupon, isNew: boolean): Promise<void> {
  const path = `coupons/${coupon.id}`;
  try {
    const ref = doc(db, 'coupons', coupon.id);
    const existing = isNew ? null : await getDoc(ref);
    await setDoc(ref, {
      ...coupon,
      createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCouponAdmin(couponId: string): Promise<void> {
  const path = `coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStoreSettingsAdmin(settings: StoreSettings): Promise<void> {
  const path = `storeSettings/${settings.id}`;
  try {
    await setDoc(doc(db, 'storeSettings', settings.id), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
