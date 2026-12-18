const crypto = require("node:crypto");
const express = require("express");
const QRCode = require("qrcode");
const { getDb } = require("../../db/database");
const { optionalAuth } = require("../../middleware/auth");
const { VALID_PAYMENT_METHODS, attachOrderItems, createOrderRecord } = require("../../utils/orderHelper");

const router = express.Router();

const SANDBOX_SECRET = process.env.PAYMENT_SANDBOX_SECRET || "shrihari-sandbox-hmac-secret-1999";

function signSandboxSession(orderId, gatewayOrderId, totalInr) {
  return crypto
    .createHmac("sha256", SANDBOX_SECRET)
    .update(`${orderId}:${gatewayOrderId}:${totalInr}`)
    .digest("hex");
}

function safeEqualHex(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  if (!strA || strA.length !== strB.length) return false;
  return crypto.timingSafeEqual(Buffer.from(strA, "utf8"), Buffer.from(strB, "utf8"));
}

function validateOnlineMethodFields(method, details = {}) {
  if (method === "upi") {
    const upiId = String(details.upiId || "").trim();
    if (!/^[\w.-]{2,}@[\w.-]{2,}$/i.test(upiId)) {
      return "Please enter a valid test UPI ID (e.g. success@upi).";
    }
  } else if (method === "card") {
    const digits = String(details.cardNumber || "").replace(/\s+/g, "");
    const expiry = String(details.expiry || "").trim();
    const cvv = String(details.cvv || "").trim();
    if (!/^\d{13,19}$/.test(digits)) {
      return "Please enter a valid 16-digit test card number.";
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      return "Please enter card expiry in MM/YY format.";
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      return "Please enter a valid 3 or 4 digit CVV.";
    }
  } else if (method === "netbanking") {
    const bank = String(details.bank || "").trim();
    if (!bank) {
      return "Please select a test bank.";
    }
  }
  return null;
}

router.get("/qr", async (req, res, next) => {
  try {
    const amountNum = Number(req.query.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 1000000) {
      return res.status(400).json({ error: "Please provide a valid positive amount." });
    }
    const amountFormatted = amountNum.toFixed(2);
    const orderCode = String(req.query.orderCode || "TEST-PREVIEW")
      .trim()
      .replace(/[^\w-]/g, "")
      .slice(0, 32) || "TEST-PREVIEW";

    // Compact payload keeps the QR matrix around 33x33–37x37 modules so cameras lock on effortlessly
    const payloadText = [
      "SHRI HARI SWEETS",
      `Amount Due: INR ${amountFormatted}`,
      `Ref: ${orderCode}`,
      "VIEW ONLY - NOT PAYABLE"
    ].join("\n");

    const qrBaseOpts = {
      errorCorrectionLevel: "M",
      margin: 4,
      color: {
        dark: "#000000",
        light: "#FFFFFF"
      }
    };

    const [qrDataUrl, qrSvg] = await Promise.all([
      QRCode.toDataURL(payloadText, { ...qrBaseOpts, scale: 12 }),
      QRCode.toString(payloadText, { ...qrBaseOpts, type: "svg" })
    ]);
    const qrSvgDataUrl = `data:image/svg+xml;base64,${Buffer.from(qrSvg, "utf8").toString("base64")}`;

    res.json({
      payable: false,
      amountInr: Number(amountFormatted),
      orderCode,
      payloadText,
      qrDataUrl,
      qrSvgDataUrl
    });
  } catch (err) {
    next(err);
  }
});

