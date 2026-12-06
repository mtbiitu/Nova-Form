import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  buildOrderNumber,
  calculateOrderTotals,
  computeInventoryDeductions,
  roundCurrency,
  sanitizeText,
  toDeterministicId,
  validateCategoryPayload,
  validateCheckoutInput,
  validateCouponPayload,
  validateInventoryUpdatePayload,
  validateProductPayload,
  validateStoreSettingsPayload,
} from './src/utils/commerce';
import {
  DEFAULT_STORE_SETTINGS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from './src/data/seedCatalog';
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
} from './src/types/commerce';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SIGNING_SECRET = process.env.ORDER_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
const BOOTSTRAP_ADMIN_EMAIL = 'mtbittu222@gmail.com';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

const fbConfig = loadFirebaseConfig();
const firebaseProjectId = fbConfig.projectId && fbConfig.projectId !== 'remixed-project-id' ? fbConfig.projectId : '';
const firestoreDbId =
  fbConfig.firestoreDatabaseId && fbConfig.firestoreDatabaseId !== 'remixed-firestore-database-id'
    ? fbConfig.firestoreDatabaseId
    : '(default)';

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

// ---------------------------------------------------------------------------
// Firestore REST Value Codec & Atomic Commit Helpers
// ---------------------------------------------------------------------------
function firestoreDocName(collectionPath: string, docId: string): string {
  return `projects/${firebaseProjectId}/databases/${firestoreDbId}/documents/${collectionPath}/${docId}`;
}

function firestoreBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/${encodeURIComponent(firestoreDbId)}/documents`;
}

function decodeFirestoreValue(val: Record<string, unknown>): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] })?.values ?? [];
    return arr.map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields ?? {};
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      obj[k] = decodeFirestoreValue(v);
    }
    return obj;
  }
  return null;
}

function encodeFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map((v) => encodeFirestoreValue(v)),
      },
    };
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') {
      const ms = obj.seconds * 1000 + Math.floor(obj.nanoseconds / 1_000_000);
      return { timestampValue: new Date(ms).toISOString() };
    }
    return {
      mapValue: {
        fields: encodeFirestoreFields(obj),
      },
    };
  }
  return { stringValue: String(val) };
}

function encodeFirestoreFields(obj: Record<string, unknown>): Record<string, Record<string, unknown>> {
  const fields: Record<string, Record<string, unknown>> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    fields[key] = encodeFirestoreValue(val);
  }
  return fields;
}

function decodeFirestoreDocument(doc: { name?: string; fields?: Record<string, Record<string, unknown>> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (doc.fields) {
    for (const [k, v] of Object.entries(doc.fields)) {
      out[k] = decodeFirestoreValue(v);
    }
  }
  if (!out.id && doc.name) {
    out.id = doc.name.split('/').pop();
  }
  return out;
}

async function fetchFirestoreDoc(collectionPath: string, docId: string, bearerToken?: string): Promise<Record<string, unknown> | null> {
  if (!firebaseProjectId) return null;
  const safeId = encodeURIComponent(docId);
  const url = `${firestoreBaseUrl()}/${collectionPath}/${safeId}`;
  const headers: Record<string, string> = {};
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const json = (await res.json()) as { name?: string; fields?: Record<string, Record<string, unknown>> };
    return decodeFirestoreDocument(json);
  } catch {
    return null;
  }
}

async function fetchFirestoreCollection(collectionPath: string, bearerToken?: string): Promise<Record<string, unknown>[]> {
  if (!firebaseProjectId) return [];
  const url = `${firestoreBaseUrl()}/${collectionPath}?pageSize=100`;
  const headers: Record<string, string> = {};
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return [];
    const json = (await res.json()) as { documents?: Array<{ name?: string; fields?: Record<string, Record<string, unknown>> }> };
    return (json.documents ?? []).map(decodeFirestoreDocument);
  } catch {
    return [];
  }
}

interface FirestoreCommitWrite {
  update?: {
    name: string;
    fields: Record<string, Record<string, unknown>>;
  };
  updateMask?: {
    fieldPaths: string[];
  };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue: 'REQUEST_TIME';
  }>;
  currentDocument?: {
    exists: boolean;
  };
  delete?: string;
}

async function commitFirestoreWrites(
  writes: FirestoreCommitWrite[],
  bearerToken?: string
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!firebaseProjectId) {
    return { ok: false, status: 503, error: 'Firebase project is not configured.' };
  }
  const url = `${firestoreBaseUrl()}:commit`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ writes }),
    });
    if (res.ok) {
      return { ok: true, status: res.status };
    }
    const text = await res.text();
    let message = `Firestore rejected write (${res.status}).`;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string; status?: string } };
      message = parsed.error?.message || parsed.error?.status || message;
    } catch {
      if (text) message = text.slice(0, 240);
    }
    return { ok: false, status: res.status, error: message };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : 'Unable to reach Firestore service.',
    };
  }
}

// ---------------------------------------------------------------------------
// Rate Limiting, Auth Middleware & Quote Signing
// ---------------------------------------------------------------------------
const rateWindowMap = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.path}:${req.ip || 'unknown'}`;
    const now = Date.now();
    const record = rateWindowMap.get(key);
    if (!record || record.resetAt <= now) {
      rateWindowMap.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (record.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment before trying again.' });
      return;
    }
    record.count += 1;
    next();
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 20 ? token : null;
}

async function verifyCallerToken(token: string | null): Promise<DecodedIdToken | null> {
  if (!token || !adminApp) return null;
  try {
    return await getAuth(adminApp).verifyIdToken(token);
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
    token: string;
    isAdmin: boolean;
  };
}

async function checkIsAdmin(decoded: DecodedIdToken, token: string): Promise<boolean> {
  if (!decoded.email_verified) return false;
  if (decoded.email === BOOTSTRAP_ADMIN_EMAIL) return true;
  const adminDoc = await fetchFirestoreDoc('admins', decoded.uid, token);
  return Boolean(adminDoc && adminDoc.uid === decoded.uid);
}

