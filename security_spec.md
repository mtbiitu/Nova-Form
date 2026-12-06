# NOVA FORM — Security Rules Specification

## 1. Data Invariants
1. **Identity Isolation**: A user may only read/write `/users/{userId}`, `/carts/{userId}`, and `/wishlists/{userId}` when `request.auth.uid == userId` (or `isAdmin()`).
2. **No Self-Privilege Escalation**: Users cannot create `/admins/{uid}` documents or inject `role`/`isAdmin` fields on `/users/{uid}`. Admin access is granted strictly via `/admins/{uid}` or verified bootstrap email (`mtbittu222@gmail.com` with `email_verified == true`).
3. **Catalog Integrity**: Public visitors may only read published products (`published == true`) and active categories (`active == true`). Only admins may create, delete, or alter prices/details of products and categories. Verified customers may only atomically decrement `stock` (>= 0) during purchase.
4. **Order Integrity**: Customers may only create orders belonging to their own `uid` with initial `orderStatus == 'Pending'` and unpaid/pending payment status (`Pending`, `COD Pending`, `Sandbox Authorized`). Customers may never self-mark an order as `Paid` or `Delivered`, and orders can never be deleted.
5. **PII Protection**: Newsletter subscriber emails, user profiles, and order records are never exposed to unauthenticated or non-owner list queries.
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on Firestore writes are strictly enforced against `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated User Profile Read**: `GET /users/user_123` with `auth == null`.
2. **Cross-User PII Read**: `GET /users/user_456` signed in as `user_123`.
3. **Self-Admin Escalation**: `SET /admins/user_123` signed in as non-admin `user_123`.
4. **Shadow Field Injection on User Profile**: `SET /users/user_123` containing extra field `isAdmin: true`.
5. **Unpublished Product Leak**: `GET /products/draft_item` (`published: false`) as anonymous visitor.
6. **Price Manipulation by Customer**: `UPDATE /products/nova-headphones-pro` changing `price: 1` as customer.
7. **Stock Inflation by Customer**: `UPDATE /products/nova-headphones-pro` increasing `stock` from `10` to `999` as customer.
8. **Fake Paid Order Creation**: `CREATE /orders/ord_1` with `paymentStatus: 'Paid'` by customer.
9. **Cross-User Order Scraping**: `LIST /orders` without `where('userId', '==', auth.uid)` as customer.
10. **Order Deletion Attempt**: `DELETE /orders/ord_1` even by owner.
11. **Oversized ID Poisoning**: `SET /carts/<200-char-invalid-id!@#>` signed in.
12. **Unverified Email Spoof Admin**: `SET /products/p1` with token `{ email: 'mtbittu222@gmail.com', email_verified: false }`.
