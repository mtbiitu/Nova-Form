import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  fetchActiveCategories,
  fetchPublishedProducts,
  fetchStoreSettings,
  loadCartFromFirestore,
  loadWishlistFromFirestore,
  syncCartToFirestore,
  syncWishlistToFirestore,
} from '../services/firestoreService';
import { DEFAULT_STORE_SETTINGS, SEED_CATEGORIES, SEED_PRODUCTS } from '../data/seedCatalog';
import type { CartItem, Category, Product, StoreSettings } from '../types/commerce';
import { useAuth } from './AuthContext';

const CART_STORAGE_KEY = 'nf_cart_v1';
const WISHLIST_STORAGE_KEY = 'nf_wishlist_v1';
const RECENT_VIEWED_KEY = 'nf_recent_viewed_v1';
const RECENT_SEARCH_KEY = 'nf_recent_searches_v1';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  storeSettings: StoreSettings;
  catalogLoading: boolean;
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  recentSearches: string[];
  couponCode: string | null;
  isCartOpen: boolean;
  isSearchOpen: boolean;
  toast: ToastState | null;
  setIsCartOpen: (open: boolean) => void;
  setIsSearchOpen: (open: boolean) => void;
  setCouponCode: (code: string | null) => void;
  addToCart: (product: Product, variantId?: string, quantity?: number, openDrawer?: boolean) => boolean;
  updateCartQuantity: (productId: string, variantId: string, quantity: number) => void;
  changeCartVariant: (productId: string, oldVariantId: string, newVariantId: string) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  moveWishlistToCart: (product: Product) => void;
  trackProductView: (productId: string) => void;
  addRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  refreshCatalog: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, accountDisabled } = useAuth();
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_STORAGE_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStorage<string[]>(WISHLIST_STORAGE_KEY, []));
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => readStorage<string[]>(RECENT_VIEWED_KEY, []));
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readStorage<string[]>(RECENT_SEARCH_KEY, []));
  const [couponCode, setCouponCode] = useState<string | null>(null);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const mergedForUidRef = useRef<string | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [prods, cats, settings] = await Promise.all([
        fetchPublishedProducts(),
        fetchActiveCategories(),
        fetchStoreSettings(),
      ]);
      const seedSvgMap = new Map(SEED_PRODUCTS.map((sp) => [sp.id, sp.svgKey]));
      setProducts(
        prods.map((p) => ({
          ...p,
          svgKey: p.svgKey || seedSvgMap.get(p.id),
        }))
      );
      setCategories(cats);
      setStoreSettings(settings);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Persist local guest cart & wishlist
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  // Merge guest cart & wishlist into Firestore, then subscribe to real-time updates
  const verifiedUid = authReady && user && user.emailVerified && !accountDisabled ? user.uid : null;

  useEffect(() => {
    if (!verifiedUid) {
      mergedForUidRef.current = null;
      return;
    }

    let active = true;
    let unsubCart: (() => void) | undefined;
    let unsubWishlist: (() => void) | undefined;

    (async () => {
      if (mergedForUidRef.current !== verifiedUid) {
        mergedForUidRef.current = verifiedUid;
        try {
          const [remoteCart, remoteWishlist] = await Promise.all([
            loadCartFromFirestore(verifiedUid),
            loadWishlistFromFirestore(verifiedUid),
          ]);

          if (!active) return;

          if (remoteCart) {
            setCart((localCart) => {
              const merged = [...remoteCart.items];
              for (const item of localCart) {
                const idx = merged.findIndex(
                  (m) => m.productId === item.productId && m.variantId === item.variantId
                );
                if (idx >= 0) {
                  merged[idx] = {
                    ...merged[idx],
                    quantity: Math.min(merged[idx].maxStock, Math.max(merged[idx].quantity, item.quantity)),
                  };
                } else {
                  merged.push(item);
                }
              }
              if (localCart.length > 0) {
                syncCartToFirestore(verifiedUid, merged, remoteCart.couponCode || couponCode).catch(() => undefined);
              }
              return merged;
            });
            if (remoteCart.couponCode) setCouponCode(remoteCart.couponCode);
          } else {
            syncCartToFirestore(verifiedUid, cart, couponCode).catch(() => undefined);
          }

          if (remoteWishlist) {
            setWishlist((localWish) => {
              const combined = Array.from(new Set([...remoteWishlist, ...localWish])).slice(0, 50);
              if (localWish.length > 0) {
                syncWishlistToFirestore(verifiedUid, combined).catch(() => undefined);
              }
              return combined;
            });
          } else if (wishlist.length > 0) {
            syncWishlistToFirestore(verifiedUid, wishlist).catch(() => undefined);
          }
        } catch {
          // Continue to listeners if initial load fails
        }
      }

      if (!active) return;

      unsubCart = onSnapshot(
        doc(db, 'carts', verifiedUid),
        (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          const data = snap.data() as { items?: CartItem[]; couponCode?: string | null };
          setCart(data.items ?? []);
          setCouponCode(data.couponCode ?? null);
        },
        () => undefined
      );

      unsubWishlist = onSnapshot(
        doc(db, 'wishlists', verifiedUid),
        (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          const data = snap.data() as { productIds?: string[] };
          setWishlist(data.productIds ?? []);
        },
        () => undefined
      );
    })();

    return () => {
      active = false;
      unsubCart?.();
      unsubWishlist?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedUid]);

  const persistCartRemote = useCallback(
    (nextCart: CartItem[], nextCoupon = couponCode) => {
      if (user && user.emailVerified) {
        syncCartToFirestore(user.uid, nextCart, nextCoupon).catch(() => undefined);
      }
    },
    [user, couponCode]
  );

  const persistWishlistRemote = useCallback(
    (nextWishlist: string[]) => {
      if (user && user.emailVerified) {
        syncWishlistToFirestore(user.uid, nextWishlist).catch(() => undefined);
      }
    },
    [user]
  );

  const addToCart = useCallback(
    (product: Product, variantId?: string, quantity = 1, openDrawer = true): boolean => {
      const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
      const vId = variant?.id || 'default';
      const maxStock = Math.min(product.stock, variant ? variant.stock : product.stock);

      if (maxStock <= 0) {
        showToast(`${product.name} is currently out of stock.`, 'error');
        return false;
      }

      let addedOk = true;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id && i.variantId === vId);
        let next: CartItem[];
        if (idx >= 0) {
          const targetQty = prev[idx].quantity + quantity;
          if (targetQty > maxStock) {
            addedOk = false;
            showToast(`Maximum ${maxStock} available for ${product.name}.`, 'error');
            return prev;
          }
          next = prev.map((item, i) => (i === idx ? { ...item, quantity: targetQty, maxStock } : item));
        } else {
          if (quantity > maxStock) {
            addedOk = false;
            showToast(`Only ${maxStock} available for ${product.name}.`, 'error');
            return prev;
          }
          next = [
            ...prev,
            {
              productId: product.id,
              slug: product.slug,
              name: product.name,
              image: product.images[0] || '',
              svgKey: product.svgKey,
              variantId: vId,
              variantName: variant?.name || 'Standard',
              colorHex: variant?.colorHex || '#1F242B',
              price: product.price,
              quantity,
              maxStock,
            },
          ];
        }
        persistCartRemote(next);
        return next;
      });

      if (addedOk) {
        showToast(`Added ${product.name} to bag.`);
        if (openDrawer) setIsCartOpen(true);
      }
      return addedOk;
    },
    [persistCartRemote, showToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, variantId: string, quantity: number) => {
      setCart((prev) => {
        let next: CartItem[];
        if (quantity <= 0) {
          next = prev.filter((i) => !(i.productId === productId && i.variantId === variantId));
        } else {
          next = prev.map((i) => {
            if (i.productId === productId && i.variantId === variantId) {
              const clamped = Math.min(quantity, Math.max(1, i.maxStock));
              if (quantity > i.maxStock) {
                showToast(`Maximum inventory (${i.maxStock}) reached.`, 'info');
              }
              return { ...i, quantity: clamped };
            }
            return i;
          });
        }
        persistCartRemote(next);
        return next;
      });
    },
    [persistCartRemote, showToast]
  );

  const changeCartVariant = useCallback(
    (productId: string, oldVariantId: string, newVariantId: string) => {
      if (oldVariantId === newVariantId) return;
      const prod = products.find((p) => p.id === productId);
      const nextVariant = prod?.variants.find((v) => v.id === newVariantId);
      if (!prod || !nextVariant) return;

      setCart((prev) => {
        const current = prev.find((i) => i.productId === productId && i.variantId === oldVariantId);
        if (!current) return prev;
        const maxStock = Math.min(prod.stock, nextVariant.stock);
        if (maxStock <= 0) {
          showToast(`${nextVariant.name} is out of stock.`, 'error');
          return prev;
        }
        const filtered = prev.filter((i) => !(i.productId === productId && i.variantId === oldVariantId));
        const existingTargetIdx = filtered.findIndex(
          (i) => i.productId === productId && i.variantId === newVariantId
        );
        let next: CartItem[];
        if (existingTargetIdx >= 0) {
          next = filtered.map((item, idx) =>
            idx === existingTargetIdx
              ? { ...item, quantity: Math.min(maxStock, item.quantity + current.quantity), maxStock }
              : item
          );
        } else {
          next = [
            ...filtered,
            {
              ...current,
              variantId: nextVariant.id,
              variantName: nextVariant.name,
              colorHex: nextVariant.colorHex,
              quantity: Math.min(maxStock, current.quantity),
              maxStock,
            },
          ];
        }
        persistCartRemote(next);
        return next;
      });
    },
    [products, persistCartRemote, showToast]
  );

  const removeFromCart = useCallback(
    (productId: string, variantId: string) => {
      setCart((prev) => {
        const next = prev.filter((i) => !(i.productId === productId && i.variantId === variantId));
        persistCartRemote(next);
        return next;
      });
    },
    [persistCartRemote]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setCouponCode(null);
    persistCartRemote([], null);
  }, [persistCartRemote]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev].slice(0, 50);
        persistWishlistRemote(next);
        showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', 'info');
        return next;
      });
    },
    [persistWishlistRemote, showToast]
  );

  const moveWishlistToCart = useCallback(
    (product: Product) => {
      const ok = addToCart(product, product.variants[0]?.id, 1, true);
      if (ok) {
        setWishlist((prev) => {
          const next = prev.filter((id) => id !== product.id);
          persistWishlistRemote(next);
          return next;
        });
      }
    },
    [addToCart, persistWishlistRemote]
  );

  const trackProductView = useCallback((productId: string) => {
    setRecentlyViewed((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        storeSettings,
        catalogLoading,
        cart,
        wishlist,
        recentlyViewed,
        recentSearches,
        couponCode,
        isCartOpen,
        isSearchOpen,
        toast,
        setIsCartOpen,
        setIsSearchOpen,
        setCouponCode,
        addToCart,
        updateCartQuantity,
        changeCartVariant,
        removeFromCart,
        clearCart,
        toggleWishlist,
        moveWishlistToCart,
        trackProductView,
        addRecentSearch,
        clearRecentSearches,
        showToast,
        refreshCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
