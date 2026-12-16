const rateLimit = require("express-rate-limit");

const isTestEnv = process.env.NODE_ENV === "test";

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTestEnv ? 5000 : 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down and try again shortly." }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTestEnv ? 1000 : 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again later." }
});

module.exports = { apiLimiter, authLimiter };
