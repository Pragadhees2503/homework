(function () {
  const DATA = window.STORE_DATA;
  const CART_KEY = "shrihari_cart_v1";
  const AUTH_KEY = "shrihari_auth_v1";
  const SAVED_LOGIN_KEY = "shrihari_saved_login_v1";
  const PROMO_KEY = "shrihari_promo_v1";
  const CHECKOUT_DRAFT_KEY = "shrihari_checkout_draft_v1";

  const IS_HTTP =
    window.location.protocol === "http:" || window.location.protocol === "https:";

  const productRegistry = new Map();
  if (DATA && Array.isArray(DATA.products)) {
    DATA.products.forEach((p) => productRegistry.set(p.id, p));
  }

  function escapeHTML(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeImage(src) {
    const val = String(src || "").trim();
    if (/^assets\/images\/[a-z0-9._-]+(?:\?v=\d+)?$/i.test(val) || /^https:\/\//i.test(val)) {
      return val;
    }
    return "assets/images/mysore-pak.jpg";
  }

  function registerProducts(list) {
    if (!Array.isArray(list)) return;
    list.forEach((p) => {
      if (p && p.id) productRegistry.set(p.id, p);
    });
  }

  function formatPrice(inrAmount) {
    const num = Number(inrAmount) || 0;
    return `₹${Math.round(num).toLocaleString("en-IN")}`;
  }

  function getSavedLogins() {
    try {
      const raw = localStorage.getItem(SAVED_LOGIN_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((x) => x && x.email)
          .map((x) => ({ email: String(x.email).trim(), name: String(x.name || "").trim() }));
      }
      if (parsed && parsed.email) {
        return [{ email: String(parsed.email).trim(), name: String(parsed.name || "").trim() }];
      }
      return [];
    } catch (_err) {
      return [];
    }
  }

  function addSavedLogin(info) {
    if (!info || !info.email) return;
    const email = String(info.email).trim();
    const name = String(info.name || "").trim();
    const next = [
      { email, name },
      ...getSavedLogins().filter((x) => x.email.toLowerCase() !== email.toLowerCase())
    ].slice(0, 10);
    localStorage.setItem(SAVED_LOGIN_KEY, JSON.stringify(next));
  }

  function removeSavedLogin(email) {
    const target = String(email || "").trim().toLowerCase();
    const next = getSavedLogins().filter((x) => x.email.toLowerCase() !== target);
    if (next.length) {
      localStorage.setItem(SAVED_LOGIN_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(SAVED_LOGIN_KEY);
    }
  }

  function syncSaveLoginButton(btn, isSaved) {
    if (!btn) return;
    btn.classList.toggle("active", Boolean(isSaved));
    btn.setAttribute?.("aria-pressed", String(Boolean(isSaved)));
    btn.textContent = isSaved ? "✓ Save Login Info" : "Save Login Info";
  }

  function getAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return { token: null, user: null };
      const parsed = JSON.parse(raw);
      return {
        token: parsed?.token || null,
        user: parsed?.user || null
      };
    } catch (_err) {
      return { token: null, user: null };
    }
  }

  function setAuth(authData) {
    if (authData && authData.token && authData.user) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(authData));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
    window.dispatchEvent(new CustomEvent("shrihari:auth", { detail: getAuth() }));
    updateHeaderAccountState();
  }

  function signOut(opts = {}) {
    setAuth(null);
    showToast("Logged out.");
    closeAccountModal();
    if (opts.redirectHome !== false) {
      const p = window.location.pathname || "";
      if (p !== "/" && !p.endsWith("/index.html")) {
        window.location.href = "index.html";
      }
    }
  }

  async function apiFetch(path, options = {}) {
    if (!IS_HTTP) {
      throw new Error("Backend server is required for this action. Run `npm start` and open http://localhost:8080.");
    }
    const auth = getAuth();
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    if (auth.token && !headers.Authorization) {
      headers.Authorization = `Bearer ${auth.token}`;
    }

    const res = await fetch(`/api/v1${path}`, {
      ...options,
      headers
    });

    let payload = {};
    try {
      payload = await res.json();
    } catch (_err) {
      payload = {};
    }

    if (!res.ok) {
      if (res.status === 401 && auth.token && path !== "/auth/login") {
        setAuth(null);
      }
      throw new Error(payload.error || `Request failed (${res.status})`);
    }
    return payload;
  }

  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
    renderCartDrawer();
  }

  function clearCart() {
    localStorage.removeItem(CART_KEY);
    localStorage.removeItem(PROMO_KEY);
    localStorage.removeItem(CHECKOUT_DRAFT_KEY);
    updateCartBadge();
    renderCartDrawer();
  }

  function getPromoCode() {
    return (localStorage.getItem(PROMO_KEY) || "").trim().toUpperCase();
  }

  function setPromoCode(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (clean) localStorage.setItem(PROMO_KEY, clean);
    else localStorage.removeItem(PROMO_KEY);
  }

  function getCheckoutDraft() {
    try {
      const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function setCheckoutDraft(draft) {
    if (draft) localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(CHECKOUT_DRAFT_KEY);
  }

  function formatPaymentBadge(order) {
    const ps = String(order?.payment_status || "unpaid").toLowerCase();
    const pm = String(order?.payment_method || "cod").toUpperCase();
    if (ps === "paid") return { label: `✓ Paid (${pm})`, cls: "pay-paid" };
    if (ps === "failed") return { label: `✕ Payment Failed (${pm})`, cls: "pay-failed" };
    if (ps === "pending") return { label: `Pending (${pm})`, cls: "pay-pending" };
    return { label: "Cash on Delivery", cls: "pay-cod" };
  }

  function addToCart(productId, variantIdx = 0, qty = 1) {
    const product = productRegistry.get(productId);
    if (!product || !Array.isArray(product.variants) || !product.variants.length) {
      showToast("Product could not be added.");
      return;
    }
    const safeIdx = Math.min(Math.max(0, Number(variantIdx) || 0), product.variants.length - 1);
    const variant = product.variants[safeIdx];
    const addQty = Math.max(1, parseInt(qty, 10) || 1);

    const cart = getCart();
    const existing = cart.find(
      (item) => item.productId === product.id && item.variantIdx === safeIdx
    );

    if (existing) {
      existing.qty = Math.min(99, existing.qty + addQty);
      existing.price = variant.price;
      existing.variantLabel = variant.label;
      existing.name = product.name;
      existing.image = product.image;
    } else {
      cart.push({
        productId: product.id,
        name: product.name,
        image: product.image,
        variantIdx: safeIdx,
        variantLabel: variant.label,
        price: Number(variant.price),
        qty: Math.min(99, addQty)
      });
    }

    saveCart(cart);
    showToast(`Added ${product.name} (${variant.label}) to cart.`);
  }

  function updateCartItemQty(index, delta) {
    const cart = getCart();
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
      cart.splice(index, 1);
    } else {
      cart[index].qty = Math.min(99, cart[index].qty);
    }
    saveCart(cart);
  }

  function removeCartItem(index) {
    const cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
  }

  function updateCartBadge() {
    const totalCount = getCart().reduce((sum, item) => sum + (item.qty || 0), 0);
    document.querySelectorAll(".cart-count-badge").forEach((el) => {
      el.textContent = String(totalCount);
      el.style.display = totalCount > 0 ? "inline-flex" : "none";
    });
  }

  function openCart() {
    ensureFloatingChrome();
    renderCartDrawer();
    document.getElementById("cartDrawer")?.classList.add("open");
    document.getElementById("cartOverlay")?.classList.add("open");
  }

  function closeCart() {
    document.getElementById("cartDrawer")?.classList.remove("open");
    document.getElementById("cartOverlay")?.classList.remove("open");
  }

  function showToast(msg) {
    ensureFloatingChrome();
    const el = document.getElementById("toastBanner");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.classList.remove("show");
    }, 3200);
  }

  function getLogoSVG(size = 44) {
    const px = Number(size) || 44;
    return `<img src="${sanitizeImage(DATA.brand.logo)}" alt="${escapeHTML(DATA.brand.name)}" width="${px}" height="${px}" style="width:${px}px;height:${px}px;object-fit:contain;">`;
  }

  function getOrnamentSVG() {
    return `
      <svg class="section-ornament" width="28" height="16" viewBox="0 0 28 16" fill="none" aria-hidden="true">
        <path d="M2 8H10M18 8H26" stroke="#C98A2B" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M14 2L17.5 8L14 14L10.5 8L14 2Z" fill="#E5A93B" stroke="#6A1B29" stroke-width="1.2"/>
      </svg>
    `;
  }

  function getUSPIcon(name) {
    const icons = {
      leaf: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
      spark: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z"/></svg>`,
      truck: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
      shield: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`
    };
    return icons[name] || icons.spark;
  }

  function buildProductCardHTML(product) {
    registerProducts([product]);
    const variants = Array.isArray(product.variants) && product.variants.length
      ? product.variants
      : [{ label: "250 G", price: 199 }];
    const basePrice = Number(variants[0].price) || 0;
    const ribbonClass = product.ribbonType === "oil" ? "ribbon-oil" : "ribbon-ghee";
    const safeId = encodeURIComponent(product.id);
    const safeName = escapeHTML(product.name);
    const safeImg = sanitizeImage(product.image);

    return `
      <article class="product-card" data-product-id="${escapeHTML(product.id)}">
        <div class="product-ribbon ${ribbonClass}">${escapeHTML(product.ribbonText || "100% Pure Ghee")}</div>
        <a href="product.html?id=${safeId}" class="product-thumb-link">
          ${product.badge ? `<span class="badge-bestseller">${escapeHTML(product.badge)}</span>` : ""}
          <img src="${safeImg}" alt="${safeName}" loading="lazy">
          <span class="veg-mark" title="100% Vegetarian"></span>
        </a>
        <div class="product-card-body">
          <div class="product-rating">
            <span class="rating-star">✦</span> ${Number(product.rating || 4.9).toFixed(2)} (${Number(product.reviews || 1)})
          </div>
          <a href="product.html?id=${safeId}" class="product-title-link">
            <h3 class="product-card-title">${safeName}</h3>
          </a>
          <div class="weight-pills">
            ${variants.map((v, idx) => `
              <button type="button" class="weight-pill ${idx === 0 ? "active" : ""}" data-idx="${idx}" data-price="${Number(v.price)}">
                ${escapeHTML(v.label)}
              </button>
            `).join("")}
          </div>
          <div class="product-card-footer">
            <span class="product-price" data-price-inr="${basePrice}">${formatPrice(basePrice)}</span>
            <button type="button" class="btn-add-cart">Add to Cart</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductCards(containerEl) {
    if (!containerEl) return;
    containerEl.querySelectorAll(".product-card").forEach((card) => {
      const pid = card.dataset.productId;
      let selectedIdx = 0;

      card.querySelectorAll(".weight-pill").forEach((pill) => {
        pill.onclick = () => {
          card.querySelectorAll(".weight-pill").forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
          selectedIdx = Number(pill.dataset.idx) || 0;
          const priceInr = Number(pill.dataset.price) || 0;
          const priceEl = card.querySelector(".product-price");
          if (priceEl) {
            priceEl.dataset.priceInr = String(priceInr);
            priceEl.textContent = formatPrice(priceInr);
          }
        };
      });

      const addBtn = card.querySelector(".btn-add-cart");
      if (addBtn) {
        addBtn.onclick = () => {
          addToCart(pid, selectedIdx, 1);
        };
      }
    });
  }

  function updateHeaderAccountState() {
    const auth = getAuth();
    const isSignedIn = Boolean(auth.token && auth.user);
    const accountBtn = document.getElementById("headerAccountBtn");
    const adminLink = document.getElementById("headerAdminLink");
    const mobileAdminLink = document.getElementById("mobileAdminLink");
    const isStaffOrAdmin = isSignedIn && ["admin", "staff"].includes(auth.user.role);

    if (accountBtn) {
      accountBtn.textContent = isSignedIn ? "Logout" : "Login";
      accountBtn.setAttribute?.("aria-label", isSignedIn ? "Logout" : "Login");
      accountBtn.onclick = isSignedIn ? () => signOut({ redirectHome: true }) : openAccountModal;
    }
    if (adminLink) {
      adminLink.style.display = isStaffOrAdmin ? "inline-flex" : "none";
    }
    if (mobileAdminLink) {
      mobileAdminLink.style.display = isStaffOrAdmin ? "block" : "none";
    }
  }

  let currentChromeMode = "";

  function renderSharedChrome(activeNav = "") {
    currentChromeMode = activeNav;
    const isAdminPage = activeNav === "admin";
    const auth = getAuth();
    const isStaffOrAdmin = Boolean(auth.token && auth.user && ["admin", "staff"].includes(auth.user.role));
    const headerRoot = document.getElementById("headerRoot");

    if (headerRoot && isAdminPage) {
      headerRoot.innerHTML = `
        <header class="site-header">
          <div class="container header-inner">
            <div class="header-left">
              <div class="brand-lockup">
                <img src="${sanitizeImage(DATA.brand.logo)}" alt="${escapeHTML(DATA.brand.name)}" class="brand-logo-img">
                <span class="brand-text-wrap">
                  <strong>Shri Hari Sweets</strong>
                  <small>Store Dashboard</small>
                </span>
              </div>
            </div>
            <div class="header-actions">
              ${
                isStaffOrAdmin
                  ? `<span class="header-pill-btn" style="cursor:default;">${escapeHTML(auth.user.name)} (${escapeHTML(auth.user.role.toUpperCase())})</span>
                     <button type="button" class="header-cart-btn" id="headerAdminSignOutBtn">Logout</button>`
                  : `<a href="index.html" class="header-pill-btn">Back to Store</a>
                     <button type="button" class="header-cart-btn" id="headerAccountBtn">Login</button>`
              }
            </div>
          </div>
        </header>
      `;

      const adminSignOut = document.getElementById("headerAdminSignOutBtn");
      if (adminSignOut) {
        adminSignOut.onclick = () => signOut({ redirectHome: true });
      }

      const footerRoot = document.getElementById("footerRoot");
      if (footerRoot) footerRoot.innerHTML = "";
      ensureFloatingChrome(true);
      updateHeaderAccountState();
      return;
    }

    if (headerRoot) {
      const urlParams = new URLSearchParams(window.location.search);
      const currentSearch = urlParams.get("q") || "";
      headerRoot.innerHTML = `
        <div class="top-promo-bar">
          <span>Use code <strong>WELCOME5</strong> for 5% off • Free shipping above ₹499 • Order on WhatsApp: <a href="tel:+919442786250">+91 94427 86250</a></span>
        </div>
        <header class="site-header">
          <div class="container header-inner">
            <div class="header-left">
              <button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Open menu">☰</button>
              <a href="index.html" class="brand-lockup">
                <img src="${sanitizeImage(DATA.brand.logo)}" alt="${escapeHTML(DATA.brand.name)}" class="brand-logo-img">
                <span class="brand-text-wrap">
                  <strong>Shri Hari Sweets</strong>
                  <small>Since 1999</small>
                </span>
              </a>
            </div>

            <nav class="main-nav" aria-label="Main navigation">
              <a href="index.html" class="${activeNav === "home" ? "active" : ""}">Home</a>
              <a href="category.html?cat=all" class="${activeNav === "collection" ? "active" : ""}">Category</a>
              <a href="contact.html" class="${activeNav === "contact" ? "active" : ""}">Contact</a>
              <a href="admin.html" id="headerAdminLink" style="display:none;">Dashboard</a>
            </nav>

            <div class="header-actions">
              <form class="header-search-form" id="headerSearchForm" role="search">
                <input type="search" id="headerSearchInput" value="${escapeHTML(currentSearch)}" placeholder="Search mysore pak, murukku..." aria-label="Search sweets and savouries">
                <button type="submit" aria-label="Search">Search</button>
              </form>
              <a href="orders.html" class="header-pill-btn ${activeNav === "orders" ? "active" : ""}" id="headerOrdersBtn">Orders</a>
              <button type="button" class="header-pill-btn" id="headerAccountBtn">Login</button>
              <button type="button" class="header-cart-btn" id="headerCartBtn" aria-label="Open cart">
                <span>Cart</span>
                <span class="cart-count-badge" style="display:none;">0</span>
              </button>
            </div>
          </div>
          <nav class="mobile-drawer" id="mobileDrawer" aria-label="Mobile navigation">
            <a href="index.html">Home</a>
            <a href="category.html?cat=all">Category</a>
            <a href="contact.html">Contact</a>
            <a href="orders.html">Orders</a>
            <a href="admin.html" id="mobileAdminLink" style="display:none;">Store Dashboard</a>
          </nav>
        </header>
      `;

      const menuBtn = document.getElementById("mobileMenuBtn");
      const drawer = document.getElementById("mobileDrawer");
      if (menuBtn && drawer) {
        menuBtn.onclick = () => drawer.classList.toggle("open");
      }

      const searchForm = document.getElementById("headerSearchForm");
      const searchInput = document.getElementById("headerSearchInput");
      if (searchForm && searchInput) {
        searchForm.onsubmit = (e) => {
          e.preventDefault();
          const q = searchInput.value.trim();
          const onCategoryPage = window.location.pathname.endsWith("category.html");
          if (onCategoryPage) {
            const nextUrl = new URL(window.location.href);
            if (q) nextUrl.searchParams.set("q", q);
            else nextUrl.searchParams.delete("q");
            window.history.replaceState({}, "", nextUrl);
            window.dispatchEvent(new CustomEvent("shrihari:search", { detail: q }));
          } else {
            window.location.href = q
              ? `category.html?q=${encodeURIComponent(q)}`
              : "category.html?cat=all";
          }
        };
      }

      document.getElementById("headerCartBtn").onclick = openCart;
    }

    const footerRoot = document.getElementById("footerRoot");
    if (footerRoot) {
      footerRoot.innerHTML = `
        <footer class="site-footer">
          <div class="container footer-grid">
            <div class="footer-brand">
              <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
                ${getLogoSVG(48)}
                <div>
                  <strong style="font-family:var(--font-serif);font-size:1.25rem;color:#FFF8EC;">Shri Hari Sweets</strong>
                  <div style="font-size:0.78rem;color:#E5A93B;letter-spacing:0.08em;">SINCE 1999</div>
                </div>
              </div>
              <p>Handcrafted South Indian ghee sweets, cold-pressed groundnut oil savouries, and curated festive hampers made fresh every day.</p>
            </div>

            <div>
              <h4>Shop</h4>
              <ul>
                <li><a href="category.html?cat=99-store">₹99 Store</a></li>
                <li><a href="category.html?cat=sweets">Pure Ghee Sweets</a></li>
                <li><a href="category.html?cat=savouries">Traditional Savouries</a></li>
                <li><a href="category.html?cat=artisanal-sweets">Artisanal Mithai</a></li>
                <li><a href="gifting.html">Custom Gifting</a></li>
              </ul>
            </div>

            <div>
              <h4>Company</h4>
              <ul>
                <li><a href="story.html">The Shri Hari Story</a></li>
                <li><a href="blog.html">Journal &amp; Recipes</a></li>
                <li><a href="contact.html">Contact &amp; Stores</a></li>
                <li><a href="orders.html">My Orders</a></li>
                <li><a href="admin.html">Store Dashboard</a></li>
              </ul>
            </div>

            <div>
              <h4>Visit &amp; Order</h4>
              <p><strong>Main Store:</strong> Keeranatham, Coimbatore</p>
              <p><strong>Branch:</strong> Village Nagar Branch</p>
              <p><strong>Hours:</strong> Daily, 8:00 AM – 9:30 PM</p>
              <p style="margin-top:8px;">
                <a href="tel:+919442786250" style="color:#E5A93B;font-weight:700;">+91 94427 86250</a>
              </p>
            </div>
          </div>
          <div class="footer-bottom">
            <div class="container">
              <span>© ${new Date().getFullYear()} Shri Hari Sweets. Handcrafted with purity since 1999.</span>
            </div>
          </div>
        </footer>
      `;
    }

    ensureFloatingChrome(false);
    updateCartBadge();
    updateHeaderAccountState();
  }

  function ensureFloatingChrome(minimalAdminMode = currentChromeMode === "admin") {
    const existingFloat = document.getElementById("floatingBasketBtn");
    if (existingFloat) {
      existingFloat.style.display = minimalAdminMode ? "none" : "inline-flex";
    }
    if (!document.getElementById("cartDrawer")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <div class="drawer-overlay" id="cartOverlay"></div>
        <aside class="cart-drawer" id="cartDrawer" aria-label="Your Cart">
          <div class="cart-drawer-header">
            <h3>Your Cart</h3>
            <button type="button" class="close-icon-btn" id="closeCartBtn" aria-label="Close cart">✕</button>
          </div>
          <div class="free-ship-banner" id="freeShipBanner"></div>
          <div class="cart-items-list" id="cartItemsList"></div>
          <div class="cart-drawer-footer" id="cartDrawerFooter"></div>
        </aside>

        <div class="modal-backdrop" id="accountModal">
          <div class="modal-card" id="accountModalContent"></div>
        </div>

        <div class="modal-backdrop" id="reelModal">
          <div class="modal-card" id="reelModalContent" style="padding:0;overflow:hidden;"></div>
        </div>

        <button type="button" class="basket-float-btn" id="floatingBasketBtn" aria-label="Open cart" style="${minimalAdminMode ? "display:none;" : ""}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 10h14l-1.5 9h-11z"/>
            <path d="M9 10V6a3 3 0 0 1 6 0v4"/>
          </svg>
          <span>Cart</span>
          <span class="cart-count-badge" style="display:none;">0</span>
        </button>

        <div class="toast-banner" id="toastBanner" role="status" aria-live="polite"></div>
      `;
      document.body.appendChild(wrap);

      document.getElementById("cartOverlay").onclick = closeCart;
      document.getElementById("closeCartBtn").onclick = closeCart;
      document.getElementById("floatingBasketBtn").onclick = openCart;
      updateCartBadge();
      document.getElementById("reelModal").onclick = (e) => {
        if (e.target.id === "reelModal") {
          document.getElementById("reelModal").classList.remove("open");
        }
      };
      document.getElementById("accountModal").onclick = (e) => {
        if (e.target.id === "accountModal") closeAccountModal();
      };
    }
  }

  function renderCartDrawer() {
    const itemsEl = document.getElementById("cartItemsList");
    const shipEl = document.getElementById("freeShipBanner");
    const footerEl = document.getElementById("cartDrawerFooter");
    if (!itemsEl || !shipEl || !footerEl) return;

    const cart = getCart();
    if (!cart.length) {
      shipEl.innerHTML = `Add <strong>${formatPrice(DATA.freeDeliveryThresholdInr)}</strong> of sweets to unlock Free Delivery.`;
      itemsEl.innerHTML = `<div class="empty-cart-box">Your cart is empty. Explore freshly handcrafted Mysore Pak, Kaju Rolls &amp; Murukku!</div>`;
      footerEl.innerHTML = `<a href="category.html?cat=all" class="btn-primary-green" style="width:100%;">Browse Sweets</a>`;
      return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const savedPromo = (localStorage.getItem(PROMO_KEY) || "").toUpperCase();
    const promoApplied = savedPromo === "WELCOME5";
    const discount = promoApplied ? Math.round(subtotal * 0.05) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const remaining = Math.max(0, DATA.freeDeliveryThresholdInr - afterDiscount);
    const deliveryFee = remaining === 0 ? 0 : DATA.deliveryFeeInr;
    const total = afterDiscount + deliveryFee;

    const progressPct = Math.min(100, Math.round((afterDiscount / DATA.freeDeliveryThresholdInr) * 100));
    shipEl.innerHTML = `
      <div>${remaining === 0 ? "✓ Unlocked <strong>Free Delivery</strong> across India!" : `Add <strong>${formatPrice(remaining)}</strong> more for Free Delivery`}</div>
      <div class="ship-progress-track"><div class="ship-progress-fill" style="width:${progressPct}%"></div></div>
    `;

    itemsEl.innerHTML = cart
      .map(
        (item, idx) => `
      <div class="cart-item-row">
        <img src="${sanitizeImage(item.image)}" alt="${escapeHTML(item.name)}">
        <div class="cart-item-info">
          <strong>${escapeHTML(item.name)}</strong>
          <small>${escapeHTML(item.variantLabel)}</small>
          <div class="cart-item-controls">
            <div class="qty-control">
              <button type="button" class="cart-dec" data-idx="${idx}">−</button>
              <span>${item.qty}</span>
              <button type="button" class="cart-inc" data-idx="${idx}">+</button>
            </div>
            <span class="cart-line-price">${formatPrice(item.price * item.qty)}</span>
            <button type="button" class="remove-item-btn cart-rem" data-idx="${idx}">Remove</button>
          </div>
        </div>
      </div>
    `
      )
      .join("");

    itemsEl.querySelectorAll(".cart-dec").forEach((b) => {
      b.onclick = () => updateCartItemQty(Number(b.dataset.idx), -1);
    });
    itemsEl.querySelectorAll(".cart-inc").forEach((b) => {
      b.onclick = () => updateCartItemQty(Number(b.dataset.idx), 1);
    });
    itemsEl.querySelectorAll(".cart-rem").forEach((b) => {
      b.onclick = () => removeCartItem(Number(b.dataset.idx));
    });

    const auth = getAuth();
    const waLines = cart
      .map((i) => `• ${i.name} (${i.variantLabel}) x ${i.qty} = ₹${i.price * i.qty}`)
      .join("%0A");
    const waHref = `https://wa.me/${DATA.brand.whatsapp}?text=Hello%20Shri%20Hari%20Sweets!%20I%20would%20like%20to%20order:%0A${waLines}%0ATotal:%20₹${total}`;

    footerEl.innerHTML = `
      <form id="promoForm" class="promo-row">
        <input type="text" id="promoCodeInput" value="${escapeHTML(savedPromo)}" placeholder="Promo code (try WELCOME5)">
        <button type="submit" class="filter-chip">Apply</button>
      </form>
      <div class="cart-totals">
        <div><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
        ${promoApplied ? `<div style="color:var(--green-primary);"><span>Discount (WELCOME5)</span><span>−${formatPrice(discount)}</span></div>` : ""}
        <div><span>Delivery</span><span>${deliveryFee === 0 ? "FREE" : formatPrice(deliveryFee)}</span></div>
        <div class="cart-grand-total"><span>Total</span><span>${formatPrice(total)}</span></div>
      </div>
      <form id="checkoutForm" class="checkout-mini-form">
        <input type="text" id="chkName" required placeholder="Your full name" value="${escapeHTML(auth.user?.name || "")}">
        <input type="tel" id="chkPhone" required placeholder="Mobile number" value="${escapeHTML(auth.user?.phone || "")}">
        <input type="text" id="chkAddr" placeholder="Delivery address (optional for pickup)">
        <button type="submit" id="placeOrderBtn" class="btn-primary-green" style="width:100%;">Proceed to Payment</button>
      </form>
      <a href="${waHref}" target="_blank" rel="noopener" class="btn-yellow" style="width:100%;margin-top:8px;">Order via WhatsApp</a>
    `;

    document.getElementById("promoForm").onsubmit = (e) => {
      e.preventDefault();
      const code = document.getElementById("promoCodeInput").value.trim().toUpperCase();
      if (code === "WELCOME5") {
        localStorage.setItem(PROMO_KEY, "WELCOME5");
        showToast("Promo WELCOME5 applied (5% off)!");
      } else {
        localStorage.removeItem(PROMO_KEY);
        showToast(code ? "Invalid promo code. Try WELCOME5." : "Promo removed.");
      }
      renderCartDrawer();
    };

    document.getElementById("checkoutForm").onsubmit = (e) => {
      e.preventDefault();
      const customerName = document.getElementById("chkName").value.trim();
      const customerPhone = document.getElementById("chkPhone").value.trim();
      const deliveryAddress = document.getElementById("chkAddr").value.trim();
      const promoCode = getPromoCode();

      setCheckoutDraft({
        customerName,
        customerPhone,
        deliveryAddress,
        promoCode
      });
      closeCart();
      window.location.href = "payment.html";
    };
  }

  function closeAccountModal() {
    document.getElementById("accountModal")?.classList.remove("open");
  }

  async function openAccountModal() {
    ensureFloatingChrome();
    const modal = document.getElementById("accountModal");
    const box = document.getElementById("accountModalContent");
    if (!modal || !box) return;

    const auth = getAuth();
    if (auth.token && auth.user) {
      const isStaff = ["admin", "staff"].includes(auth.user.role);
      let isCurrentSaved = getSavedLogins().some(
        (x) => x.email.toLowerCase() === auth.user.email.toLowerCase()
      );
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="font-family:var(--font-serif);font-size:1.35rem;">My Account</h3>
          <button type="button" class="close-icon-btn" id="closeAccBtn">✕</button>
        </div>
        <div class="cream-card" style="padding:14px;margin-bottom:16px;">
          <strong>${escapeHTML(auth.user.name)}</strong>
          <div style="font-size:0.85rem;color:var(--ink-muted);">${escapeHTML(auth.user.email)} • Role: ${escapeHTML(auth.user.role.toUpperCase())}</div>
        </div>
        ${isStaff ? `<a href="admin.html" class="btn-primary-green" style="width:100%;margin-bottom:10px;">Open Store Dashboard</a>` : `<a href="orders.html" class="btn-yellow" style="width:100%;margin-bottom:10px;">View Order History</a>`}
        <div id="myOrdersList" style="margin-bottom:14px;font-size:0.86rem;color:var(--ink-body);">Loading your recent orders...</div>
        <button type="button" id="saveLoginInfoBtn" class="filter-chip ${isCurrentSaved ? "active" : ""}" aria-pressed="${isCurrentSaved}" style="width:100%;margin-bottom:10px;">${isCurrentSaved ? "✓ Save Login Info" : "Save Login Info"}</button>
        <button type="button" id="modalSignOutBtn" class="filter-chip" style="width:100%;">Sign Out</button>
      `;
      modal.classList.add("open");
      document.getElementById("closeAccBtn").onclick = closeAccountModal;
      const saveBtn = document.getElementById("saveLoginInfoBtn");
      if (saveBtn) {
        saveBtn.onclick = () => {
          isCurrentSaved = !isCurrentSaved;
          if (isCurrentSaved) {
            addSavedLogin({ email: auth.user.email, name: auth.user.name });
          } else {
            removeSavedLogin(auth.user.email);
          }
          syncSaveLoginButton(saveBtn, isCurrentSaved);
          showToast(isCurrentSaved ? "Login info saved! Type 2+ letters next time to fill." : "Saved login info removed.");
        };
      }
      document.getElementById("modalSignOutBtn").onclick = () => signOut({ redirectHome: true });

      if (IS_HTTP) {
        try {
          const res = await apiFetch("/orders/my");
          const ordersEl = document.getElementById("myOrdersList");
          if (ordersEl) {
            ordersEl.innerHTML = res.data.length
              ? `<strong>Recent Orders</strong><ul style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">${res.data
                  .slice(0, 5)
                  .map(
                    (o) =>
                      `<li><strong>${escapeHTML(o.order_code)}</strong> — ${formatPrice(o.total_inr)} (${escapeHTML(o.status)})</li>`
                  )
                  .join("")}</ul>`
              : `No orders placed under this account yet.`;
          }
        } catch (_err) {
          const ordersEl = document.getElementById("myOrdersList");
          if (ordersEl) ordersEl.textContent = "";
        }
      }
      return;
    }

    let mode = "login";
    let saveLoginEnabled = false;
    function renderAuthForm() {
      const savedList = getSavedLogins();
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="font-family:var(--font-serif);font-size:1.35rem;">${mode === "login" ? "Sign In" : "Create Account"}</h3>
          <button type="button" class="close-icon-btn" id="closeAccBtn">✕</button>
        </div>
        <div class="filter-chips" style="margin-bottom:14px;">
          <button type="button" class="filter-chip ${mode === "login" ? "active" : ""}" id="tabLogin">Sign In</button>
          <button type="button" class="filter-chip ${mode === "register" ? "active" : ""}" id="tabRegister">Register</button>
        </div>
        <form id="authModalForm">
          ${mode === "register" ? `
            <div class="form-group"><label>Full Name</label><input type="text" id="authName" name="name" autocomplete="name" required placeholder="Priya Sharma"></div>
            <div class="form-group"><label>Phone Number</label><input type="tel" id="authPhone" name="tel" autocomplete="tel" placeholder="+91 98765 43210"></div>
          ` : ""}
          <div class="form-group" style="position:relative;">
            <label>Email</label>
            <input type="email" id="authEmail" name="email" autocomplete="username" list="savedLoginEmailList" required placeholder="${mode === "login" && savedList.length ? "Type 2+ letters for saved login..." : "you@example.com"}">
            <datalist id="savedLoginEmailList">
              ${savedList.map((s) => `<option value="${escapeHTML(s.email)}">${escapeHTML(s.name)}</option>`).join("")}
            </datalist>
            <div class="saved-login-suggestions" id="savedLoginSuggestions" style="display:none;"></div>
          </div>
          <div class="form-group"><label>Password</label><input type="password" id="authPass" name="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" required minlength="6" placeholder="Minimum 6 characters"></div>
          <div id="authErrorMsg" style="color:var(--maroon-accent);font-size:0.84rem;margin-bottom:10px;"></div>
          <button type="button" id="saveLoginInfoBtn" class="filter-chip ${saveLoginEnabled ? "active" : ""}" aria-pressed="${saveLoginEnabled}" style="width:100%;margin-bottom:10px;">${saveLoginEnabled ? "✓ Save Login Info" : "Save Login Info"}</button>
          <button type="submit" id="authSubmitBtn" class="btn-primary-green" style="width:100%;">${mode === "login" ? "Sign In" : "Create Account"}</button>
        </form>
      `;

      document.getElementById("closeAccBtn").onclick = closeAccountModal;
      document.getElementById("tabLogin").onclick = () => {
        mode = "login";
        renderAuthForm();
      };
      document.getElementById("tabRegister").onclick = () => {
        mode = "register";
        renderAuthForm();
      };

      const emailInput = document.getElementById("authEmail");
      const sugBox = document.getElementById("savedLoginSuggestions");
      const saveBtn = document.getElementById("saveLoginInfoBtn");

      function updateSuggestions() {
        if (!emailInput || !sugBox) return;
        const q = String(emailInput.value || "").trim().toLowerCase();
        if (mode !== "login" || q.length < 2) {
          sugBox.style.display = "none";
          sugBox.innerHTML = "";
          return;
        }
        const matches = getSavedLogins().filter(
          (item) => item.email.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
        );
        if (!matches.length || (matches.length === 1 && matches[0].email.toLowerCase() === q)) {
          sugBox.style.display = "none";
          sugBox.innerHTML = "";
          return;
        }
        sugBox.innerHTML = matches
          .map(
            (m) => `
          <div class="saved-login-row">
            <button type="button" class="saved-login-pick" data-email="${escapeHTML(m.email)}">
              <strong>${escapeHTML(m.email)}</strong>
              ${m.name ? `<small>${escapeHTML(m.name)}</small>` : ""}
            </button>
            <button type="button" class="saved-login-del" data-email="${escapeHTML(m.email)}" aria-label="Remove saved login">✕</button>
          </div>
        `
          )
          .join("");
        sugBox.style.display = "block";

        sugBox.querySelectorAll(".saved-login-pick").forEach((pickBtn) => {
          pickBtn.onclick = () => {
            emailInput.value = pickBtn.dataset.email;
            sugBox.style.display = "none";
            sugBox.innerHTML = "";
            saveLoginEnabled = true;
            syncSaveLoginButton(saveBtn, true);
            document.getElementById("authPass")?.focus?.();
          };
        });

        sugBox.querySelectorAll(".saved-login-del").forEach((delBtn) => {
          delBtn.onclick = () => {
            removeSavedLogin(delBtn.dataset.email);
            updateSuggestions();
          };
        });
      }

      if (emailInput) {
        emailInput.oninput = updateSuggestions;
      }

      if (saveBtn) {
        saveBtn.onclick = () => {
          saveLoginEnabled = !saveLoginEnabled;
          syncSaveLoginButton(saveBtn, saveLoginEnabled);
          const emailVal = (emailInput?.value || "").trim();
          if (saveLoginEnabled) {
            if (emailVal) addSavedLogin({ email: emailVal, name: "" });
            showToast("Login info will be saved on this device.");
          } else {
            if (emailVal) removeSavedLogin(emailVal);
            showToast("Login info won't be saved.");
          }
          updateSuggestions();
        };
      }

      document.getElementById("authModalForm").onsubmit = async (e) => {
        e.preventDefault();
        const errBox = document.getElementById("authErrorMsg");
        const submitBtn = document.getElementById("authSubmitBtn");
        errBox.textContent = "";
        submitBtn.disabled = true;

        try {
          const email = document.getElementById("authEmail").value.trim();
          const password = document.getElementById("authPass").value;
          let res;
          if (mode === "register") {
            const name = document.getElementById("authName").value.trim();
            const phone = document.getElementById("authPhone").value.trim();
            res = await apiFetch("/auth/register", {
              method: "POST",
              body: JSON.stringify({ name, email, phone, password })
            });
          } else {
            res = await apiFetch("/auth/login", {
              method: "POST",
              body: JSON.stringify({ email, password })
            });
          }
          if (saveLoginEnabled) {
            addSavedLogin({ email: res.user.email, name: res.user.name });
          }
          setAuth({ token: res.token, user: res.user });
          closeAccountModal();
          const p = window.location.pathname || "";
          if (["admin", "staff"].includes(res.user.role)) {
            if (!p.endsWith("/admin.html") && p !== "admin.html") {
              window.location.href = "admin.html";
              return;
            }
          } else if (!p.endsWith("/category.html") && p !== "category.html") {
            window.location.href = "category.html?cat=all";
            return;
          }
          showToast(`Welcome, ${res.user.name}!`);
        } catch (err) {
          errBox.textContent = err.message || "Authentication failed.";
        } finally {
          submitBtn.disabled = false;
        }
      };
    }

    renderAuthForm();
    modal.classList.add("open");
  }

  window.ShriHariUI = {
    DATA,
    IS_HTTP,
    escapeHTML,
    formatPrice,
    getAuth,
    setAuth,
    signOut,
    apiFetch,
    registerProducts,
    getLogoSVG,
    getOrnamentSVG,
    getUSPIcon,
    buildProductCardHTML,
    bindProductCards,
    getCart,
    clearCart,
    getPromoCode,
    setPromoCode,
    getCheckoutDraft,
    setCheckoutDraft,
    formatPaymentBadge,
    addToCart,
    openCart,
    closeCart,
    openAccountModal,
    renderSharedChrome,
    showToast
  };
})();
