# Shri Hari Sweets — Full-Stack E-Commerce Storefront

A full-stack e-commerce storefront and store management portal for **Shri Hari Sweets** (*Since 1999*), built with **HTML, CSS, vanilla JavaScript, Node.js, Express, and SQLite (`node:sqlite`)**.

---

## Features

- **Festive Heritage Storefront**: Royal Maroon, Saffron Gold, Forest Green, and Warm Silk Ivory palette across home, collections, product details, gifting, story, blog, and contact pages.
- **Interactive Product Cards**: Pack-size weight pills (`120 G`, `150 G`, `250 G`, `500 G`, `1 KG`, etc.) that update pricing live before adding to the cart.
- **Slide-Out Cart Drawer**:
  - Add, increment, decrement, and remove items (`localStorage` persistence).
  - Free-delivery progress bar (free above ₹499) and promo code support (`WELCOME5` for 5% off).
  - Direct server-side order checkout (`POST /api/v1/orders`) and pre-filled WhatsApp order export.
- **Versioned REST API (`/api/v1`)**:
  - JWT authentication & registration (`/api/v1/auth`), Role-Based Access Control (`admin`, `staff`, `customer`), server-side order pricing, catalog pagination/search/filtering, and rate limiting.
  - Persistent SQLite database (`data/shrihari.db`) via Node's built-in `node:sqlite`.
- **Test Payment Sandbox (`payment.html`)**: Simulated checkout screen supporting UPI/QR (`success@upi` / `fail@upi`), test cards, NetBanking, Cash on Delivery, payment failure retry, and server-side HMAC signature verification (`/api/v1/payments`).
- **Customer Order History (`orders.html`)**: Dedicated header **Orders** button showing active order progress and moving delivered orders automatically into **Completed Orders** (with one-click reorder).
- **Store Management Dashboard (`admin.html`)**: View and update order statuses, create/archive catalog products (`admin` only), and review gifting inquiries & contact messages.

---

## Project Structure

```text
.
├── assets/
│   └── images/             # Storefront banners, logo, and product photography
├── css/
│   └── styles.css          # Theme variables, layout, components, and responsive styles
├── db/
│   └── database.js         # SQLite schema initialization & initial seed data
├── js/
│   ├── data.js             # Static fallback brand, category, product, reel & blog data
│   └── app.js              # Shared navbar, footer, cart drawer, auth modal & search
├── middleware/
│   ├── auth.js             # JWT verification and RBAC middleware
│   └── rateLimiter.js      # API & auth rate limiters
├── routes/
│   └── v1/                 # Versioned REST API route modules
├── tests/
│   └── api.test.js         # Automated API & RBAC integration tests
├── utils/
│   └── catalogSeed.js      # Shared catalog seed constants and pagination helpers
├── admin.html
├── blog.html
├── category.html
├── contact.html
├── gifting.html
├── index.html
├── orders.html
├── payment.html
├── product.html
├── story.html
├── package.json
└── server.js
```

---

## Running Locally

Requires **Node.js 22.5+** (for built-in `node:sqlite`).

1. **Install dependencies**:
   ```powershell
   npm ci
   ```
2. **Start the server**:
   ```powershell
   npm start
   ```
   Open `http://localhost:8080` in your browser (`GET /api/v1/health` checks API health).

3. **Run automated tests**:
   ```powershell
   npm test
   ```

---

## Default Seed Accounts (Local Development)

On first startup with an empty database, three sample accounts are seeded (override passwords via `ADMIN_SEED_PASSWORD`, `STAFF_SEED_PASSWORD`, `CUSTOMER_SEED_PASSWORD`, and set `JWT_SECRET` in production):

| Role | Email | Default Password | Capabilities |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@shriharisweets.in` | `Admin@1999` | Full dashboard access, order updates, create/archive products |
| `staff` | `staff@shriharisweets.in` | `Staff@1999` | View & update orders, view products, view inquiries |
| `customer` | `customer@shriharisweets.in` | `Sweet@1999` | Shop, place orders, view personal order history |
