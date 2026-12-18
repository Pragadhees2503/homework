const path = require("node:path");
const express = require("express");
const { initDb } = require("./db/database");
const { apiLimiter } = require("./middleware/rateLimiter");

const authRoutes = require("./routes/v1/auth.routes");
const catalogRoutes = require("./routes/v1/catalog.routes");
const ordersRoutes = require("./routes/v1/orders.routes");
const paymentsRoutes = require("./routes/v1/payments.routes");
const inquiriesRoutes = require("./routes/v1/inquiries.routes");

function createApp(dbPath) {
  initDb(dbPath);
  const app = express();

  app.use(express.json({ limit: "100kb" }));

  // Protect backend source, dotfiles, docs & database files from static file access
  app.use((req, res, next) => {
    let normalizedPath;
    try {
      normalizedPath = path.posix.normalize(decodeURIComponent(req.path));
    } catch (_err) {
      return res.status(400).send("Bad request");
    }
    const blocked = /^\/(\.|data|db|middleware|routes|utils|tests|package(-lock)?\.json|server\.js|README\.md)(\/|$)/i;
    if (blocked.test(normalizedPath)) {
      return res.status(404).send("Not found");
    }
    next();
  });

  // Versioned REST API (/api/v1) with rate limiting
  const v1 = express.Router();
  v1.use(apiLimiter);

  v1.get("/health", (_req, res) => {
    res.json({ status: "ok", version: "v1", brand: "Shri Hari Sweets" });
  });

  v1.use("/auth", authRoutes);
  v1.use("/", catalogRoutes);
  v1.use("/orders", ordersRoutes);
  v1.use("/payments", paymentsRoutes);
  v1.use("/inquiries", inquiriesRoutes);

  app.use("/api/v1", v1);

  // Unknown API routes return clean JSON 404
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });

  // Serve static storefront files (no-store for HTML/CSS/JS so edits show immediately)
  app.use(express.static(path.join(__dirname), {
    setHeaders: (res, filePath) => {
      if (/\.(html|css|js)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "no-store");
      }
    }
  }));

  // Global error handler
  app.use((err, _req, res, _next) => {
    console.error("Unhandled error:", err);
    const status = err.status || 500;
    const message = status < 500 && err.message ? err.message : "Internal server error.";
    res.status(status).json({ error: message });
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 8080;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Shri Hari Sweets server running at http://localhost:${PORT}`);
    console.log(`API v1 ready at http://localhost:${PORT}/api/v1/health`);
  });
}

module.exports = { createApp };
