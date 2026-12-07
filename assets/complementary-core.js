/**
 * Complementary product cross-sell — shared pure logic.
 *
 * Used by BOTH the theme asset (assets/complementary-product.js, talking to
 * Shopify's AJAX Cart API) and the static demo (demo/demo.js, talking to an
 * in-memory cart). No DOM, no fetch, no Shopify globals: everything here is
 * unit-testable with `node --test tests/`.
 */
(function (root, factory) {
  'use strict';

  if (typeof module === 'object' && module.exports) {
    module.exports = factory(); // Node (tests)
  } else {
    root.ComplementaryCore = factory(); // browser (theme + demo)
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Find the cart line for a variant, or null.
   *
   * @param {object|null} cart      Cart as returned by /cart.js (or the demo mock).
   * @param {number}      variantId
   * @returns {object|null}
   */
  function lineForVariant(cart, variantId) {
    if (!cart || !Array.isArray(cart.items)) return null;
    for (var i = 0; i < cart.items.length; i++) {
      if (cart.items[i].variant_id === variantId) return cart.items[i];
    }
    return null;
  }

  /**
   * Decide what an "Add both to cart" click must POST.
   *
   * Rules (mirrors what was promised to the client):
   *  - If the main product variant is NOT in the cart yet, add it with the
   *    quantity chosen in the buy box, plus the complement.
   *  - If the main variant IS already in the cart, add ONLY the complement
   *    (no duplicate main line — Shopify's add.js would stack quantities).
   *
   * Order is stable: main first, complement second. Note that add.js merges
   * a re-added variant into its existing line, which is the desired UX.
   *
   * @param {object|null} cart               Current cart (from GET /cart.js).
   * @param {number}      mainVariantId      Buy-box variant id.
   * @param {number}      complementVariantId Selected complement variant id.
   * @param {number}      [mainQuantity]     Buy-box quantity (default 1).
   * @returns {Array<{id: number, quantity: number}>} items array for POST /cart/add.js
   */
  function buildAddItems(cart, mainVariantId, complementVariantId, mainQuantity) {
    var qty = Number(mainQuantity);
    if (!isFinite(qty) || qty < 1) qty = 1; // NaN, 0, negatives, garbage input
    qty = Math.floor(qty); // qty steppers can hold "2.5" after manual typing

    var items = [];
    if (!lineForVariant(cart, mainVariantId)) {
      items.push({ id: mainVariantId, quantity: qty });
    }
    items.push({ id: complementVariantId, quantity: 1 });
    return items;
  }

  return { buildAddItems: buildAddItems, lineForVariant: lineForVariant };
});
