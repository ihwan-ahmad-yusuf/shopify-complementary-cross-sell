/**
 * Complementary product — theme front-end controller.
 *
 * Talks to Shopify's AJAX Cart API:
 *   GET  /cart.js        → current cart (to decide WHAT to add)
 *   POST /cart/add.js    → add the main product + complement in ONE call
 *
 * Runs inside any theme: hooks the theme's native cart-update event if
 * present (`cart:refresh` used by many AJAX themes), re-fetches /cart.js
 * otherwise. Loaded after complementary-core.js.
 */
(function () {
  'use strict';

  function init() {
    document.querySelectorAll('[data-complementary-root]').forEach(function (root) {
      var select = root.querySelector('[data-complementary-select]');
      var single = root.querySelector('[data-complementary-single]');
      var priceEl = root.querySelector('[data-complementary-price]');
      var addBtn = root.querySelector('[data-complementary-add]');
      var status = root.querySelector('[data-complementary-status]');
      if (!addBtn) return;

      var addLabel = addBtn.getAttribute('data-add-label') || 'Add both to cart';
      var soldOutLabel = addBtn.getAttribute('data-sold-out-label') || 'Sold out';

      // The buy-box variant is whatever the theme's product form currently
      // has selected. Read from the DOM at click time: this works no matter
      // how the theme renders its variant picker (select, radios, swatches).
      function currentBuyBoxVariantId() {
        var input = document.querySelector(
          'product-form input[name="id"], form[action*="/cart/add"] input[name="id"], input[name="id"]'
        );
        return input ? Number(input.value) : NaN;
      }

      function currentComplementVariant() {
        if (select && select.selectedOptions.length) {
          var option = select.selectedOptions[0];
          return {
            id: Number(option.value),
            available: option.getAttribute('data-available') === 'true',
            price: option.getAttribute('data-price'),
          };
        }
        if (single) {
          return {
            id: Number(single.getAttribute('data-variant-id')),
            available: single.getAttribute('data-available') === 'true',
            price: single.getAttribute('data-price'),
          };
        }
        return null;
      }

      function buyBoxQuantity() {
        var input = document.querySelector('product-form input[name="quantity"], input[name="quantity"]');
        return input ? input.value : 1;
      }

      function setStatus(message, kind) {
        if (!status) return;
        status.textContent = message || '';
        status.classList.toggle('is-error', kind === 'error');
        status.classList.toggle('is-ok', kind === 'ok');
      }

      function setLoading(loading) {
        addBtn.classList.toggle('is-loading', loading);
        addBtn.disabled = loading;
      }

      function syncPriceAndAvailability() {
        var current = currentComplementVariant();
        if (!current) return;
        if (priceEl && current.price) priceEl.textContent = current.price;
        addBtn.disabled = !current.available;
        addBtn.textContent = current.available ? addLabel : soldOutLabel;
      }

      if (select) select.addEventListener('change', syncPriceAndAvailability);
      syncPriceAndAvailability();

      addBtn.addEventListener('click', function () {
        var complement = currentComplementVariant();
        if (!complement || !complement.available) {
          setStatus('This variant is unavailable.', 'error');
          return;
        }

        var mainId = currentBuyBoxVariantId();
        if (!isFinite(mainId)) {
          setStatus('Pick an option for the main product first.', 'error');
          return;
        }

        setLoading(true);
        setStatus('');

        // 1) Read the cart so we never stack the main product's quantity.
        fetch('/cart.js', { headers: { Accept: 'application/json' } })
          .then(function (res) {
            if (!res.ok) throw new Error('cart read failed: ' + res.status);
            return res.json();
          })
          .then(function (cart) {
            // 2) One add.js call adds main + complement together (single
            //    request = atomic, no double-POST race between the two items).
            var items = window.ComplementaryCore.buildAddItems(
              cart,
              mainId,
              complement.id,
              buyBoxQuantity()
            );
            return fetch('/cart/add.js', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ items: items }),
            });
          })
          .then(function (res) {
            if (!res.ok) throw new Error('add failed: ' + res.status);
            return res.json();
          })
          .then(function () {
            setStatus('Added ✓ Open your cart to check out.', 'ok');
            // 3) Let the theme know. Dawn uses Section Rendering API drawer
            //    refresh; other themes listen to cart:refresh / cart:updated.
            if (typeof window.fetchLatestCart === 'function') {
              window.fetchLatestCart(); // Dawn-style custom themes
            }
            document.documentElement.dispatchEvent(
              new CustomEvent('cart:refresh', { bubbles: true })
            );
            document.documentElement.dispatchEvent(
              new CustomEvent('cart:updated', { bubbles: true })
            );
          })
          .catch(function (err) {
            console.error('[complementary-product]', err);
            setStatus('Could not add to cart. Please try again.', 'error');
          })
          .then(function () {
            setLoading(false);
          });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
