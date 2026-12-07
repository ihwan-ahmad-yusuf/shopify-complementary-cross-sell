# Installing the section in a Shopify theme

Two ways: the theme editor (safe, recommended) or GitHub/theme upload for
developers. Total time: about 10 minutes.

## What you need first (one-time, in Shopify admin)

1. **Create the metafield definition** — this is what lets you pick the
   complementary product yourself, without touching code:
   - Settings → Custom data → Products → **Add definition**
   - Name: `Complementary product` · Namespace and key: **`custom.complementary_product`**
   - Type: **Product reference**
2. **Pick the complementary product** on your main product:
   - Products → (your product) → **Metafields** → Complementary product →
     select the product that should be suggested → Save.

## Option A — theme editor (recommended, no code tools)

1. Online Store → Themes → ⋯ → **Edit code** (work on a *duplicate* of your
   live theme first: Themes → ⋯ → Duplicate).
2. Create the four files, copying the contents from this repository:
   | File in this repo | Create in theme editor as |
   |---|---|
   | `assets/complementary-core.js` | Assets → `complementary-core.js` |
   | `assets/complementary-product.js` | Assets → `complementary-product.js` |
   | `assets/complementary-product.css` | Assets → `complementary-product.css` |
   | `snippets/complementary-product-card.liquid` | Snippets → `complementary-product-card.liquid` |
   | `sections/complementary-product.liquid` | Sections → `complementary-product.liquid` |
3. Back in the theme editor: App embeds are not needed. On the **product
   page**, click **Add section** → **Complementary product**, place it right
   after *Product information*. Set the heading/button labels to taste.
4. **Preview**, add the pairing via the metafield (step above if you skipped
   it), click "Add both to cart" and check the cart.
5. Happy? **Publish** the duplicated theme. The section renders nothing on
   products without the metafield, so it's safe store-wide.

## Option B — local theme (Shopify CLI)

```bash
npm install -g @shopify/cli
shopify theme pull --store your-store.myshopify.com
# copy the 5 files from the table above into the same folders
shopify theme dev --store your-store.myshopify.com
# verify on the local preview, then: shopify theme push
```

## Removing it

Theme editor → remove the section from the product template, then delete the
5 files. No scripts, apps, or leftover settings remain.

## Theme compatibility notes

- **Dawn / Online Store 2.0 themes**: works as-is; styling picks up Dawn's
  CSS variables automatically.
- **Vintage (non-sections) themes**: paste
  `{% render 'complementary-product-card', complement: product.metafields.custom.complementary_product.value, section_id: 'manual' %}`
  inside `product.liquid` where you want the card, and keep the two JS/CSS
  asset includes in `theme.liquid`.
- The JS reads the buy-box variant from
  `product-form input[name="id"]` or `form[action*="/cart/add"] input[name="id"]`,
  which covers the standard variants of every Dawn-derived theme. If your
  theme renders the variant id differently, that selector is the only thing
  to adjust.