router.post("/create-session", optionalAuth, (req, res) => {
  const paymentMethod = String(req.body?.paymentMethod || "upi").trim().toLowerCase();
  if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ error: `Unsupported payment method. Allowed: ${VALID_PAYMENT_METHODS.join(", ")}.` });
  }

  const isCod = paymentMethod === "cod";
  const gatewayOrderId = isCod ? "" : `SBX_ORD_${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

  const db = getDb();
  const result = createOrderRecord(db, {
    userId: req.user ? req.user.id : null,
    customerName: req.body?.customerName,
    customerPhone: req.body?.customerPhone,
    deliveryAddress: req.body?.deliveryAddress,
    promoCode: req.body?.promoCode,
    items: req.body?.items,
    paymentMethod,
    paymentStatus: isCod ? "unpaid" : "pending",
    gatewayOrderId
  });

  if (result.error) {
    return res.status(result.errorStatus || 400).json({ error: result.error });
  }

  const order = result.order;
  if (isCod) {
    return res.status(201).json({ data: order, mode: "cod" });
  }

  const sessionToken = signSandboxSession(order.id, gatewayOrderId, order.total_inr);
  res.status(201).json({
    data: order,
    mode: "sandbox",
    session: {
      gatewayOrderId,
      sessionToken,
      amountInr: order.total_inr
    }
  });
});

router.post("/verify", (req, res) => {
  const orderId = parseInt(req.body?.orderId, 10);
  const gatewayOrderId = String(req.body?.gatewayOrderId || "").trim();
  const sessionToken = String(req.body?.sessionToken || "").trim();
  const outcome = String(req.body?.outcome || "").trim().toLowerCase();
  const paymentMethod = String(req.body?.paymentMethod || "").trim().toLowerCase();

  if (!Number.isInteger(orderId) || orderId <= 0 || !gatewayOrderId || !sessionToken) {
    return res.status(400).json({ error: "Missing sandbox payment session parameters." });
  }
  if (outcome !== "success" && outcome !== "fail") {
    return res.status(400).json({ error: "Outcome must be 'success' or 'fail'." });
  }

  const db = getDb();
  const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  if (!orderRow) {
    return res.status(404).json({ error: "Order not found." });
  }
  if (orderRow.gateway_order_id !== gatewayOrderId) {
    return res.status(400).json({ error: "Gateway order ID mismatch." });
  }
  if (orderRow.payment_status === "paid") {
    return res.status(409).json({ error: "This order has already been paid." });
  }

  const expectedSig = signSandboxSession(orderRow.id, orderRow.gateway_order_id, orderRow.total_inr);
  if (!safeEqualHex(sessionToken, expectedSig)) {
    return res.status(400).json({ error: "Invalid payment signature. Verification rejected." });
  }

  const nextMethod = ["upi", "card", "netbanking"].includes(paymentMethod)
    ? paymentMethod
    : orderRow.payment_method;

  if (outcome === "success") {
    const fieldErr = validateOnlineMethodFields(nextMethod, req.body?.methodDetails);
    if (fieldErr) {
      return res.status(400).json({ error: fieldErr });
    }
    const gatewayPaymentId = `SBX_PAY_${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    db.prepare(`
      UPDATE orders
      SET payment_method = ?, payment_status = 'paid', gateway_payment_id = ?, paid_at = datetime('now')
      WHERE id = ?
    `).run(nextMethod, gatewayPaymentId, orderRow.id);

    const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderRow.id);
    return res.json({ verified: true, data: attachOrderItems(db, [updated])[0] });
  }

  db.prepare(`
    UPDATE orders
    SET payment_method = ?, payment_status = 'failed'
    WHERE id = ?
  `).run(nextMethod, orderRow.id);

  const failedOrder = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderRow.id);
  return res.json({ verified: false, data: attachOrderItems(db, [failedOrder])[0] });
});

router.post("/switch-cod", (req, res) => {
  const orderId = parseInt(req.body?.orderId, 10);
  const gatewayOrderId = String(req.body?.gatewayOrderId || "").trim();
  const sessionToken = String(req.body?.sessionToken || "").trim();

  if (!Number.isInteger(orderId) || orderId <= 0 || !gatewayOrderId || !sessionToken) {
    return res.status(400).json({ error: "Missing sandbox payment session parameters." });
  }

  const db = getDb();
  const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  if (!orderRow || orderRow.gateway_order_id !== gatewayOrderId) {
    return res.status(404).json({ error: "Payment session not found." });
  }
  if (orderRow.payment_status === "paid") {
    return res.status(409).json({ error: "Paid orders cannot be switched to COD." });
  }

  const expectedSig = signSandboxSession(orderRow.id, orderRow.gateway_order_id, orderRow.total_inr);
  if (!safeEqualHex(sessionToken, expectedSig)) {
    return res.status(400).json({ error: "Invalid payment session signature." });
  }

  db.prepare(`
    UPDATE orders
    SET payment_method = 'cod', payment_status = 'unpaid'
    WHERE id = ?
  `).run(orderRow.id);

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderRow.id);
  res.json({ data: attachOrderItems(db, [updated])[0] });
});

module.exports = router;
