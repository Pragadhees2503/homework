const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.NODE_ENV = "test";
const { createApp } = require("../server");
const { closeDb } = require("../db/database");

let server;
let baseUrl;

test.before(async () => {
  const app = createApp(":memory:");
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
});

async function req(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (_err) {
    // non-JSON response
  }
  return { status: res.status, json, text };
}

test("Health check and static security guards", async () => {
  const health = await req("/api/v1/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.status, "ok");
  assert.equal(health.json.version, "v1");

  const home = await req("/index.html");
  assert.equal(home.status, 200);

  for (const blockedPath of [
    "/server.js",
    "/%73erver.js",
    "/./server.js",
    "/package.json",
    "/package-lock.json",
    "/db/database.js",
    "/routes/v1/auth.routes.js",
    "/tests/api.test.js",
    "/README.md"
  ]) {
    const res = await req(blockedPath);
    assert.equal(res.status, 404, `Expected 404 for ${blockedPath}`);
  }
});

test("Auth registration, login, and role enforcement", async () => {
  const reg = await req("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Test Customer",
      email: "testbuyer@example.com",
      phone: "+91 98765 00001",
      password: "Password123!",
      role: "admin" // must be ignored
    })
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.json.user.role, "customer");
  assert.ok(reg.json.token);

  const dup = await req("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Dup Customer",
      email: "testbuyer@example.com",
      password: "Password123!"
    })
  });
  assert.equal(dup.status, 409);

  const me = await req("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${reg.json.token}` }
  });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.email, "testbuyer@example.com");

  const unauthMe = await req("/api/v1/auth/me");
  assert.equal(unauthMe.status, 401);
});

test("Catalog filtering, pagination, and Admin-only CRUD RBAC", async () => {
  const catRes = await req("/api/v1/categories");
  assert.equal(catRes.status, 200);
  assert.ok(catRes.json.data.length >= 6);

  const page1 = await req("/api/v1/products?page=1&limit=4");
  assert.equal(page1.status, 200);
  assert.equal(page1.json.data.length, 4);
  assert.ok(page1.json.pagination.total >= 10);
  assert.equal(page1.json.pagination.hasNext, true);

  const store99 = await req("/api/v1/products?cat=99-store");
  assert.equal(store99.status, 200);
  assert.ok(store99.json.data.length >= 1);
  assert.ok(store99.json.data.every((p) => p.variants[0].price <= 99));

  const searchRes = await req("/api/v1/products?q=mysore");
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.json.data.some((p) => p.id === "ghee-mysore-pak"));

  const missingProd = await req("/api/v1/products/does-not-exist");
  assert.equal(missingProd.status, 404);

  const staffLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "staff@shriharisweets.in", password: process.env.STAFF_SEED_PASSWORD || "Staff@1999" })
  });
  assert.equal(staffLogin.status, 200);

  const staffCreate = await req("/api/v1/products", {
    method: "POST",
    headers: { Authorization: `Bearer ${staffLogin.json.token}` },
    body: JSON.stringify({
      name: "Blocked Sweet",
      category: "sweets",
      description: "Staff should not create products",
      ingredients: "Sugar",
      variants: [{ label: "250 G", price: 200 }]
    })
  });
  assert.equal(staffCreate.status, 403);

  const adminLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "admin@shriharisweets.in", password: process.env.ADMIN_SEED_PASSWORD || "Admin@1999" })
  });
  assert.equal(adminLogin.status, 200);

  const adminCreate = await req("/api/v1/products", {
    method: "POST",
    headers: { Authorization: `Bearer ${adminLogin.json.token}` },
    body: JSON.stringify({
      name: "Cashew Halwa Special",
      category: "artisanal-sweets",
      description: "Rich slow-cooked cashew halwa",
      ingredients: "Cashews, Pure Ghee, Sugar",
      variants: [{ label: "250 G", price: 280 }]
    })
  });
  assert.equal(adminCreate.status, 201);
  const newId = adminCreate.json.data.id;

  const getNew = await req(`/api/v1/products/${newId}`);
  assert.equal(getNew.status, 200);
  assert.equal(getNew.json.data.name, "Cashew Halwa Special");

  const archiveRes = await req(`/api/v1/products/${newId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${adminLogin.json.token}` }
  });
  assert.equal(archiveRes.status, 200);

  const afterArchive = await req(`/api/v1/products/${newId}`);
  assert.equal(afterArchive.status, 404);
});

