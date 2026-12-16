const express = require("express");
const { getDb } = require("../../db/database");
const { requireAuth, requireRole } = require("../../middleware/auth");
const { slugify, buildPagination } = require("../../utils/catalogSeed");

const router = express.Router();

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch (_err) {
    return fallback;
  }
}

function mapProductRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    section: safeJsonParse(row.section_json, []),
    badge: row.badge || "",
    ribbonType: row.ribbon_type || "ghee",
    ribbonText: row.ribbon_text || "100% Pure Ghee",
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    shelfLife: row.shelf_life || "10 Days",
    description: row.description,
    ingredients: row.ingredients,
    image: row.image,
    variants: safeJsonParse(row.variants_json, [])
  };
}

function sanitizeImagePath(raw) {
  const val = String(raw || "").trim();
  if (!val) return "assets/images/mysore-pak.jpg";
  if (/^assets\/images\/[a-z0-9._-]+$/i.test(val) || /^https:\/\//i.test(val)) {
    return val;
  }
  return "assets/images/mysore-pak.jpg";
}

function validateVariants(variants) {
  if (!Array.isArray(variants) || variants.length === 0) {
    return { error: "At least one pack variant is required." };
  }
  const cleaned = [];
  for (const v of variants) {
    const label = String(v?.label || "").trim();
    const price = Number(v?.price);
    if (!label) {
      return { error: "Each variant must have a pack weight/label." };
    }
    if (!Number.isFinite(price) || price <= 0) {
      return { error: "Each variant must have a positive numeric price." };
    }
    cleaned.push({ label, price: Math.round(price * 100) / 100 });
  }
  return { variants: cleaned };
}

router.get("/categories", (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, name, is99, badge, image FROM categories ORDER BY sort_order ASC")
    .all();
  res.json({
    data: rows.map((r) => ({
      id: r.id,
      name: r.name,
      is99: Boolean(r.is99),
      badge: r.badge || "",
      image: r.image || ""
    }))
  });
});

router.get("/products", (req, res) => {
  const db = getDb();
  const cat = String(req.query.cat || "all").trim();
  const q = String(req.query.q || "").trim().toLowerCase();
  const sort = String(req.query.sort || "featured").trim();
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 8));

  const rows = db
    .prepare("SELECT * FROM products WHERE is_archived = 0 ORDER BY rowid ASC")
    .all();
  let items = rows.map(mapProductRow);

  if (cat === "99-store") {
    items = items.filter((p) => p.variants[0] && p.variants[0].price <= 99);
  } else if (cat === "newly-launched") {
    items = items.filter((p) => p.category === "newly-launched" || p.section.includes("newly-launched"));
  } else if (cat && cat !== "all") {
    items = items.filter((p) => p.category === cat);
  }

  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.ingredients.toLowerCase().includes(q)
    );
  }

  if (sort === "price-asc") {
    items.sort((a, b) => (a.variants[0]?.price || 0) - (b.variants[0]?.price || 0));
  } else if (sort === "price-desc") {
    items.sort((a, b) => (b.variants[0]?.price || 0) - (a.variants[0]?.price || 0));
  } else if (sort === "rating") {
    items.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
  }

  const pagination = buildPagination(items.length, page, limit);
  const start = (pagination.page - 1) * pagination.limit;
  const paged = items.slice(start, start + pagination.limit);

  res.json({ data: paged, pagination });
});

router.get("/products/:id", (req, res) => {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM products WHERE id = ? AND is_archived = 0")
    .get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: "Product not found." });
  }
  res.json({ data: mapProductRow(row) });
});

router.post("/products", requireAuth, requireRole("admin"), (req, res) => {
  const name = String(req.body?.name || "").trim();
  const category = String(req.body?.category || "").trim();
  const description = String(req.body?.description || "").trim();
  const ingredients = String(req.body?.ingredients || "").trim();
  const shelfLife = String(req.body?.shelfLife || "12 Days").trim();
  const badge = String(req.body?.badge || "New").trim();
  const ribbonType = req.body?.ribbonType === "oil" || category === "savouries" ? "oil" : "ghee";
  const ribbonText = String(
    req.body?.ribbonText || (ribbonType === "oil" ? "Cold-Pressed Groundnut Oil" : "100% Pure Ghee")
  ).trim();
  const image = sanitizeImagePath(req.body?.image);

  if (name.length < 2) {
    return res.status(400).json({ error: "Product name must be at least 2 characters." });
  }
  if (!category || category === "99-store" || category === "all") {
    return res.status(400).json({ error: "Please select a valid product category." });
  }
  if (!description || !ingredients) {
    return res.status(400).json({ error: "Description and ingredients are required." });
  }

  const parsedVariants = validateVariants(req.body?.variants);
  if (parsedVariants.error) {
    return res.status(400).json({ error: parsedVariants.error });
  }

  const db = getDb();
  const baseSlug = slugify(name);
  let id = baseSlug;
  let suffix = 2;
  while (db.prepare("SELECT id FROM products WHERE id = ?").get(id)) {
    id = `${baseSlug}-${suffix++}`;
  }

  const section = Array.isArray(req.body?.section) ? req.body.section : ["newly-launched"];
  db.prepare(`
    INSERT INTO products (
      id, name, category, section_json, badge, ribbon_type, ribbon_text,
      rating, reviews, shelf_life, description, ingredients, image, variants_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    name,
    category,
    JSON.stringify(section),
    badge,
    ribbonType,
    ribbonText,
    5.0,
    1,
    shelfLife,
    description,
    ingredients,
    image,
    JSON.stringify(parsedVariants.variants)
  );

  const created = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  res.status(201).json({ data: mapProductRow(created) });
});

router.patch("/products/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM products WHERE id = ? AND is_archived = 0")
    .get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Product not found." });
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const category = req.body?.category !== undefined ? String(req.body.category).trim() : existing.category;
  const description = req.body?.description !== undefined ? String(req.body.description).trim() : existing.description;
  const ingredients = req.body?.ingredients !== undefined ? String(req.body.ingredients).trim() : existing.ingredients;
  const shelfLife = req.body?.shelfLife !== undefined ? String(req.body.shelfLife).trim() : existing.shelf_life;
  const badge = req.body?.badge !== undefined ? String(req.body.badge).trim() : existing.badge;

  let variantsJson = existing.variants_json;
  if (req.body?.variants !== undefined) {
    const parsedVariants = validateVariants(req.body.variants);
    if (parsedVariants.error) {
      return res.status(400).json({ error: parsedVariants.error });
    }
    variantsJson = JSON.stringify(parsedVariants.variants);
  }

  db.prepare(`
    UPDATE products
    SET name = ?, category = ?, description = ?, ingredients = ?, shelf_life = ?, badge = ?, variants_json = ?
    WHERE id = ?
  `).run(name, category, description, ingredients, shelfLife, badge, variantsJson, req.params.id);

  const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  res.json({ data: mapProductRow(updated) });
});

router.delete("/products/:id", requireAuth, requireRole("admin"), (req, res) => {
  const db = getDb();
  const result = db
    .prepare("UPDATE products SET is_archived = 1 WHERE id = ? AND is_archived = 0")
    .run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Product not found." });
  }
  res.json({ message: "Product archived.", id: req.params.id });
});

module.exports = router;
