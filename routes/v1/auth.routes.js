const express = require("express");
const bcrypt = require("bcryptjs");
const { getDb } = require("../../db/database");
const { signUserToken, requireAuth } = require("../../middleware/auth");
const { authLimiter } = require("../../middleware/rateLimiter");

const router = express.Router();

function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || "",
    role: row.role
  };
}

router.post("/register", authLimiter, (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const phone = String(req.body?.phone || "").trim();
  const password = String(req.body?.password || "");

  if (name.length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please provide a valid email address." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')")
    .run(name, email, phone, hash);

  const created = db
    .prepare("SELECT id, name, email, phone, role FROM users WHERE id = ?")
    .get(result.lastInsertRowid);

  const user = sanitizeUser(created);
  const token = signUserToken(user);
  res.status(201).json({ token, user });
});

router.post("/login", authLimiter, (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, phone, password_hash, role FROM users WHERE email = ?")
    .get(email);

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const user = sanitizeUser(row);
  const token = signUserToken(user);
  res.json({ token, user });
});

router.get("/me", requireAuth, (req, res) => {
  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, phone, role FROM users WHERE id = ?")
    .get(req.user.id);
  if (!row) {
    return res.status(404).json({ error: "User account not found." });
  }
  res.json({ user: sanitizeUser(row) });
});

module.exports = router;
