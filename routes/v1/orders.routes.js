const express = require("express");
const { getDb } = require("../../db/database");
const { optionalAuth, requireAuth, requireRole } = require("../../middleware/auth");
const { buildPagination } = require("../../utils/catalogSeed");
const { attachOrderItems, createOrderRecord } = require("../../utils/orderHelper");

const router = express.Router();

const VALID_STATUSES = ["pending", "preparing", "dispatched", "delivered", "cancelled"];

router.post("/", optionalAuth, (req, res) => {
  const db = getDb();
  const result = createOrderRecord(db, {
    userId: req.user ? req.user.id : null,
    customerName: req.body?.customerName,
    customerPhone: req.body?.customerPhone,
    deliveryAddress: req.body?.deliveryAddress,
    promoCode: req.body?.promoCode,
    items: req.body?.items,
    paymentMethod: "cod",
    paymentStatus: "unpaid"
  });

  if (result.error) {
    return res.status(result.errorStatus || 400).json({ error: result.error });
  }
  res.status(201).json({ data: result.order });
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