test("Orders server-side totals, promo discount, and RBAC status updates", async () => {
  const custLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "customer@shriharisweets.in", password: process.env.CUSTOMER_SEED_PASSWORD || "Sweet@1999" })
  });
  assert.equal(custLogin.status, 200);

  // Order: 2 x 250G Pure Ghee Mysore Pak (2 * 240 = 480), WELCOME5 discount = 24, after = 456, delivery = 49, total = 505
  const orderRes = await req("/api/v1/orders", {
    method: "POST",
    headers: { Authorization: `Bearer ${custLogin.json.token}` },
    body: JSON.stringify({
      customerName: "Priya Demo",
      customerPhone: "+91 98765 43210",
      deliveryAddress: "Keeranatham, Coimbatore",
      promoCode: "WELCOME5",
      items: [{ productId: "ghee-mysore-pak", variantIdx: 0, qty: 2 }]
    })
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.json.data.subtotal_inr, 480);
  assert.equal(orderRes.json.data.discount_inr, 24);
  assert.equal(orderRes.json.data.delivery_inr, 49);
  assert.equal(orderRes.json.data.total_inr, 505);

  const custAdminOrders = await req("/api/v1/orders", {
    headers: { Authorization: `Bearer ${custLogin.json.token}` }
  });
  assert.equal(custAdminOrders.status, 403);

  const myOrders = await req("/api/v1/orders/my", {
    headers: { Authorization: `Bearer ${custLogin.json.token}` }
  });
  assert.equal(myOrders.status, 200);
  assert.ok(myOrders.json.data.some((o) => o.id === orderRes.json.data.id));

  const staffLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "staff@shriharisweets.in", password: process.env.STAFF_SEED_PASSWORD || "Staff@1999" })
  });
  const updateStatus = await req(`/api/v1/orders/${orderRes.json.data.id}/status`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${staffLogin.json.token}` },
    body: JSON.stringify({ status: "preparing" })
  });
  assert.equal(updateStatus.status, 200);
  assert.equal(updateStatus.json.data.status, "preparing");

  const completeStatus = await req(`/api/v1/orders/${orderRes.json.data.id}/status`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${staffLogin.json.token}` },
    body: JSON.stringify({ status: "delivered" })
  });
  assert.equal(completeStatus.status, 200);
  assert.equal(completeStatus.json.data.status, "delivered");

  const myOrdersAfter = await req("/api/v1/orders/my", {
    headers: { Authorization: `Bearer ${custLogin.json.token}` }
  });
  const updatedMine = myOrdersAfter.json.data.find((o) => o.id === orderRes.json.data.id);
  assert.equal(updatedMine.status, "delivered");

  // Reorder same item using variantLabel without cart
  const reorderRes = await req("/api/v1/orders", {
    method: "POST",
    headers: { Authorization: `Bearer ${custLogin.json.token}` },
    body: JSON.stringify({
      customerName: updatedMine.customer_name,
      customerPhone: updatedMine.customer_phone,
      deliveryAddress: updatedMine.delivery_address,
      promoCode: updatedMine.promo_code,
      items: updatedMine.items.map((i) => ({
        productId: i.product_id,
        variantLabel: i.variant_label,
        qty: i.qty
      }))
    })
  });
  assert.equal(reorderRes.status, 201);
  assert.equal(reorderRes.json.data.total_inr, 505);
  assert.equal(reorderRes.json.data.status, "pending");
});

test("Public inquiries and staff/admin read RBAC", async () => {
  const giftPost = await req("/api/v1/inquiries/gifting", {
    method: "POST",
    body: JSON.stringify({
      nameOrCompany: "Lakshmi Textiles",
      phone: "+91 94427 86250",
      occasion: "Corporate Festive Gifting",
      notes: "200 festive boxes"
    })
  });
  assert.equal(giftPost.status, 201);

  const contactPost = await req("/api/v1/inquiries/contact", {
    method: "POST",
    body: JSON.stringify({
      name: "Karthik",
      phone: "+91 90000 11111",
      message: "Do you ship Mysore Pak to Bengaluru?"
    })
  });
  assert.equal(contactPost.status, 201);

  const unauthRead = await req("/api/v1/inquiries/gifting");
  assert.equal(unauthRead.status, 401);

  const staffLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "staff@shriharisweets.in", password: process.env.STAFF_SEED_PASSWORD || "Staff@1999" })
  });
  const giftList = await req("/api/v1/inquiries/gifting", {
    headers: { Authorization: `Bearer ${staffLogin.json.token}` }
  });
  assert.equal(giftList.status, 200);
  assert.equal(giftList.json.data[0].name_or_company, "Lakshmi Textiles");

  const contactList = await req("/api/v1/inquiries/contact", {
    headers: { Authorization: `Bearer ${staffLogin.json.token}` }
  });
  assert.equal(contactList.status, 200);
  assert.equal(contactList.json.data[0].name, "Karthik");
});

