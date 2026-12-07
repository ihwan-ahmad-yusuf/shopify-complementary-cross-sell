# Shopify Product-Page Cross-Sell — "Add Both to Cart"

[![Tests](https://img.shields.io/badge/tests-node--test-brightgreen)](#run-the-tests)
[![No paid apps](https://img.shields.io/badge/dependencies-none%20%28no%20apps%29-blue)](#implementation-details)

A production-ready **Shopify Liquid section** that suggests one complementary
product on the product page and adds it to the cart **together with the main
product in a single AJAX Cart API call** — no page reload, no paid app, no
theme lock-in.

Built as a sample of the exact deliverable from a real Upwork job posting
("Shopify bug fix" — $200 fixed, 2–3 day turnaround): a one-product store
needed a complementary product suggested on the product page and addable to
the order, custom-coded rather than solved with an app subscription.

> **Live demo (no Shopify store needed):** `node demo/server.js` →
> http://localhost:8787/demo/ — a static product page wired to a mock of the
> same `/cart.js` + `/cart/add.js` endpoints the section uses in production.

## Screenshots

| Desktop — product page + cross-sell card + live cart | After "Add both to cart": no duplicate main line |
|---|---|
| ![Desktop demo: product page with the "Pairs well with" card, cart showing duvet and clip set, total $148](demo/screenshot-desktop.png) | ![Mobile viewport after adding both items, cart badge updated](demo/screenshot-mobile.png) |

---

## What the client gets

| Requirement from the job post | How this repo delivers it |
|---|---|
| Show one complementary product on the product page | `sections/complementary-product.liquid` + `snippets/complementary-product-card.liquid`, placed right under the buy box |
| Suggestion must be **changeable by the merchant**, not hard-coded | Pairing stored in the product metafield `custom.complementary_product` (product reference) — swap it from the Shopify admin in 10 seconds |
| Add both products to the order in one action | "Add both to cart" button → one `POST /cart/add.js` with both line items (atomic — never a half-added cart) |
| Native feel: cart drawer/counts update | Fires `cart:refresh` / `cart:updated` + calls `window.fetchLatestCart()` when the theme provides it |
| Correct price for the selected variant | Variant `<select>` carries per-variant price + availability; price updates on change, sold-out variants disable the button |
| Works with the theme, not against it | Styling reads the theme's CSS custom properties (`--color-foreground`, `--button-background`, …) with safe fallbacks — matches Dawn out of the box |
| Can be handed to a non-technical owner | `INSTALL.md` is a 6-step copy-paste guide; removing the feature = remove the section, no residue |

### The tricky part (why this isn't trivial)

The naive implementation — POST the main product, then POST the complement —
has two real bugs the client would have discovered in production:

1. **Quantity stacking.** If the main product is already in the cart,
   re-POSTing it adds a *second* line (or stacks quantity), so the customer
   buys 2 duvets instead of 1 duvet + clips.
2. **Half-added carts.** Two sequential requests means a failure between
   them leaves the cart in a partial state with no rollback.

This implementation reads the cart first (`GET /cart.js`), then decides what
the single `POST /cart/add.js` must contain:

- main variant **not** in cart → add main (with the buy-box quantity) + complement;
- main variant **already** in cart → add **only** the complement.

That decision lives in **one pure function** (`assets/complementary-core.js`
→ `buildAddItems`), shared byte-for-byte by the theme asset and the static
demo, and covered by 8 unit tests — so the bug fix is provable, not
"it worked when I clicked it".

## Repository layout

```
assets/
  complementary-core.js       # pure decision logic (shared, unit-tested)
  complementary-product.js    # theme controller: AJAX Cart API integration
  complementary-product.css   # section styles (theme-variable aware)
sections/
  complementary-product.liquid      # installable theme section + schema
snippets/
  complementary-product-card.liquid  # rendered card (variant select, price, button)
demo/
  server.js                   # mock of Shopify AJAX Cart API + static server
  index.html                  # clickable replica of the product page
tests/
  complementary-core.test.cjs # node --test suite for the decision logic
INSTALL.md                    # copy-paste theme installation guide
```

## Run the tests

```bash
node --test tests/
```

```
▶ complementary-core
  ✔ empty cart: adds main (with chosen quantity) first, then complement
  ✔ main already in cart: adds ONLY the complement (no stacked main quantity)
  ✔ complement already in cart: still returns it (add.js merges the line — desired UX)
  ✔ quantity garbage (0, negative, NaN, undefined) falls back to 1
  ✔ fractional quantity is floored (manual typing "2.5")
  ✔ numeric string quantity is accepted
  ✔ lineForVariant: null-safe on missing cart / empty items
  ✔ lineForVariant: matches the right variant among others
```

## Run the demo

```bash
node demo/server.js
# → http://localhost:8787/demo/
```

The mock cart **starts with the main duvet already in it**, so the very first
click proves the no-duplicate rule: "Add both to cart" adds *only* the clips.
Other things to try:

- change the complement color → price updates, **Sage** disables the button with "Sold out";
- set the main quantity to 3, reset the cart, then "Add both" → duvet line × 3 + clips × 1;
- watch the network tab: every add is **exactly one** `POST /cart/add.js`.

## Implementation details

- **No external dependencies** — vanilla Liquid, vanilla JS, Node built-ins.
- **One request per click**: both items POST in a single `add.js` body
  (`{ items: [{id, quantity}, …] }`), which Shopify treats as one transaction
  per item group; a failure means nothing is added, never half.
- **Buy-box variant is read at click time** from the theme's own
  `input[name="id"]`, so it stays correct whatever the theme's variant picker
  looks like (selects, radios, swatches).
- **Metafield-driven pairing**: `custom.complementary_product` (type: product
  reference). The merchant changes the suggested product from the admin;
  the section also renders *nothing* when the metafield is empty — safe to
  leave installed on every product.
- **Accessibility**: status line is `role="status" aria-live="polite"`;
  the loading state keeps the button's box size (spinner, no layout shift);
  labels are wired to inputs.
- **Works across themes**: CSS uses the theme's custom properties with
  fallbacks; JS touches only its own `data-complementary-*` hooks and the two
  documented cart events.
