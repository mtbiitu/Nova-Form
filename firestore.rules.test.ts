import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces rules_version 2 and default deny safety net', () => {
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules secures all 11 blueprint collections plus test connection', () => {
  const requiredMatches = [
    '/admins/{userId}',
    '/users/{userId}',
    '/categories/{categoryId}',
    '/products/{productId}',
    '/orders/{orderId}',
    '/carts/{userId}',
    '/wishlists/{userId}',
    '/coupons/{couponId}',
    '/reviews/{reviewId}',
    '/newsletterSubscribers/{subscriberId}',
    '/storeSettings/{settingId}',
  ];
  for (const m of requiredMatches) {
    assert.ok(rules.includes(m), `Missing match block for ${m}`);
  }
});

test('firestore.rules blocks unverified email spoofing and enforces validation helpers', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /isActiveUser\(\)/);
  assert.match(rules, /isValidProduct\(incoming\(\)\)/);
  assert.match(rules, /isValidOrder\(incoming\(\)\)/);
  assert.match(rules, /isValidUserProfile\(incoming\(\)\)/);
  assert.match(rules, /hasOnly\(\['stock', 'variants', 'updatedAt'\]\)/);
  assert.doesNotMatch(rules, /sandbox_card/);
  assert.match(rules, /allow delete: if false;/);
});
