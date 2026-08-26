const CART_KEY = "quickcart_cart";
const PROMO_KEY = "quickcart_promo";
const TAX_RATE = 0.08;
const FREE_SHIPPING_THRESHOLD = 50;
const SHIPPING_FEE = 5.99;

function money(n) {
  return `$${Number(n).toFixed(2)}`;
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function getAppliedPromo() {
  return localStorage.getItem(PROMO_KEY) || "";
}

function setAppliedPromo(code) {
  if (code) localStorage.setItem(PROMO_KEY, code);
  else localStorage.removeItem(PROMO_KEY);
}

function updateCartBadge() {
  const el = document.getElementById("cart-count");
  if (!el) return;
  const cart = getCart();
  // BUG: counts unique line items instead of total quantity
  el.textContent = String(cart.length);
}

function findProduct(id) {
  return PRODUCTS.find((p) => p.id === id);
}

function addToCart(productId) {
  const cart = getCart();
  const existing = cart.find((item) => item.id === productId);
  if (existing) existing.qty += 1;
  else cart.push({ id: productId, qty: 1 });
  saveCart(cart);
}

function setQty(productId, qty) {
  let cart = getCart();
  const item = cart.find((i) => i.id === productId);
  if (!item) return;
  // BUG: quantity can reach 0 and stay in the cart instead of being removed
  item.qty = qty;
  saveCart(cart);
}

function removeFromCart(productId) {
  const cart = getCart().filter((i) => i.id !== productId);
  saveCart(cart);
}

function cartSubtotal(cart) {
  return cart.reduce((sum, item) => {
    const product = findProduct(item.id);
    if (!product) return sum;
    return sum + product.price * item.qty;
  }, 0);
}

function computeTotals(cart, promoCode) {
  const subtotal = cartSubtotal(cart);
  let discount = 0;
  let discountRate = 0;

  if (promoCode && promoCode.toUpperCase() === "SAVE10") {
    discountRate = 0.1;
  }

  // BUG: stacked discount rate grows every time Apply succeeds (see promo submit handler)
  const stacked = Number(localStorage.getItem("quickcart_discount_rate") || 0);
  if (stacked > 0) discountRate = stacked;

  discount = subtotal * discountRate;

  // BUG: free shipping uses strict greater-than, so exactly $50 still pays shipping
  const shipping = subtotal > FREE_SHIPPING_THRESHOLD ? 0 : (cart.length ? SHIPPING_FEE : 0);
  const taxable = subtotal - discount;
  const tax = taxable * TAX_RATE;
  const total = Math.max(0, taxable + tax + shipping);

  return { subtotal, discount, discountRate, shipping, tax, total };
}

function initShopPage() {
  updateCartBadge();
  const grid = document.getElementById("product-grid");
  const categoryFilter = document.getElementById("category-filter");
  const sortBy = document.getElementById("sort-by");
  const search = document.getElementById("search");

  function render() {
    let items = [...PRODUCTS];
    const category = categoryFilter.value;
    const query = search.value.trim().toLowerCase();

    if (category !== "all") {
      // BUG: option value is "tech" but product category is "technology"
      items = items.filter((p) => p.category === category);
    }

    if (query) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
      );
    }

    const sort = sortBy.value;
    if (sort === "name") {
      items.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "price-asc") {
      // BUG: lexicographic string compare instead of numeric
      items.sort((a, b) => String(a.price).localeCompare(String(b.price)));
    } else if (sort === "price-desc") {
      items.sort((a, b) => String(b.price).localeCompare(String(a.price)));
    }

    grid.innerHTML = items
      .map(
        (p) => `
      <article class="product-card">
        <div class="category">${p.category}</div>
        <h3>${p.name}</h3>
        <p class="desc">${p.description}</p>
        <div class="price">${money(p.price)}</div>
        <button class="btn primary add-btn" data-id="${p.id}" type="button">Add to cart</button>
      </article>`
      )
      .join("");

    grid.querySelectorAll(".add-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        addToCart(btn.dataset.id);
        btn.textContent = "Added!";
        setTimeout(() => {
          btn.textContent = "Add to cart";
        }, 900);
      });
    });
  }

  categoryFilter.addEventListener("change", render);
  sortBy.addEventListener("change", render);
  search.addEventListener("input", render);
  render();
}

