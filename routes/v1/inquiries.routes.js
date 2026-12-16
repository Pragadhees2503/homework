const express = require("express");
const { getDb } = require("../../db/database");
const { requireAuth, requireRole } = require("../../middleware/auth");
const { buildPagination } = require("../../utils/catalogSeed");

const router = express.Router();

router.post("/gifting", (req, res) => {
  const nameOrCompany = String(req.body?.nameOrCompany || "").trim();
  const phone = String(req.body?.phone || "").trim();
  const occasion = String(req.body?.occasion || "").trim();
  const notes = String(req.body?.notes || "").trim();

  if (nameOrCompany.length < 2) {
    return res.status(400).json({ error: "Please provide your name or company name." });
  }
  if (!/^[+\d\s()-]{7,20}$/.test(phone)) {
    return res.status(400).json({ error: "Please provide a valid contact phone number." });
  }
  if (!occasion) {
    return res.status(400).json({ error: "Please choose an occasion." });
  }

  const db = getDb();
  const result = db
    .prepare("INSERT INTO gifting_inquiries (name_or_company, phone, occasion, notes) VALUES (?, ?, ?, ?)")
    .run(nameOrCompany, phone, occasion, notes);

  const created = db
    .prepare("SELECT * FROM gifting_inquiries WHERE id = ?")
    .get(result.lastInsertRowid);
  res.status(201).json({ data: created });
});

router.get("/gifting", requireAuth, requireRole("admin", "staff"), (req, res) => {
  const db = getDb();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const total = db.prepare("SELECT COUNT(*) AS cnt FROM gifting_inquiries").get().cnt;
  const pagination = buildPagination(total, page, limit);
  const offset = (pagination.page - 1) * pagination.limit;

  const rows = db
    .prepare("SELECT * FROM gifting_inquiries ORDER BY id DESC LIMIT ? OFFSET ?")
    .all(pagination.limit, offset);

  res.json({ data: rows, pagination });
});

router.post("/contact", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const phone = String(req.body?.phone || "").trim();
  const message = String(req.body?.message || "").trim();

  if (name.length < 2) {
    return res.status(400).json({ error: "Please provide your full name." });
  }
  if (!/^[+\d\s()-]{7,20}$/.test(phone)) {
    return res.status(400).json({ error: "Please provide a valid phone number." });
  }
  if (message.length < 3) {
    return res.status(400).json({ error: "Please enter a message." });
  }

  const db = getDb();
  const result = db
    .prepare("INSERT INTO contact_messages (name, phone, message) VALUES (?, ?, ?)")
    .run(name, phone, message);

  const created = db
    .prepare("SELECT * FROM contact_messages WHERE id = ?")
    .get(result.lastInsertRowid);
  res.status(201).json({ data: created });
});

router.get("/contact", requireAuth, requireRole("admin", "staff"), (req, res) => {
  const db = getDb();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const total = db.prepare("SELECT COUNT(*) AS cnt FROM contact_messages").get().cnt;
  const pagination = buildPagination(total, page, limit);
  const offset = (pagination.page - 1) * pagination.limit;

  const rows = db
    .prepare("SELECT * FROM contact_messages ORDER BY id DESC LIMIT ? OFFSET ?")
    .all(pagination.limit, offset);

  res.json({ data: rows, pagination });
});

module.exports = router;
