import crypto from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCustomerOrdersCookieValue,
  createOrderAccessToken,
  createStaffSessionToken,
  getCustomerOrderIdsFromToken,
  verifyOrderAccessToken,
  verifyShopPasscode,
  verifyStaffSessionToken,
  verifyZionaPosSyncToken,
} from "../src/lib/auth";
import {
  calculatePurchaseLineTotals,
  computeProductTotalBaseStock,
  parseCatalogCsv,
} from "../src/lib/inventory-rules";
import { detectImageMimeFromBytes } from "../src/lib/image-validation";
import {
  canTransitionOrderStatus,
  generateOrderNumber,
  mergeOrderItems,
  roundMoney,
} from "../src/lib/order-rules";
import { checkRateLimit } from "../src/lib/rate-limit";
import {
  toPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../src/lib/razorpay";
import { buildUpiPaymentLink } from "../src/lib/upi";

const TEST_SECRET = "unit-test-secret-key-at-least-32-chars";

test("staff session token verifies for matching tenant and rejects tampered or wrong tenant", () => {
  const token = createStaffSessionToken("everything2u", TEST_SECRET);
  const valid = verifyStaffSessionToken(token, TEST_SECRET, "everything2u");
  assert.equal(valid?.tenantSlug, "everything2u");

  const wrongTenant = verifyStaffSessionToken(token, TEST_SECRET, "other-store");
  assert.equal(wrongTenant, null);

  const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
  assert.equal(verifyStaffSessionToken(tampered, TEST_SECRET), null);
});

test("customer orders cookie deduplicates and rejects tampering", () => {
  const c1 = buildCustomerOrdersCookieValue([], "ord_1", TEST_SECRET);
  const c2 = buildCustomerOrdersCookieValue(
    getCustomerOrderIdsFromToken(c1, TEST_SECRET),
    "ord_2",
    TEST_SECRET
  );
  const c3 = buildCustomerOrdersCookieValue(
    getCustomerOrderIdsFromToken(c2, TEST_SECRET),
    "ord_1",
    TEST_SECRET
  );
  assert.deepEqual(getCustomerOrderIdsFromToken(c3, TEST_SECRET), [
    "ord_1",
    "ord_2",
  ]);

  assert.deepEqual(getCustomerOrderIdsFromToken(`${c3}x`, TEST_SECRET), []);
});

test("order access token validates only matching orderId", () => {
  const token = createOrderAccessToken("ord_abc", TEST_SECRET);
  assert.equal(verifyOrderAccessToken("ord_abc", token, TEST_SECRET), true);
  assert.equal(verifyOrderAccessToken("ord_other", token, TEST_SECRET), false);
});

test("verifyShopPasscode fails closed when env var is missing and validates when set", () => {
  const prev = process.env.SHOP_ADMIN_PASSWORD;
  delete process.env.SHOP_ADMIN_PASSWORD;
  const misconfigured = verifyShopPasscode("everything2u", "anything");
  assert.equal(misconfigured.ok, false);
  assert.equal(misconfigured.misconfigured, true);

  process.env.SHOP_ADMIN_PASSWORD = "correct-horse-battery";
  assert.equal(verifyShopPasscode("everything2u", "wrong").ok, false);
  assert.equal(
    verifyShopPasscode("everything2u", "correct-horse-battery").ok,
    true
  );

  if (prev !== undefined) {
    process.env.SHOP_ADMIN_PASSWORD = prev;
  } else {
    delete process.env.SHOP_ADMIN_PASSWORD;
  }
});

test("order status state machine enforces valid forward transitions and terminal states", () => {
  assert.equal(canTransitionOrderStatus("PLACED", "PACKING"), true);
  assert.equal(canTransitionOrderStatus("PLACED", "CANCELLED"), true);
  assert.equal(canTransitionOrderStatus("PACKING", "OUT_FOR_DELIVERY"), true);
  assert.equal(canTransitionOrderStatus("OUT_FOR_DELIVERY", "DELIVERED"), true);

  assert.equal(canTransitionOrderStatus("DELIVERED", "PLACED"), false);
  assert.equal(canTransitionOrderStatus("DELIVERED", "CANCELLED"), false);
  assert.equal(canTransitionOrderStatus("CANCELLED", "PACKING"), false);
  assert.equal(canTransitionOrderStatus("CANCELLED", "DELIVERED"), false);
});

test("mergeOrderItems combines duplicate variant quantities and sorts deterministically", () => {
  const merged = mergeOrderItems([
    { productId: "p2", variantId: "v_b", quantity: 2 },
    { productId: "p1", variantId: "v_a", quantity: 1 },
    { productId: "p2", variantId: "v_b", quantity: 3 },
  ]);
  assert.deepEqual(merged, [
    { productId: "p1", variantId: "v_a", quantity: 1 },
    { productId: "p2", variantId: "v_b", quantity: 5 },
  ]);
});

test("generateOrderNumber produces unique formatted order numbers", () => {
  const a = generateOrderNumber("everything2u", new Date("2026-12-19T00:00:00Z"));
  const b = generateOrderNumber("everything2u", new Date("2026-12-19T00:00:00Z"));
  assert.match(a, /^ZM-EVE-261219-[0-9A-F]{6}$/);
  assert.notEqual(a, b);
});

test("roundMoney avoids binary floating point drift", () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(99.955), 99.96);
});