function initCartPage() {
  updateCartBadge();
  const itemsEl = document.getElementById("cart-items");
  const emptyEl = document.getElementById("cart-empty");
  const contentEl = document.getElementById("cart-content");
  const promoForm = document.getElementById("promo-form");
  const promoInput = document.getElementById("promo-code");
  const promoMessage = document.getElementById("promo-message");
  const checkoutBtn = document.getElementById("checkout-btn");
  const checkoutMessage = document.getElementById("checkout-message");

  const existingPromo = getAppliedPromo();
  if (existingPromo) promoInput.value = existingPromo;

  function render() {
    const cart = getCart();
    updateCartBadge();

    if (!cart.length) {
      emptyEl.classList.remove("hidden");
      contentEl.classList.add("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");

    itemsEl.innerHTML = cart
      .map((item) => {
        const product = findProduct(item.id);
        if (!product) return "";
        const line = product.price * item.qty;
        return `
        <li class="cart-item" data-id="${item.id}">
          <div>
            <strong>${product.name}</strong>
            <div>${money(product.price)} each</div>
            <div class="qty-controls">
              <button type="button" class="qty-dec" aria-label="Decrease quantity">−</button>
              <span class="qty">${item.qty}</span>
              <button type="button" class="qty-inc" aria-label="Increase quantity">+</button>
              <button type="button" class="btn ghost remove-btn">Remove</button>
            </div>
          </div>
          <div><strong>${money(line)}</strong></div>
        </li>`;
      })
      .join("");

    const totals = computeTotals(cart, getAppliedPromo());
    document.getElementById("subtotal").textContent = money(totals.subtotal);
    document.getElementById("tax").textContent = money(totals.tax);
    document.getElementById("shipping").textContent =
      totals.shipping === 0 ? "FREE" : money(totals.shipping);
    document.getElementById("total").textContent = money(totals.total);

    const discountRow = document.getElementById("discount-row");
    if (totals.discount > 0) {
      discountRow.classList.remove("hidden");
      document.getElementById("discount").textContent = `-${money(totals.discount)}`;
    } else {
      discountRow.classList.add("hidden");
    }

    itemsEl.querySelectorAll(".cart-item").forEach((row) => {
      const id = row.dataset.id;
      const item = cart.find((c) => c.id === id);
      row.querySelector(".qty-dec").addEventListener("click", () => {
        setQty(id, item.qty - 1);
        render();
      });
      row.querySelector(".qty-inc").addEventListener("click", () => {
        setQty(id, item.qty + 1);
        render();
      });
      row.querySelector(".remove-btn").addEventListener("click", () => {
        removeFromCart(id);
        render();
      });
    });
  }

  promoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = promoInput.value.trim();
    if (code.toUpperCase() === "SAVE10") {
      setAppliedPromo(code.toUpperCase());
      const current = Number(localStorage.getItem("quickcart_discount_rate") || 0);
      // BUG (complex): each successful Apply increases the discount rate by another 10%
      localStorage.setItem("quickcart_discount_rate", String(current + 0.1));
      promoMessage.textContent = "Promo applied: 10% off.";
      promoMessage.className = "promo-message ok";
      render();
    } else if (!code) {
      promoMessage.textContent = "Enter a promo code.";
      promoMessage.className = "promo-message error";
    } else {
      promoMessage.textContent = "Invalid promo code.";
      promoMessage.className = "promo-message error";
    }
  });

  checkoutBtn.addEventListener("click", () => {
    const cart = getCart();
    if (!cart.length) return;

    checkoutBtn.disabled = true;
    checkoutMessage.textContent = "Processing order…";
    checkoutMessage.className = "checkout-message";

    setTimeout(() => {
      const orderId = `QC-${Date.now()}`;
      checkoutMessage.textContent = `Order ${orderId} placed successfully. Total charged: ${
        document.getElementById("total").textContent
      }`;
      checkoutMessage.className = "checkout-message ok";
      saveCart([]);
      localStorage.removeItem("quickcart_discount_rate");
      setAppliedPromo("");
      promoInput.value = "";
      checkoutBtn.disabled = false;
      render();
    }, 700);
  });

  render();
}

function initContactPage() {
  updateCartBadge();
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const subject = form.subject.value;
    const message = form.message.value.trim();

    if (!name || !subject || !message) {
      status.textContent = "Please fill in all required fields.";
      status.className = "form-status error";
      return;
    }

    // BUG: email validation only checks for "@", so values like "user@" are accepted
    if (!email.includes("@")) {
      status.textContent = "Please enter a valid email address.";
      status.className = "form-status error";
      return;
    }

    status.textContent = "Thanks! Your message has been sent.";
    status.className = "form-status ok";
    form.reset();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
});
