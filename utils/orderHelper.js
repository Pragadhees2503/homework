const crypto = require("node:crypto");

const FREE_DELIVERY_THRESHOLD = 499;
const DELIVERY_FEE_INR = 49;
const VALID_PAYMENT_METHODS = ["upi", "card", "netbanking", "cod"];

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
    payment_method: o.payment_method || "cod",
    payment_status: o.payment_status || "unpaid",
    gateway_order_id: o.gateway_order_id || "",
    gateway_payment_id: o.gateway_payment_id || "",
    paid_at: o.paid_at || "",
    status: o.status,
    created_at: o.created_at,
    items: itemStmt.all(o.id)
  }));
}

function createOrderRecord(db, payload) {
  const customerName = String(payload?.customerName || "").trim();
  const customerPhone = String(payload?.customerPhone || "").trim();
  const deliveryAddress = String(payload?.deliveryAddress || "").trim();
  const promoCode = String(payload?.promoCode || "").trim().toUpperCase();
  const rawItems = Array.isArray(payload?.items) ? payload.items : [];
  const paymentMethod = VALID_PAYMENT_METHODS.includes(payload?.paymentMethod)
    ? payload.paymentMethod
    : "cod";
  const paymentStatus = payload?.paymentStatus || (paymentMethod === "cod" ? "unpaid" : "pending");
  const gatewayOrderId = String(payload?.gatewayOrderId || "");

  if (customerName.length < 2) {
    return { errorStatus: 400, error: "Customer name is required." };
  }
  if (!/^[+\d\s()-]{7,20}$/.test(customerPhone)) {
    return { errorStatus: 400, error: "Please enter a valid phone number." };
  }
  if (rawItems.length === 0) {
    return { errorStatus: 400, error: "Your cart is empty." };
  }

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
      return { errorStatus: 400, error: "Each cart item must have a valid product and quantity (1-99)." };
    }

    const prodRow = findProduct.get(productId);
    if (!prodRow) {
      return { errorStatus: 400, error: `Product "${productId}" is unavailable.` };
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
      return { errorStatus: 400, error: `Invalid pack size selected for ${prodRow.name}.` };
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
          promo_code, subtotal_inr, discount_inr, delivery_inr, total_inr,
          payment_method, payment_status, gateway_order_id, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .run(
        orderCode,
        payload?.userId ?? null,
        customerName,
        customerPhone,
        deliveryAddress,
        appliedPromo,
        subtotalInr,
        discountInr,
        deliveryInr,
        totalInr,
        paymentMethod,
        paymentStatus,
        gatewayOrderId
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
    return { order: attachOrderItems(db, [orderRow])[0] };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  VALID_PAYMENT_METHODS,
  attachOrderItems,
  createOrderRecord
};
