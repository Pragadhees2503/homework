# Shri Hari Sweets — E-Commerce Storefront

A responsive static e-commerce website for **Shri Hari Sweets** (*Since 1999*), built with pure **HTML, CSS, and vanilla JavaScript** with no build tools or external frameworks required.

---

## Features

- **Festive Hero & Heritage Aesthetic**: Royal Maroon, Saffron Gold, and Warm Silk Ivory palette with traditional lotus-mandala filigree background motifs.
- **Interactive Product Cards**: Dynamic pack-size weight pills (`120 G`, `150 G`, `250 G`, `500 G`, etc.) that update pricing live before adding to the basket.
- **Slide-Out Sweet Basket (Cart Drawer)**:
  - Add, increment, decrement, and remove items.
  - Persistent cart state via `localStorage`.
  - Free-delivery progress indicator and promo code support (`WELCOME5` for 5% off).
- **Direct Inline Search**: Search products by name, category, description, or ingredients directly from the header bar into the collection view (`category.html?q=...`).
- **Currency Switcher**: Floating bottom-left toggle between **INR (`₹`)** and **USD (`$`)** across all product prices and cart totals.
- **Mobile & Android Friendly**: Responsive layouts across desktop, tablet, and `320px`–`430px` mobile screens with a collapsible navigation drawer and swipeable story reels.

---

## Pages Included

| File | Description |
| :--- | :--- |
| `index.html` | Home page with hero banner, category row, best sellers, savouries, gifting banner, reels, testimonials, and heritage pillars |
| `category.html` | Filterable & sortable collection page (`₹99 store`, `Newly Launched`, `Sweets`, `Savouries`, `Artisanal Sweets`, `Gifting`) and search results |
| `product.html` | Product detail view with pack-size selector, quantity controls, ingredients, shelf life, and related items |
| `gifting.html` | Custom & corporate gifting showcase with signature hampers and bulk inquiry form |
| `story.html` | Brand heritage page (*Since 1999*) |
| `blog.html` | Journal & recipe articles |
| `contact.html` | Store hours, contact details, and message form |

---

## Project Structure

```text
.
├── .vscode/
│   └── launch.json         # Chrome debug config targeting http://localhost:8080
├── assets/
│   └── images/             # Product photos, banners, logo, and SVG background motifs
├── css/
│   └── styles.css          # Theme variables, layout, components, and responsive breakpoints
├── js/
│   ├── data.js             # Centralized brand, category, product, reel, testimonial & blog data
│   └── app.js              # Shared navbar, footer, cart drawer, currency switcher & search logic
├── index.html
├── category.html
├── product.html
├── gifting.html
├── story.html
├── blog.html
├── contact.html
└── README.md
```

---

## Running Locally

Because the site uses plain HTML, CSS, and JS with local scripts, you can run it either way:

1. **Open directly**: Double-click `index.html` to open it in any browser.
2. **Local HTTP server** (matches `.vscode/launch.json` at `http://localhost:8080`):
   ```powershell
   python -m http.server 8080
   ```
   Then open `http://localhost:8080` in your browser.

---

## Customizing Content & Theme

- **Products, Categories, Logo & Reviews**: Edit `window.STORE_DATA` in `js/data.js`.
- **Images**: Place photos in `assets/images/` and reference their path in `js/data.js` or the HTML files.
- **Colors & Typography**: Update the CSS custom properties at the top of `css/styles.css` (`:root`).

---

## Sharing / Deploying Online

This project is 100% static and ready to host anywhere without a build step:
- **Netlify Drop**: Drag and drop the project folder onto [app.netlify.com/drop](https://app.netlify.com/drop) for an instant public HTTPS URL.
- **GitHub Pages / Cloudflare Pages / Vercel**: Push the repository and deploy from the root directory.