test("Sandbox payment create-session, HMAC verification, retry, and switch-cod", async () => {
  const custLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "customer@shriharisweets.in", password: process.env.CUSTOMER_SEED_PASSWORD || "Sweet@1999" })
  });
  assert.equal(custLogin.status, 200);

  // Create UPI sandbox session (2 x 340 = 680 -> free delivery)
  const sessionRes = await req("/api/v1/payments/create-session", {
    method: "POST",
    headers: { Authorization: `Bearer ${custLogin.json.token}` },
    body: JSON.stringify({
      customerName: "Priya Demo",
      customerPhone: "+91 98765 43210",
      deliveryAddress: "Keeranatham",
      paymentMethod: "upi",
      items: [{ productId: "kaju-dryfruit-rolls", variantIdx: 0, qty: 2 }]
    })
  });
  assert.equal(sessionRes.status, 201);
  assert.equal(sessionRes.json.mode, "sandbox");
  assert.equal(sessionRes.json.data.total_inr, 680);
  assert.equal(sessionRes.json.data.payment_status, "pending");
  const { id: orderId } = sessionRes.json.data;
  const { gatewayOrderId, sessionToken } = sessionRes.json.session;

  // Tampered signature must fail
  const badSig = await req("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify({
      orderId,
      gatewayOrderId,
      sessionToken: "00".repeat(32),
      paymentMethod: "upi",
      outcome: "success",
      methodDetails: { upiId: "success@upi" }
    })
  });
  assert.equal(badSig.status, 400);

  // Simulate payment failure
  const failRes = await req("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify({
      orderId,
      gatewayOrderId,
      sessionToken,
      paymentMethod: "upi",
      outcome: "fail"
    })
  });
  assert.equal(failRes.status, 200);
  assert.equal(failRes.json.verified, false);
  assert.equal(failRes.json.data.payment_status, "failed");

  // Retry and succeed with card
  const okRes = await req("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify({
      orderId,
      gatewayOrderId,
      sessionToken,
      paymentMethod: "card",
      outcome: "success",
      methodDetails: { cardNumber: "4111 1111 1111 1111", expiry: "12/29", cvv: "123" }
    })
  });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.json.verified, true);
  assert.equal(okRes.json.data.payment_status, "paid");
  assert.equal(okRes.json.data.payment_method, "card");
  assert.ok(okRes.json.data.gateway_payment_id.startsWith("SBX_PAY_"));

  // Re-verifying paid order rejected
  const dupPay = await req("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify({
      orderId,
      gatewayOrderId,
      sessionToken,
      paymentMethod: "card",
      outcome: "success",
      methodDetails: { cardNumber: "4111 1111 1111 1111", expiry: "12/29", cvv: "123" }
    })
  });
  assert.equal(dupPay.status, 409);

  // Create another sandbox order, fail it, then switch-cod
  const s2 = await req("/api/v1/payments/create-session", {
    method: "POST",
    body: JSON.stringify({
      customerName: "Walkin Guest",
      customerPhone: "+91 98765 12345",
      paymentMethod: "upi",
      items: [{ productId: "ghee-mysore-pak", variantIdx: 0, qty: 1 }]
    })
  });
  assert.equal(s2.status, 201);
  const sw = await req("/api/v1/payments/switch-cod", {
    method: "POST",
    body: JSON.stringify({
      orderId: s2.json.data.id,
      gatewayOrderId: s2.json.session.gatewayOrderId,
      sessionToken: s2.json.session.sessionToken
    })
  });
  assert.equal(sw.status, 200);
  assert.equal(sw.json.data.payment_method, "cod");
  assert.equal(sw.json.data.payment_status, "unpaid");

  // Realistic non-payable QR code generation
  const qrRes = await req("/api/v1/payments/qr?amount=480&orderCode=SHS-TEST99");
  assert.equal(qrRes.status, 200);
  assert.equal(qrRes.json.payable, false);
  assert.equal(qrRes.json.amountInr, 480);
  assert.ok(qrRes.json.qrDataUrl.startsWith("data:image/png;base64,"));
  assert.ok(qrRes.json.qrSvgDataUrl.startsWith("data:image/svg+xml;base64,"));
  assert.ok(qrRes.json.payloadText.includes("INR 480.00"));
  assert.ok(!qrRes.json.payloadText.toLowerCase().startsWith("upi://pay"));
});
