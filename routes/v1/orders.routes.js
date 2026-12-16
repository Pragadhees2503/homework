const crypto = require("node:crypto");
const express = require("express");
const { getDb } = require("../../db/database");
const { optionalAuth, requireAuth, requireRole } = require("../../middleware/auth");
const { buildPagination } = require("../../utils/catalogSeed");

const router = express.Router();

const VALID_STATUSES = ["pending", "preparing", "dispatched", "delivered", "cancelled"];
const FREE_DELIVERY_THRESHOLD = 499;
const DELIVERY_FEE_INR = 49;

function attachOrderItems(db, orders) {
  if (!orders.length) return [];
  const itemStmt = db.prepare(
    "SELECT product_id, product_name, variant_label, unit_price_inr, qty FROM order_items WHERE order_id = ? ORDER BY id ASC"
  );
  return orders.map((o) => ({
    id: o.id,
    order_code: o.order_code,
    user_id: o.user_id,
    customer_name: o.customer_name,
    customer_phone: o.customer_phone,
    delivery_address: o.delivery_address,
    promo_code: o.promo_code,
    subtotal_inr: o.subtotal_inr,
    discount_inr: o.discount_inr,
    delivery_inr: o.delivery_inr,
    total_inr: o.total_inr,
    status: o.status,
    created_at: o.created_at,
    items: itemStmt.all(o.id)
  }));
}

router.post("/", optionalAuth, (req, res) => {
  const customerName = String(req.body?.customerName || "").trim();
  const customerPhone = String(req.body?.customerPhone || "").trim();
  const deliveryAddress = String(req.body?.deliveryAddress || "").trim();
  const promoCode = String(req.body?.promoCode || "").trim().toUpperCase();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (customerName.length < 2) {
    return res.status(400).json({ error: "Customer name is required." });
  }
  if (!/^[+\d\s()-]{7,20}$/.test(customerPhone)) {
    return res.status(400).json({ error: "Please enter a valid phone number." });
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ error: "Your cart is empty." });
  }

  const db = getDb();
  const findProduct = db.prepare("SELECT id, name, variants_json FROM products WHERE id = ? AND is_archived = 0");

  const resolvedItems = [];
  let subtotalInr = 0;

  for (const entry of rawItems) {
    const productId = String(entry?.productId || "").trim();
    const hasIdx = entry?.variantIdx !== undefined && entry?.variantIdx !== null && entry?.variantIdx !== "";
    const variantIdx = hasIdx
      ? (Number.isInteger(entry.variantIdx) ? entry.variantIdx : parseInt(entry.variantIdx, 10))
      : 0;
    const variantLabel = String(entry?.variantLabel || "").trim();
    const qty = Number(entry?.qty);

    if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return res.status(400).json({ error: "Each cart item must have a valid product and quantity (1-99)." });
    }

    const prodRow = findProduct.get(productId);
    if (!prodRow) {
      return res.status(400).json({ error: `Product "${productId}" is unavailable.` });
    }

    let variants = [];
    try {
      variants = JSON.parse(prodRow.variants_json);
    } catch (_err) {
      variants = [];
    }

    let variant = hasIdx && Number.isInteger(variantIdx) ? variants[variantIdx] : null;
    if (!variant && variantLabel) {
      variant = variants.find((v) => v.label === variantLabel);
    }
    if (!variant && !hasIdx && !variantLabel) {
      variant = variants[0];
    }
    if (!variant) {
      return res.status(400).json({ error: `Invalid pack size selected for ${prodRow.name}.` });
    }

    const unitPrice = Number(variant.price);
    subtotalInr += unitPrice * qty;
    resolvedItems.push({
      productId: prodRow.id,
      productName: prodRow.name,
      variantLabel: variant.label,
      unitPriceInr: unitPrice,
      qty
    });
  }

  const appliedPromo = promoCode === "WELCOME5" ? "WELCOME5" : "";
  const discountInr = appliedPromo ? Math.round(subtotalInr * 0.05) : 0;
  const afterDiscount = Math.max(0, subtotalInr - discountInr);
  const deliveryInr = afterDiscount >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE_INR;
  const totalInr = afterDiscount + deliveryInr;
  const orderCode = `SHS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  db.exec("BEGIN");
  try {
    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, delivery_address,
          promo_code, subtotal_inr, discount_inr, delivery_inr, total_inr, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .run(
        orderCode,
        req.user ? req.user.id : null,
        customerName,
        customerPhone,
        deliveryAddress,
        appliedPromo,
        subtotalInr,
        discountInr,
        deliveryInr,
        totalInr
      );

    const orderId = orderRes.lastInsertRowid;
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, variant_label, unit_price_inr, qty)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const item of resolvedItems) {
      insertItem.run(orderId, item.productId, item.productName, item.variantLabel, item.unitPriceInr, item.qty);
    }
    db.exec("COMMIT");

    const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    res.status(201).json({ data: attachOrderItems(db, [orderRow])[0] });
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
});

router.get("/my", requireAuth, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100")
    .all(req.user.id);
  res.json({ data: attachOrderItems(db, rows) });
});

router.get("/", requireAuth, requireRole("admin", "staff"), (req, res) => {
  const db = getDb();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

  const total = db.prepare("SELECT COUNT(*) AS cnt FROM orders").get().cnt;
  const pagination = buildPagination(total, page, limit);
  const offset = (pagination.page - 1) * pagination.limit;

  const rows = db
    .prepare("SELECT * FROM orders ORDER BY id DESC LIMIT ? OFFSET ?")
    .all(pagination.limit, offset);

  res.json({ data: attachOrderItems(db, rows), pagination });
});

router.patch("/:id/status", requireAuth, requireRole("admin", "staff"), (req, res) => {
  const orderId = parseInt(req.params.id, 10);
  const status = String(req.body?.status || "").trim();

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ error: "Invalid order ID." });
  }
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid order status. Allowed: ${VALID_STATUSES.join(", ")}.` });
  }

  const db = getDb();
  const result = db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, orderId);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Order not found." });
  }

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  res.json({ data: attachOrderItems(db, [updated])[0] });
});

module.exports = router;