test("checkRateLimit enforces maxRequests within window", () => {
  const key = `test-limit-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);
});

test("buildUpiPaymentLink builds valid NPCI query string", () => {
  const link = buildUpiPaymentLink({
    upiId: "shop@okaxis",
    payeeName: "Everything2U",
    amount: 249.5,
    transactionNote: "Order ZM-1",
    transactionRef: "ZM-1",
  });
  assert.ok(link.startsWith("upi://pay?"));
  assert.ok(link.includes("pa=shop%40okaxis"));
  assert.ok(link.includes("am=249.50"));
  assert.ok(link.includes("cu=INR"));
});

test("toPaise converts INR accurately and rejects non-positive amounts", () => {
  assert.equal(toPaise(249.5), 24950);
  assert.equal(toPaise(19.99), 1999);
  assert.throws(() => toPaise(0));
  assert.throws(() => toPaise(-10));
});

test("verifyRazorpayPaymentSignature validates authentic signatures and rejects tampering", () => {
  const secret = "rzp_test_secret_123456";
  const razorpayOrderId = "order_P9abc123";
  const razorpayPaymentId = "pay_P9xyz789";
  const validSig = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: validSig,
      keySecret: secret,
    }),
    true
  );

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId: "order_tampered",
      razorpayPaymentId,
      razorpaySignature: validSig,
      keySecret: secret,
    }),
    false
  );

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: `${validSig.slice(0, -1)}0`,
      keySecret: secret,
    }),
    false
  );
});

test("verifyRazorpayWebhookSignature validates raw webhook payload signature", () => {
  const webhookSecret = "whsec_test_secret_abcdef";
  const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
  const validSig = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  assert.equal(
    verifyRazorpayWebhookSignature({
      rawBody,
      signature: validSig,
      webhookSecret,
    }),
    true
  );

  assert.equal(
    verifyRazorpayWebhookSignature({
      rawBody: rawBody + " ",
      signature: validSig,
      webhookSecret,
    }),
    false
  );
});

test("calculatePurchaseLineTotals computes GST and line total accurately", () => {
  const res = calculatePurchaseLineTotals({
    quantity: 12,
    costPrice: 82.5,
    gstRate: 5,
  });
  assert.equal(res.taxableAmount, 990);
  assert.equal(res.gstAmount, 49.5);
  assert.equal(res.lineTotal, 1039.5);
});

test("computeProductTotalBaseStock sums pack quantities into base units", () => {
  const total = computeProductTotalBaseStock([
    { stockCount: 10, quantityMultiplier: 0.5 },
    { stockCount: 4, quantityMultiplier: 5 },
  ]);
  assert.equal(total, 25);
});

test("parseCatalogCsv parses valid rows and catches sellingPrice > mrp errors", () => {
  const csv = [
    "name,brand,category,variantLabel,quantityMultiplier,baseUnit,costPrice,mrp,sellingPrice,stockCount,gstRate",
    'Palakkadan Matta Rice,Nirapara,"Staples, Rice & Dal",5 kg,5,KG,260,340,310,20,5',
    "Bad Item,Test,Dairy & Bakery,1 Pack,1,PCS,50,80,95,5,5",
  ].join("\n");
  const { rows, errors } = parseCatalogCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, "Palakkadan Matta Rice");
  assert.equal(rows[0].stockCount, 20);
  assert.equal(errors.length, 1);
});

test("verifyZionaPosSyncToken fails closed when unconfigured and accepts valid Bearer token", () => {
  const prev = process.env.ZIONAPOS_SYNC_SECRET;
  delete process.env.ZIONAPOS_SYNC_SECRET;
  assert.equal(verifyZionaPosSyncToken("Bearer anything").misconfigured, true);

  process.env.ZIONAPOS_SYNC_SECRET = "zionapos-sync-secret-at-least-16";
  assert.equal(verifyZionaPosSyncToken("Bearer zionapos-sync-secret-at-least-16").ok, true);
  assert.equal(verifyZionaPosSyncToken("Bearer wrong-secret").ok, false);

  if (prev !== undefined) {
    process.env.ZIONAPOS_SYNC_SECRET = prev;
  } else {
    delete process.env.ZIONAPOS_SYNC_SECRET;
  }
});

test("detectImageMimeFromBytes validates WebP, JPEG, and PNG magic bytes and rejects fake payloads", () => {
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const webpHeader = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fakePayload = new Uint8Array(Buffer.from("<script>alert(1)</script>"));

  assert.equal(detectImageMimeFromBytes(pngHeader), "image/png");
  assert.equal(detectImageMimeFromBytes(jpegHeader), "image/jpeg");
  assert.equal(detectImageMimeFromBytes(webpHeader), "image/webp");
  assert.equal(detectImageMimeFromBytes(fakePayload), null);
});
