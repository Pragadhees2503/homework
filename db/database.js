const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const bcrypt = require("bcryptjs");
const { SEED_CATEGORIES, SEED_PRODUCTS } = require("../utils/catalogSeed");

let dbInstance = null;

function initDb(dbPath) {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_err) {
      // ignore close errors on re-init
    }
    dbInstance = null;
  }

  const targetPath = dbPath || path.join(__dirname, "..", "data", "shrihari.db");
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (targetPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('admin', 'staff', 'customer')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is99 INTEGER NOT NULL DEFAULT 0,
      badge TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      section_json TEXT NOT NULL DEFAULT '[]',
      badge TEXT NOT NULL DEFAULT '',
      ribbon_type TEXT NOT NULL DEFAULT 'ghee',
      ribbon_text TEXT NOT NULL DEFAULT '100% Pure Ghee',
      rating REAL NOT NULL DEFAULT 4.9,
      reviews INTEGER NOT NULL DEFAULT 1,
      shelf_life TEXT NOT NULL DEFAULT '10 Days',
      description TEXT NOT NULL,
      ingredients TEXT NOT NULL,
      image TEXT NOT NULL,
      variants_json TEXT NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL DEFAULT '',
      promo_code TEXT NOT NULL DEFAULT '',
      subtotal_inr REAL NOT NULL,
      discount_inr REAL NOT NULL DEFAULT 0,
      delivery_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cod' CHECK(payment_method IN ('upi', 'card', 'netbanking', 'cod')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid', 'pending', 'paid', 'failed')),
      gateway_order_id TEXT NOT NULL DEFAULT '',
      gateway_payment_id TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'preparing', 'dispatched', 'delivered', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      unit_price_inr REAL NOT NULL,
      qty INTEGER NOT NULL CHECK(qty > 0)
    );

    CREATE TABLE IF NOT EXISTS gifting_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_or_company TEXT NOT NULL,
      phone TEXT NOT NULL,
      occasion TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData(db);
  ensureOrderPaymentColumns(db);
  dbInstance = db;
  return db;
}

function ensureOrderPaymentColumns(db) {
  const cols = new Set(db.prepare("PRAGMA table_info(orders)").all().map((c) => c.name));
  const additions = [
    ["payment_method", "TEXT NOT NULL DEFAULT 'cod'"],
    ["payment_status", "TEXT NOT NULL DEFAULT 'unpaid'"],
    ["gateway_order_id", "TEXT NOT NULL DEFAULT ''"],
    ["gateway_payment_id", "TEXT NOT NULL DEFAULT ''"],
    ["paid_at", "TEXT NOT NULL DEFAULT ''"]
  ];
  for (const [col, def] of additions) {
    if (!cols.has(col)) {
      db.exec(`ALTER TABLE orders ADD COLUMN ${col} ${def};`);
    }
  }
}

function seedInitialData(db) {
  const catCount = db.prepare("SELECT COUNT(*) AS cnt FROM categories").get().cnt;
  if (catCount === 0) {
    const insertCat = db.prepare(
      "INSERT INTO categories (id, name, is99, badge, image, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
    );
    SEED_CATEGORIES.forEach((cat, idx) => {
      insertCat.run(cat.id, cat.name, cat.is99 ? 1 : 0, cat.badge || "", cat.image || "", idx);
    });
  }

  const prodCount = db.prepare("SELECT COUNT(*) AS cnt FROM products").get().cnt;
  if (prodCount === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (
        id, name, category, section_json, badge, ribbon_type, ribbon_text,
        rating, reviews, shelf_life, description, ingredients, image, variants_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of SEED_PRODUCTS) {
      insertProd.run(
        p.id,
        p.name,
        p.category,
        JSON.stringify(p.section || []),
        p.badge || "",
        p.ribbonType || "ghee",
        p.ribbonText || "100% Pure Ghee",
        p.rating ?? 4.9,
        p.reviews ?? 1,
        p.shelfLife || "10 Days",
        p.description,
        p.ingredients,
        p.image,
        JSON.stringify(p.variants)
      );
    }
  }

  const userCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
  if (userCount === 0) {
    const insertUser = db.prepare(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)"
    );
    const adminPass = process.env.ADMIN_SEED_PASSWORD || "Admin@1999";
    const staffPass = process.env.STAFF_SEED_PASSWORD || "Staff@1999";
    const custPass = process.env.CUSTOMER_SEED_PASSWORD || "Sweet@1999";

    insertUser.run("Shri Hari Owner", "admin@shriharisweets.in", "+91 94427 86250", bcrypt.hashSync(adminPass, 10), "admin");
    insertUser.run("Store Staff", "staff@shriharisweets.in", "+91 94427 86251", bcrypt.hashSync(staffPass, 10), "staff");
    insertUser.run("Priya Demo", "customer@shriharisweets.in", "+91 98765 43210", bcrypt.hashSync(custPass, 10), "customer");
  }

  const pragaExists = db.prepare("SELECT id FROM users WHERE email = ?").get("praga@123.com");
  if (!pragaExists) {
    const pragaPass = process.env.PRAGA_SEED_PASSWORD || "praga@123";
    db.prepare("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)")
      .run("Praga", "praga@123.com", "", bcrypt.hashSync(pragaPass, 10), "customer");
  }
}

function getDb() {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_err) {
      // ignore close errors
    }
    dbInstance = null;
  }
}

module.exports = { initDb, getDb, closeDb };