async function requireVerifiedUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const decoded = await verifyCallerToken(token);
  if (!decoded || !token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (!decoded.email_verified) {
    res.status(403).json({ error: 'Email verification is required before completing this action.' });
    return;
  }
  const userDoc = await fetchFirestoreDoc('users', decoded.uid, token);
  if (userDoc && userDoc.status === 'disabled') {
    res.status(403).json({ error: 'This account has been disabled by an administrator.' });
    return;
  }
  const isAdmin = await checkIsAdmin(decoded, token);
  req.authUser = {
    uid: decoded.uid,
    email: decoded.email || '',
    emailVerified: true,
    token,
    isAdmin,
  };
  next();
}

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  await requireVerifiedUser(req, res, () => {
    if (!req.authUser?.isAdmin) {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

function signQuotePayload(data: unknown): string {
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyQuotePayload<T>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

async function resolveAuthoritativeCatalog(bearerToken?: string): Promise<{
  products: Product[];
  coupons: Coupon[];
  settings: StoreSettings;
  fromFirestore: boolean;
}> {
  const [liveProducts, liveCoupons, liveSettings] = await Promise.all([
    fetchFirestoreCollection('products', bearerToken),
    fetchFirestoreCollection('coupons', bearerToken),
    fetchFirestoreDoc('storeSettings', 'default', bearerToken),
  ]);

  const fromFirestore = liveProducts.length > 0;
  const products: Product[] = fromFirestore
    ? (liveProducts as unknown as Product[])
    : SEED_PRODUCTS;
  const coupons: Coupon[] =
    liveCoupons.length > 0 ? (liveCoupons as unknown as Coupon[]) : SEED_COUPONS;
  const settings: StoreSettings = liveSettings
    ? ({ ...DEFAULT_STORE_SETTINGS, ...liveSettings } as StoreSettings)
    : DEFAULT_STORE_SETTINGS;

  return { products, coupons, settings, fromFirestore };
}

function sanitizeProductWriteFields(input: Partial<Product>, id: string): Record<string, unknown> {
  const slug = sanitizeText(String(input.slug || toDeterministicId(String(input.name || id)).replace(/_/g, '-')), 160).toLowerCase();
  const variants = (Array.isArray(input.variants) ? input.variants : []).slice(0, 8).map((v) => ({
    id: sanitizeText(String(v.id || toDeterministicId(v.name)), 60),
    name: sanitizeText(String(v.name), 60),
    colorHex: sanitizeText(String(v.colorHex || '#1F242B'), 20),
    skuSuffix: sanitizeText(String(v.skuSuffix || 'STD'), 20).toUpperCase(),
    stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
  }));
  const specs = (Array.isArray(input.specs) ? input.specs : []).slice(0, 12).map((s) => ({
    label: sanitizeText(String(s.label || ''), 80),
    value: sanitizeText(String(s.value || ''), 160),
  })).filter((s) => s.label && s.value);

  return {
    id,
    name: sanitizeText(String(input.name || ''), 160),
    slug,
    description: sanitizeText(String(input.description || ''), 4000),
    shortDescription: sanitizeText(String(input.shortDescription || ''), 300),
    categoryId: sanitizeText(String(input.categoryId || 'audio'), 128),
    categoryName: sanitizeText(String(input.categoryName || 'Audio'), 80),
    images: (Array.isArray(input.images) && input.images.length > 0 ? input.images : ['/assets/studio/headphones-pro.png']).slice(0, 6).map((u) => sanitizeText(String(u), 500)),
    price: roundCurrency(Number(input.price) || 0),
    compareAtPrice: input.compareAtPrice !== null && input.compareAtPrice !== undefined && Number(input.compareAtPrice) > 0
      ? roundCurrency(Number(input.compareAtPrice))
      : null,
    currency: sanitizeText(String(input.currency || 'USD'), 10).toUpperCase(),
    sku: sanitizeText(String(input.sku || ''), 64),
    stock: Math.max(0, Math.floor(Number(input.stock) || 0)),
    variants,
    specs,
    rating: Number.isFinite(Number(input.rating)) ? Math.min(5, Math.max(0, Number(input.rating))) : 5,
    reviewCount: Math.max(0, Math.floor(Number(input.reviewCount) || 0)),
    featured: Boolean(input.featured),
    bestseller: Boolean(input.bestseller),
    published: Boolean(input.published),
    badge: input.badge ? sanitizeText(String(input.badge), 40) : null,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '150kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health & provider configuration discovery (zero secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      firebaseConfigured: Boolean(firebaseProjectId),
      paymentProviders: {
        cod: true,
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
        sslcommerzConfigured: Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASS),
      },
    });
  });

  // Verify Firebase ID token, disabled status & authoritative Admin status
  app.post('/api/auth/verify', rateLimit(40, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    const decoded = await verifyCallerToken(token);
    if (!decoded || !token) {
      res.status(401).json({ error: 'Invalid or missing Firebase ID token.' });
      return;
    }
    const emailVerified = Boolean(decoded.email_verified);
    const userDoc = await fetchFirestoreDoc('users', decoded.uid, token);
    const disabled = Boolean(userDoc && userDoc.status === 'disabled');
    const isAdmin = !disabled && (await checkIsAdmin(decoded, token));

    res.json({
      uid: decoded.uid,
      email: decoded.email || null,
      emailVerified,
      isAdmin,
      disabled,
    });
  });

  // Authoritative Server-Side Checkout Quote & Variant Inventory Check
  app.post('/api/checkout/quote', rateLimit(30, 60_000), async (req, res) => {
    const token = extractBearerToken(req) || undefined;
    const body = req.body as {
      items?: Array<{ productId?: string; variantId?: string; quantity?: number }>;
      deliveryMethod?: DeliveryMethod;
      couponCode?: string;
    };

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25) {
      res.status(400).json({ error: 'Cart must contain between 1 and 25 line items.' });
      return;
    }

    const deliveryMethod: DeliveryMethod = body.deliveryMethod === 'express' ? 'express' : 'standard';
    const { products, coupons, settings } = await resolveAuthoritativeCatalog(token);
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Aggregate per-product lines to verify combined & variant stock accurately
    const groupedByProduct = new Map<string, Array<{ variantId?: string; quantity: number }>>();
    for (const line of body.items) {
      const productId = sanitizeText(String(line.productId ?? ''), 128);
      const qty = Math.floor(Number(line.quantity ?? 0));
      if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Invalid product quantity in cart.' });
        return;
      }
      const list = groupedByProduct.get(productId) || [];
      list.push({ variantId: line.variantId ? sanitizeText(String(line.variantId), 64) : undefined, quantity: qty });
      groupedByProduct.set(productId, list);
    }

    for (const [productId, lines] of groupedByProduct.entries()) {
      const prod = productMap.get(productId);
      if (!prod || !prod.published) {
        res.status(404).json({ error: `Product ${productId} is unavailable.` });
        return;
      }
      const stockCheck = computeInventoryDeductions(prod, lines);
      if (stockCheck.error) {
        res.status(409).json({ error: stockCheck.error });
        return;
      }
    }

    const verifiedItems: Array<{
      productId: string;
      name: string;
      slug: string;
      image: string;
      variantId: string;
      variantName: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      availableStock: number;
    }> = [];

    for (const line of body.items) {
      const productId = sanitizeText(String(line.productId ?? ''), 128);
      const qty = Math.floor(Number(line.quantity ?? 0));
      const product = productMap.get(productId)!;
      const variant =
        product.variants.find((v) => v.id === line.variantId) || product.variants[0];
      const availableStock = Math.min(product.stock, variant ? variant.stock : product.stock);
      const unitPrice = roundCurrency(product.price);
      verifiedItems.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images[0] || '',
        variantId: variant?.id || 'default',
        variantName: variant?.name || 'Standard',
        unitPrice,
        quantity: qty,
        lineTotal: roundCurrency(unitPrice * qty),
        availableStock,
      });
    }

    const normalizedCode = sanitizeText(String(body.couponCode ?? ''), 40).toUpperCase();
    const matchedCoupon = normalizedCode
      ? coupons.find((c) => c.code.toUpperCase() === normalizedCode) || null
      : null;

    const totals = calculateOrderTotals({
      items: verifiedItems,
      deliveryMethod,
      coupon: matchedCoupon,
      settings,
    });

    const quotePayload = {
      items: verifiedItems,
      deliveryMethod,
      totals,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };

    res.json({
      ...quotePayload,
      quoteSignature: signQuotePayload(quotePayload),
    });
  });

  // Protected Payment Session Initialization (Verified Users Only)
  app.post('/api/payments/create-session', rateLimit(20, 60_000), requireVerifiedUser, async (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      quoteSignature?: string;
      idempotencyKey?: string;
      paymentMethod?: PaymentMethod;
      customer?: {
        fullName?: string;
        email?: string;
        phone?: string;
      };
      shippingAddress?: {
        country?: string;
        state?: string;
        city?: string;
        postalCode?: string;
        street?: string;
      };
    };

    const idempotencyKey = sanitizeText(String(body.idempotencyKey ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(idempotencyKey)) {
      res.status(400).json({ error: 'Valid alphanumeric idempotency key is required.' });
      return;
    }

    // Check Firestore directly for idempotent duplicate order
    const existingOrder = await fetchFirestoreDoc('orders', `ord_${idempotencyKey}`, req.authUser?.token);
    if (existingOrder) {
      res.json({
        duplicate: true,
        orderNumber: existingOrder.orderNumber,
        paymentMethod: existingOrder.paymentMethod,
        paymentStatus: existingOrder.paymentStatus,
        order: existingOrder,
      });
      return;
    }

    const quote = body.quoteSignature
      ? verifyQuotePayload<{
          items: Array<{ productId: string; name: string; unitPrice: number; quantity: number }>;
          deliveryMethod: DeliveryMethod;
          totals: { subtotal: number; discount: number; shippingFee: number; tax: number; total: number; appliedCouponCode: string | null };
          expiresAt: number;
        }>(body.quoteSignature)
      : null;

    if (!quote || quote.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Checkout quote expired or invalid. Please review your order again.' });
      return;
    }

    if (!['cod', 'stripe', 'sslcommerz'].includes(String(body.paymentMethod))) {
      res.status(400).json({ error: 'Invalid payment method selected.' });
      return;
    }
    const paymentMethod = body.paymentMethod as PaymentMethod;

    const validation = validateCheckoutInput({
      fullName: body.customer?.fullName || '',
      email: body.customer?.email || '',
      phone: body.customer?.phone || '',
      country: body.shippingAddress?.country || '',
      state: body.shippingAddress?.state || '',
      city: body.shippingAddress?.city || '',
      postalCode: body.shippingAddress?.postalCode || '',
      street: body.shippingAddress?.street || '',
      deliveryMethod: quote.deliveryMethod,
      paymentMethod,
    });

    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete all required checkout fields.', fieldErrors: validation.errors });
      return;
    }

    const orderNumber = buildOrderNumber();

    if (paymentMethod === 'stripe') {
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeKey) {
        res.status(422).json({
          mode: 'unconfigured',
          provider: 'stripe',
          error: 'Stripe payment processing is unavailable because STRIPE_SECRET_KEY is not configured on the server. Please select Cash on Delivery.',
        });
        return;
      }
      try {
        const params = new URLSearchParams();
        params.append('amount', String(Math.round(quote.totals.total * 100)));
        params.append('currency', 'usd');
        params.append('metadata[orderNumber]', orderNumber);
        params.append('metadata[userId]', req.authUser!.uid);
        params.append('metadata[idempotencyKey]', idempotencyKey);
        const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        const stripeJson = (await stripeRes.json()) as { id?: string; client_secret?: string; error?: { message?: string } };
        if (!stripeRes.ok || !stripeJson.id) {
          res.status(502).json({ error: stripeJson.error?.message || 'Stripe gateway rejected the request.' });
          return;
        }
        res.json({
          orderNumber,
          paymentMethod: 'stripe',
          paymentStatus: 'Pending',
          providerSessionId: stripeJson.id,
          clientSecret: stripeJson.client_secret,
          verificationToken: signQuotePayload({
            uid: req.authUser!.uid,
            orderNumber,
            provider: 'stripe',
            paymentIntentId: stripeJson.id,
            paymentStatus: 'Pending',
          }),
        });
        return;
      } catch {
        res.status(502).json({ error: 'Unable to reach Stripe payment gateway.' });
        return;
      }
    }

    if (paymentMethod === 'sslcommerz') {
      const storeId = process.env.SSLCOMMERZ_STORE_ID;
      const storePass = process.env.SSLCOMMERZ_STORE_PASS;
      if (!storeId || !storePass) {
        res.status(422).json({
          mode: 'unconfigured',
          provider: 'sslcommerz',
          error: 'SSLCommerz is unavailable because SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASS are not configured on the server. Please select Cash on Delivery.',
        });
        return;
      }
      const isSandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
      const endpoint = isSandbox
        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
        : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';
      try {
        const form = new URLSearchParams();
        form.append('store_id', storeId);
        form.append('store_passwd', storePass);
        form.append('total_amount', String(quote.totals.total));
        form.append('currency', 'USD');
        form.append('tran_id', orderNumber);
        form.append('success_url', `${process.env.APP_URL || 'http://localhost:3000'}/checkout?status=verify&tran_id=${orderNumber}`);
        form.append('fail_url', `${process.env.APP_URL || 'http://localhost:3000'}/checkout?status=failed`);
        form.append('cancel_url', `${process.env.APP_URL || 'http://localhost:3000'}/checkout?status=cancelled`);
        form.append('cus_name', sanitizeText(body.customer?.fullName || '', 120));
        form.append('cus_email', sanitizeText(body.customer?.email || '', 200));
        form.append('cus_phone', sanitizeText(body.customer?.phone || '', 40));
        form.append('cus_add1', sanitizeText(body.shippingAddress?.street || '', 200));
        form.append('cus_city', sanitizeText(body.shippingAddress?.city || '', 80));
        form.append('cus_country', sanitizeText(body.shippingAddress?.country || '', 80));
        const sslRes = await fetch(endpoint, { method: 'POST', body: form });
        const sslJson = (await sslRes.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
        if (sslJson.status !== 'SUCCESS' || !sslJson.GatewayPageURL) {
          res.status(502).json({ error: sslJson.failedreason || 'SSLCommerz initialization failed.' });
          return;
        }
        res.json({
          orderNumber,
          paymentMethod: 'sslcommerz',
          paymentStatus: 'Pending',
          gatewayUrl: sslJson.GatewayPageURL,
          verificationToken: signQuotePayload({
            uid: req.authUser!.uid,
            orderNumber,
            provider: 'sslcommerz',
            paymentStatus: 'Pending',
          }),
        });
        return;
      } catch {
        res.status(502).json({ error: 'Unable to reach SSLCommerz gateway.' });
        return;
      }
    }

    // Cash on Delivery (COD Pending)
    res.json({
      orderNumber,
      paymentMethod: 'cod',
      paymentStatus: 'COD Pending',
      verificationToken: signQuotePayload({
        uid: req.authUser!.uid,
        orderNumber,
        provider: 'cod',
        paymentStatus: 'COD Pending',
      }),
    });
  });

  // Trusted Server-Side Payment Verification
  app.post('/api/payments/verify', rateLimit(20, 60_000), requireVerifiedUser, async (req: AuthenticatedRequest, res) => {
    const { verificationToken } = req.body as { verificationToken?: string };
    const decoded = verificationToken
      ? verifyQuotePayload<{ uid: string; orderNumber: string; provider: string; paymentIntentId?: string; paymentStatus?: string }>(verificationToken)
      : null;
    if (!decoded || decoded.uid !== req.authUser?.uid) {
      res.status(400).json({ verified: false, error: 'Invalid payment verification signature.' });
      return;
    }

    if (decoded.provider === 'stripe' && decoded.paymentIntentId && process.env.STRIPE_SECRET_KEY) {
      const piRes = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(decoded.paymentIntentId)}`, {
        headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
      });
      const piJson = (await piRes.json()) as { status?: string };
      res.json({
        verified: piJson.status === 'succeeded',
        paymentStatus: piJson.status === 'succeeded' ? 'Paid' : 'Pending',
        orderNumber: decoded.orderNumber,
      });
      return;
    }

    res.json({
      verified: true,
      paymentStatus: decoded.paymentStatus || 'COD Pending',
      orderNumber: decoded.orderNumber,
    });
  });

  // Protected Real Atomic Order Creation Endpoint (Persists Order, Deducts Product & Variant Stock, Increments Coupon, Clears Cart)
  app.post('/api/orders', rateLimit(20, 60_000), requireVerifiedUser, async (req: AuthenticatedRequest, res) => {
    const caller = req.authUser!;
    const body = req.body as {
      quoteSignature?: string;
      verificationToken?: string;
      idempotencyKey?: string;
      paymentMethod?: PaymentMethod;
      customer?: { fullName?: string; email?: string; phone?: string };
      shippingAddress?: { country?: string; state?: string; city?: string; postalCode?: string; street?: string };
    };

    const idempotencyKey = sanitizeText(String(body.idempotencyKey ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(idempotencyKey)) {
      res.status(400).json({ error: 'Valid idempotency key is required.' });
      return;
    }
    const orderId = `ord_${idempotencyKey}`;

    const existingOrder = await fetchFirestoreDoc('orders', orderId, caller.token);
    if (existingOrder) {
      res.json({ duplicate: true, order: existingOrder });
      return;
    }

    const quote = body.quoteSignature
      ? verifyQuotePayload<{
          items: Array<{
            productId: string;
            name: string;
            slug: string;
            image: string;
            variantId: string;
            variantName: string;
            unitPrice: number;
            quantity: number;
            lineTotal: number;
          }>;
          deliveryMethod: DeliveryMethod;
          totals: {
            subtotal: number;
            discount: number;
            shippingFee: number;
            tax: number;
            total: number;
            appliedCouponCode: string | null;
          };
          expiresAt: number;
        }>(body.quoteSignature)
      : null;

    if (!quote || quote.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Checkout quote expired or invalid.' });
      return;
    }

    const paymentAuth = body.verificationToken
      ? verifyQuotePayload<{ uid: string; orderNumber: string; provider: PaymentMethod; paymentStatus: PaymentStatus }>(
          body.verificationToken
        )
      : null;

    if (!paymentAuth || paymentAuth.uid !== caller.uid) {
      res.status(400).json({ error: 'Invalid payment session signature.' });
      return;
    }

    const validation = validateCheckoutInput({
      fullName: body.customer?.fullName || '',
      email: body.customer?.email || '',
      phone: body.customer?.phone || '',
      country: body.shippingAddress?.country || '',
      state: body.shippingAddress?.state || '',
      city: body.shippingAddress?.city || '',
      postalCode: body.shippingAddress?.postalCode || '',
      street: body.shippingAddress?.street || '',
      deliveryMethod: quote.deliveryMethod,
      paymentMethod: paymentAuth.provider,
    });

    if (!validation.valid) {
      res.status(400).json({ error: 'Please complete all required checkout fields.', fieldErrors: validation.errors });
      return;
    }

    // Re-read authoritative live Firestore products & coupons before atomic commit
    const groupedLines = new Map<string, Array<{ variantId?: string; quantity: number }>>();
    for (const item of quote.items) {
      const list = groupedLines.get(item.productId) || [];
      list.push({ variantId: item.variantId, quantity: item.quantity });
      groupedLines.set(item.productId, list);
    }

    const writes: FirestoreCommitWrite[] = [];

    for (const [productId, lines] of groupedLines.entries()) {
      const liveProd = (await fetchFirestoreDoc('products', productId, caller.token)) as Product | null;
      if (liveProd) {
        const deduction = computeInventoryDeductions(liveProd, lines);
        if (deduction.error) {
          res.status(409).json({ error: deduction.error });
          return;
        }
        writes.push({
          update: {
            name: firestoreDocName('products', productId),
            fields: encodeFirestoreFields({
              stock: deduction.nextStock,
              variants: deduction.nextVariants,
            }),
          },
          updateMask: { fieldPaths: ['stock', 'variants'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        });
      }
    }

    if (quote.totals.appliedCouponCode) {
      const liveCoupons = (await fetchFirestoreCollection('coupons', caller.token)) as unknown as Coupon[];
      const matched = liveCoupons.find(
        (c) => c.code.toUpperCase() === quote.totals.appliedCouponCode?.toUpperCase()
      );
      if (matched) {
        if (!matched.active || matched.usageCount >= matched.usageLimit) {
          res.status(409).json({ error: `Coupon ${matched.code} is no longer valid.` });
          return;
        }
        writes.push({
          update: {
            name: firestoreDocName('coupons', matched.id),
            fields: encodeFirestoreFields({
              usageCount: matched.usageCount + 1,
            }),
          },
          updateMask: { fieldPaths: ['usageCount'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        });
      }
    }

    const initialPaymentStatus: PaymentStatus =
      paymentAuth.provider === 'cod' ? 'COD Pending' : 'Pending';

    const orderPayload: Omit<Order, 'createdAt' | 'updatedAt'> = {
      id: orderId,
      orderNumber: paymentAuth.orderNumber,
      userId: caller.uid,
      customer: {
        fullName: sanitizeText(body.customer?.fullName || '', 120),
        email: sanitizeText(body.customer?.email || '', 200),
        phone: sanitizeText(body.customer?.phone || '', 40),
      },
      items: quote.items.map((it) => ({
        productId: it.productId,
        name: sanitizeText(it.name, 160),
        slug: sanitizeText(it.slug, 160),
        image: sanitizeText(it.image, 500),
        variantId: sanitizeText(it.variantId, 64),
        variantName: sanitizeText(it.variantName, 80),
        unitPrice: roundCurrency(it.unitPrice),
        quantity: Math.floor(it.quantity),
        lineTotal: roundCurrency(it.lineTotal),
      })),
      shippingAddress: {
        country: sanitizeText(body.shippingAddress?.country || '', 80),
        state: sanitizeText(body.shippingAddress?.state || '', 80),
        city: sanitizeText(body.shippingAddress?.city || '', 80),
        postalCode: sanitizeText(body.shippingAddress?.postalCode || '', 30),
        street: sanitizeText(body.shippingAddress?.street || '', 200),
      },
      deliveryMethod: quote.deliveryMethod,
      paymentMethod: paymentAuth.provider,
      paymentStatus: initialPaymentStatus,
      orderStatus: 'Pending',
      couponCode: quote.totals.appliedCouponCode,
      subtotal: roundCurrency(quote.totals.subtotal),
      discount: roundCurrency(quote.totals.discount),
      shippingFee: roundCurrency(quote.totals.shippingFee),
      tax: roundCurrency(quote.totals.tax),
      total: roundCurrency(quote.totals.total),
      trackingNumber: null,
      idempotencyKey,
    };

    writes.push({
      update: {
        name: firestoreDocName('orders', orderId),
        fields: encodeFirestoreFields(orderPayload as unknown as Record<string, unknown>),
      },
      currentDocument: { exists: false },
      updateTransforms: [
        { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
      ],
    });

    // Clear user's persistent cart atomically
    writes.push({
      update: {
        name: firestoreDocName('carts', caller.uid),
        fields: encodeFirestoreFields({
          userId: caller.uid,
          items: [],
          couponCode: null,
        }),
      },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    });

    const commitRes = await commitFirestoreWrites(writes, caller.token);
    if (!commitRes.ok) {
      res.status(commitRes.status === 409 ? 409 : 400).json({
        error: commitRes.error || 'Could not commit order to database.',
      });
      return;
    }

    const createdOrder: Order = {
      ...orderPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    res.status(201).json({ order: createdOrder });
  });

  // Protected Customer Order Cancellation
  app.post('/api/orders/:orderId/cancel', rateLimit(20, 60_000), requireVerifiedUser, async (req: AuthenticatedRequest, res) => {
    const caller = req.authUser!;
    const orderId = sanitizeText(String(req.params.orderId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(orderId)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const existingOrder = (await fetchFirestoreDoc('orders', orderId, caller.token)) as Order | null;
    if (!existingOrder) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (existingOrder.userId !== caller.uid) {
      res.status(403).json({ error: 'You do not have permission to cancel this order.' });
      return;
    }
    if (existingOrder.orderStatus !== 'Pending') {
      res.status(409).json({ error: 'Only pending orders can be cancelled.' });
      return;
    }

    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('orders', orderId),
            fields: encodeFirestoreFields({ orderStatus: 'Cancelled' }),
          },
          updateMask: { fieldPaths: ['orderStatus'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      caller.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to cancel order.' });
      return;
    }
    res.json({ cancelled: true, orderId });
  });

  // Real Firestore Newsletter Subscription Endpoint (no mock cache)
  app.post('/api/newsletter/subscribe', rateLimit(15, 60_000), async (req, res) => {
    const body = req.body as { email?: string; source?: string };
    const email = sanitizeText(String(body?.email ?? ''), 200).toLowerCase();
    const source = sanitizeText(String(body?.source ?? 'website'), 60) || 'website';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const id = toDeterministicId(email);
    const commitRes = await commitFirestoreWrites([
      {
        update: {
          name: firestoreDocName('newsletterSubscribers', id),
          fields: encodeFirestoreFields({ id, email, source }),
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'subscribedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ]);

    if (!commitRes.ok) {
      const msg = (commitRes.error || '').toLowerCase();
      if (commitRes.status === 409 || msg.includes('already exists') || msg.includes('permission')) {
        res.status(409).json({ duplicate: true, message: 'This email is already subscribed to NOVA FORM updates.' });
        return;
      }
      res.status(502).json({ error: commitRes.error || 'Could not save subscription.' });
      return;
    }

    res.status(201).json({
      subscribed: true,
      id,
      email,
      message: 'Welcome to NOVA FORM. You are subscribed to release dispatches.',
    });
  });

  // -------------------------------------------------------------------------
  // Protected Admin APIs (requireAdmin + Server Validation + Firestore Commit)
  // -------------------------------------------------------------------------
  app.get('/api/admin/overview', rateLimit(40, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const token = req.authUser!.token;
    const [products, categories, orders, customers, coupons, settings] = await Promise.all([
      fetchFirestoreCollection('products', token),
      fetchFirestoreCollection('categories', token),
      fetchFirestoreCollection('orders', token),
      fetchFirestoreCollection('users', token),
      fetchFirestoreCollection('coupons', token),
      fetchFirestoreDoc('storeSettings', 'default', token),
    ]);
    res.json({
      products,
      categories,
      orders,
      customers,
      coupons,
      settings: settings ? { ...DEFAULT_STORE_SETTINGS, ...settings } : DEFAULT_STORE_SETTINGS,
    });
  });

  app.post('/api/admin/seed', rateLimit(10, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const token = req.authUser!.token;
    const writes: FirestoreCommitWrite[] = [];

    for (const cat of SEED_CATEGORIES) {
      writes.push({
        update: {
          name: firestoreDocName('categories', cat.id),
          fields: encodeFirestoreFields(cat as unknown as Record<string, unknown>),
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      });
    }

    for (const prod of SEED_PRODUCTS) {
      const clean = sanitizeProductWriteFields(
        {
          ...prod,
          images: prod.images.length > 0 ? prod.images : [`/assets/studio/${prod.id}.png`],
        },
        prod.id
      );
      writes.push({
        update: {
          name: firestoreDocName('products', prod.id),
          fields: encodeFirestoreFields(clean),
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      });
    }

    for (const cp of SEED_COUPONS) {
      writes.push({
        update: {
          name: firestoreDocName('coupons', cp.id),
          fields: encodeFirestoreFields(cp as unknown as Record<string, unknown>),
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      });
    }

    writes.push({
      update: {
        name: firestoreDocName('storeSettings', 'default'),
        fields: encodeFirestoreFields(DEFAULT_STORE_SETTINGS as unknown as Record<string, unknown>),
      },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    });

    const commitRes = await commitFirestoreWrites(writes, token);
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Failed to seed catalog.' });
      return;
    }
    res.json({
      seededCount: SEED_PRODUCTS.length + SEED_CATEGORIES.length + SEED_COUPONS.length + 1,
    });
  });

  app.post('/api/admin/products', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const input = req.body as Partial<Product>;
    const slug = sanitizeText(String(input.slug || toDeterministicId(String(input.name || '')).replace(/_/g, '-')), 160).toLowerCase();
    const id = sanitizeText(String(input.id || slug), 128);
    const validation = validateProductPayload({ ...input, slug, id });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const clean = sanitizeProductWriteFields({ ...input, slug }, id);
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('products', id),
            fields: encodeFirestoreFields(clean),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(commitRes.status === 409 ? 409 : 400).json({ error: commitRes.error || 'Unable to create product.' });
      return;
    }
    res.status(201).json({ product: clean });
  });

  app.put('/api/admin/products/:productId', rateLimit(40, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const productId = sanitizeText(String(req.params.productId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const input = req.body as Partial<Product>;
    const slug = sanitizeText(String(input.slug || productId), 160).toLowerCase();
    const validation = validateProductPayload({ ...input, slug, id: productId });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const clean = sanitizeProductWriteFields({ ...input, slug }, productId);
    const { id: _id, ...editableFields } = clean;
    void _id;

    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('products', productId),
            fields: encodeFirestoreFields(editableFields),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: Object.keys(editableFields) },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update product.' });
      return;
    }
    res.json({ product: clean });
  });

  app.delete('/api/admin/products/:productId', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const productId = sanitizeText(String(req.params.productId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const commitRes = await commitFirestoreWrites(
      [{ delete: firestoreDocName('products', productId) }],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to delete product.' });
      return;
    }
    res.json({ deleted: true, id: productId });
  });

  app.patch('/api/admin/products/:productId/inventory', rateLimit(60, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const productId = sanitizeText(String(req.params.productId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const body = req.body as { stock?: number; variants?: Product['variants'] };
    const validation = validateInventoryUpdatePayload(body);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const existing = (await fetchFirestoreDoc('products', productId, req.authUser!.token)) as Product | null;
    if (!existing) {
      res.status(404).json({ error: 'Product not found in Firestore.' });
      return;
    }

    const sanitizedVariants = Array.isArray(body.variants)
      ? body.variants.map((v) => ({
          id: sanitizeText(String(v.id || toDeterministicId(v.name)), 60),
          name: sanitizeText(String(v.name), 60),
          colorHex: sanitizeText(String(v.colorHex || '#1F242B'), 20),
          skuSuffix: sanitizeText(String(v.skuSuffix || 'STD'), 20).toUpperCase(),
          stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
        }))
      : existing.variants || [];

    const nextStock =
      sanitizedVariants.length > 0 && Array.isArray(body.variants)
        ? sanitizedVariants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Math.floor(Number(body.stock ?? existing.stock) || 0));

    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('products', productId),
            fields: encodeFirestoreFields({
              stock: nextStock,
              variants: sanitizedVariants,
            }),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: ['stock', 'variants'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update inventory.' });
      return;
    }
    res.json({ id: productId, stock: nextStock, variants: sanitizedVariants });
  });

  app.post('/api/admin/categories', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const input = req.body as Partial<Category>;
    const slug = sanitizeText(String(input.slug || toDeterministicId(String(input.name || '')).replace(/_/g, '-')), 80).toLowerCase();
    const id = sanitizeText(String(input.id || slug), 128);
    const validation = validateCategoryPayload({ ...input, slug, id });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const clean = {
      id,
      name: sanitizeText(String(input.name || ''), 80),
      slug,
      description: sanitizeText(String(input.description || ''), 500),
      image: sanitizeText(String(input.image || '/assets/studio/headphones-pro.png'), 500),
      active: input.active !== false,
      sortOrder: Math.max(0, Math.min(9999, Number(input.sortOrder ?? 1))),
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('categories', id),
            fields: encodeFirestoreFields(clean),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to create category.' });
      return;
    }
    res.status(201).json({ category: clean });
  });

  app.put('/api/admin/categories/:categoryId', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const categoryId = sanitizeText(String(req.params.categoryId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(categoryId)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const input = req.body as Partial<Category>;
    const slug = sanitizeText(String(input.slug || categoryId), 80).toLowerCase();
    const validation = validateCategoryPayload({ ...input, slug, id: categoryId });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const editableFields = {
      name: sanitizeText(String(input.name || ''), 80),
      slug,
      description: sanitizeText(String(input.description || ''), 500),
      image: sanitizeText(String(input.image || '/assets/studio/headphones-pro.png'), 500),
      active: input.active !== false,
      sortOrder: Math.max(0, Math.min(9999, Number(input.sortOrder ?? 1))),
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('categories', categoryId),
            fields: encodeFirestoreFields(editableFields),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: Object.keys(editableFields) },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update category.' });
      return;
    }
    res.json({ category: { id: categoryId, ...editableFields } });
  });

  app.delete('/api/admin/categories/:categoryId', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const categoryId = sanitizeText(String(req.params.categoryId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(categoryId)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const commitRes = await commitFirestoreWrites(
      [{ delete: firestoreDocName('categories', categoryId) }],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to delete category.' });
      return;
    }
    res.json({ deleted: true, id: categoryId });
  });

  app.patch('/api/admin/orders/:orderId', rateLimit(40, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const orderId = sanitizeText(String(req.params.orderId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(orderId)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const body = req.body as { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string | null };
    const allowedStatuses: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];
    const allowedPayStatuses: PaymentStatus[] = ['Pending', 'COD Pending', 'Paid', 'Failed', 'Refunded'];
    if (!body.orderStatus || !allowedStatuses.includes(body.orderStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    if (!body.paymentStatus || !allowedPayStatuses.includes(body.paymentStatus)) {
      res.status(400).json({ error: 'Invalid payment status.' });
      return;
    }
    const editableFields = {
      orderStatus: body.orderStatus,
      paymentStatus: body.paymentStatus,
      trackingNumber: body.trackingNumber ? sanitizeText(String(body.trackingNumber), 120) : null,
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('orders', orderId),
            fields: encodeFirestoreFields(editableFields),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: ['orderStatus', 'paymentStatus', 'trackingNumber'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update order.' });
      return;
    }
    res.json({ updated: true, ...editableFields });
  });

  app.patch('/api/admin/customers/:uid/status', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const uid = sanitizeText(String(req.params.uid ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
      res.status(400).json({ error: 'Invalid customer UID.' });
      return;
    }
    const { status } = req.body as { status?: 'active' | 'disabled' };
    if (status !== 'active' && status !== 'disabled') {
      res.status(400).json({ error: 'Customer status must be active or disabled.' });
      return;
    }
    if (uid === req.authUser!.uid && status === 'disabled') {
      res.status(400).json({ error: 'Administrators cannot disable their own account.' });
      return;
    }
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('users', uid),
            fields: encodeFirestoreFields({ status }),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: ['status'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update customer status.' });
      return;
    }
    res.json({ uid, status });
  });

  app.post('/api/admin/coupons', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const input = req.body as Partial<Coupon>;
    const code = sanitizeText(String(input.code ?? ''), 40).toUpperCase();
    const id = sanitizeText(String(input.id || code.toLowerCase()), 128);
    const validation = validateCouponPayload({ ...input, code, id });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const clean = {
      id,
      code,
      type: input.type as 'percentage' | 'fixed',
      value: roundCurrency(Number(input.value)),
      minOrderValue: roundCurrency(Number(input.minOrderValue ?? 0)),
      expiryDate: input.expiryDate ? sanitizeText(String(input.expiryDate), 40) : null,
      usageLimit: Math.floor(Number(input.usageLimit)),
      usageCount: Math.max(0, Math.floor(Number(input.usageCount ?? 0))),
      active: input.active !== false,
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('coupons', id),
            fields: encodeFirestoreFields(clean),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to create coupon.' });
      return;
    }
    res.status(201).json({ coupon: clean });
  });

  app.put('/api/admin/coupons/:couponId', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const couponId = sanitizeText(String(req.params.couponId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(couponId)) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    const input = req.body as Partial<Coupon>;
    const code = sanitizeText(String(input.code ?? ''), 40).toUpperCase();
    const validation = validateCouponPayload({ ...input, code, id: couponId });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const editableFields = {
      code,
      type: input.type as 'percentage' | 'fixed',
      value: roundCurrency(Number(input.value)),
      minOrderValue: roundCurrency(Number(input.minOrderValue ?? 0)),
      expiryDate: input.expiryDate ? sanitizeText(String(input.expiryDate), 40) : null,
      usageLimit: Math.floor(Number(input.usageLimit)),
      usageCount: Math.max(0, Math.floor(Number(input.usageCount ?? 0))),
      active: input.active !== false,
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('coupons', couponId),
            fields: encodeFirestoreFields(editableFields),
          },
          currentDocument: { exists: true },
          updateMask: { fieldPaths: Object.keys(editableFields) },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to update coupon.' });
      return;
    }
    res.json({ coupon: { id: couponId, ...editableFields } });
  });

  app.delete('/api/admin/coupons/:couponId', rateLimit(30, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const couponId = sanitizeText(String(req.params.couponId ?? ''), 128);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(couponId)) {
      res.status(400).json({ error: 'Invalid coupon ID.' });
      return;
    }
    const commitRes = await commitFirestoreWrites(
      [{ delete: firestoreDocName('coupons', couponId) }],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to delete coupon.' });
      return;
    }
    res.json({ deleted: true, id: couponId });
  });

  app.put('/api/admin/settings', rateLimit(20, 60_000), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const input = req.body as Partial<StoreSettings>;
    const validation = validateStoreSettingsPayload(input);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const clean: StoreSettings = {
      id: 'default',
      storeName: sanitizeText(String(input.storeName ?? 'NOVA FORM'), 100),
      tagline: sanitizeText(String(input.tagline ?? ''), 200),
      currency: sanitizeText(String(input.currency ?? 'USD'), 10).toUpperCase(),
      standardShippingFee: roundCurrency(Number(input.standardShippingFee)),
      expressShippingFee: roundCurrency(Number(input.expressShippingFee)),
      freeShippingThreshold: roundCurrency(Number(input.freeShippingThreshold)),
      taxRate: Number(input.taxRate),
      contactEmail: sanitizeText(String(input.contactEmail ?? ''), 200),
      supportPhone: sanitizeText(String(input.supportPhone ?? ''), 40),
      socialLinks: {
        instagram: sanitizeText(String(input.socialLinks?.instagram ?? DEFAULT_STORE_SETTINGS.socialLinks?.instagram ?? ''), 300),
        x: sanitizeText(String(input.socialLinks?.x ?? DEFAULT_STORE_SETTINGS.socialLinks?.x ?? ''), 300),
        youtube: sanitizeText(String(input.socialLinks?.youtube ?? DEFAULT_STORE_SETTINGS.socialLinks?.youtube ?? ''), 300),
      },
      policies: {
        shipping: sanitizeText(String(input.policies?.shipping ?? DEFAULT_STORE_SETTINGS.policies?.shipping ?? ''), 2000),
        returns: sanitizeText(String(input.policies?.returns ?? DEFAULT_STORE_SETTINGS.policies?.returns ?? ''), 2000),
        privacy: sanitizeText(String(input.policies?.privacy ?? DEFAULT_STORE_SETTINGS.policies?.privacy ?? ''), 2000),
        terms: sanitizeText(String(input.policies?.terms ?? DEFAULT_STORE_SETTINGS.policies?.terms ?? ''), 2000),
      },
    };
    const commitRes = await commitFirestoreWrites(
      [
        {
          update: {
            name: firestoreDocName('storeSettings', 'default'),
            fields: encodeFirestoreFields(clean as unknown as Record<string, unknown>),
          },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      req.authUser!.token
    );
    if (!commitRes.ok) {
      res.status(400).json({ error: commitRes.error || 'Unable to save store settings.' });
      return;
    }
    res.json({ settings: clean });
  });

  // SEO robots.txt & sitemap.xml
  app.get('/robots.txt', (_req, res) => {
    const base = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : 'https://novaform.design';
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\nSitemap: ${base}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (_req, res) => {
    const base = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : 'https://novaform.design';
    const staticRoutes = ['/', '/shop', '/studio', '/journal', '/search', '/policies/shipping', '/policies/returns', '/policies/privacy', '/policies/terms'];
    const productRoutes = SEED_PRODUCTS.map((p) => `/product/${p.slug}`);
    const urls = [...staticRoutes, ...productRoutes]
      .map((u) => `  <url><loc>${base}${u}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOVA FORM server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
